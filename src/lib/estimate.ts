import type { Hospital, HospitalServiceRate } from "@/types";

/**
 * Hospital cost-estimation engine. All functions are pure and data-driven from
 * the shared catalog (hospitals + their per-hospital service rates) so the UI
 * never has to invent prices — a hospital is only quoted for services it
 * actually lists.
 */

export function normalizeServiceKey(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

export interface ServiceCatalogEntry {
  key: string;
  /** Display name (first spelling seen in the catalog). */
  name: string;
  category: string;
  unit: string;
  /** How many hospitals in scope list this service. */
  offering: number;
  minPrice: number;
  maxPrice: number;
}

/**
 * Price a hospital actually charges after its discount. Discounts outside
 * 0–100 (or missing/invalid) fall back to the base price.
 */
export function serviceEffectivePrice(service: HospitalServiceRate): number {
  const d = service.discountPercent;
  if (typeof d !== "number" || !Number.isFinite(d)) return service.price;
  const clamped = Math.min(100, Math.max(0, d));
  return Math.round((service.price * (100 - clamped)) / 100);
}

/**
 * Builds the de-duplicated union of all services listed by the given
 * hospitals, keyed by a whitespace/case-insensitive normalized name.
 */
export function collectServiceCatalog(
  hospitals: Hospital[]
): ServiceCatalogEntry[] {
  const map = new Map<
    string,
    { entry: Omit<ServiceCatalogEntry, "offering" | "minPrice" | "maxPrice">; prices: number[] }
  >();
  for (const hospital of hospitals) {
    const seenInHospital = new Set<string>();
    for (const service of hospital.services ?? []) {
      const key = normalizeServiceKey(service.name);
      if (!key || seenInHospital.has(key)) continue;
      seenInHospital.add(key);
      const existing = map.get(key);
      if (existing) {
        existing.prices.push(serviceEffectivePrice(service));
      } else {
        map.set(key, {
          entry: {
            key,
            name: service.name.trim().replace(/\s+/g, " "),
            category: service.category?.trim() || "Emergency & Others",
            unit: service.unit?.trim() || "প্রতি সেবা",
          },
          prices: [serviceEffectivePrice(service)],
        });
      }
    }
  }
  return Array.from(map.values())
    .map(({ entry, prices }) => ({
      ...entry,
      offering: prices.length,
      minPrice: Math.min(...prices),
      maxPrice: Math.max(...prices),
    }))
    .sort((a, b) => {
      if (a.category !== b.category) return a.category.localeCompare(b.category);
      return a.name.localeCompare(b.name, "bn");
    });
}

export function findService(
  hospital: Hospital,
  key: string
): HospitalServiceRate | undefined {
  return hospital.services?.find(
    (service) => normalizeServiceKey(service.name) === key
  );
}

/** Selected services: normalized key → quantity (>0). */
export type Selection = Record<string, number>;

export interface EstimateLine {
  key: string;
  name: string;
  category: string;
  unit: string;
  qty: number;
  /** null when this hospital does not list the service. */
  unitPrice: number | null;
  lineTotal: number | null;
}

export interface HospitalEstimate {
  hospital: Hospital;
  lines: EstimateLine[];
  /** Sum of the lines this hospital does list. */
  itemsTotal: number;
  doctorFee: number;
  /** itemsTotal + doctorFee (partial when `complete` is false). */
  total: number;
  /** True when every selected service is listed by this hospital. */
  complete: boolean;
  /** Names of selected services missing from this hospital's rate list. */
  missing: string[];
}

export interface EstimateSummary {
  cheapest: HospitalEstimate | null;
  mostExpensive: HospitalEstimate | null;
  averageTotal: number | null;
  /** mostExpensive.total − cheapest.total (null with <2 complete estimates). */
  spread: number | null;
  completeCount: number;
}

/**
 * Computes the estimated total expense for one hospital for the given
 * selection. Hospitals that do not list a selected service keep the line with
 * a null price and are marked `complete: false` instead of guessing.
 */
export function estimateHospital(
  hospital: Hospital,
  catalog: ServiceCatalogEntry[],
  selection: Selection,
  doctorFee: number
): HospitalEstimate {
  const catalogByKey = new Map(catalog.map((entry) => [entry.key, entry]));
  const safeFee =
    Number.isFinite(doctorFee) && doctorFee > 0 ? Math.round(doctorFee) : 0;

  const lines: EstimateLine[] = [];
  let itemsTotal = 0;
  const missing: string[] = [];

  for (const [key, rawQty] of Object.entries(selection)) {
    const qty = Math.floor(Number(rawQty));
    if (!Number.isFinite(qty) || qty <= 0) continue;
    const entry = catalogByKey.get(key);
    if (!entry) continue;
    const service = findService(hospital, key);
    if (!service) {
      lines.push({
        key,
        name: entry.name,
        category: entry.category,
        unit: entry.unit,
        qty,
        unitPrice: null,
        lineTotal: null,
      });
      missing.push(entry.name);
      continue;
    }
    const unitPrice = serviceEffectivePrice(service);
    const lineTotal = unitPrice * qty;
    itemsTotal += lineTotal;
    lines.push({
      key,
      name: entry.name,
      category: entry.category,
      unit: entry.unit,
      qty,
      unitPrice,
      lineTotal,
    });
  }

  return {
    hospital,
    lines,
    itemsTotal,
    doctorFee: safeFee,
    total: itemsTotal + safeFee,
    complete: missing.length === 0,
    missing,
  };
}

export function estimateAll(
  hospitals: Hospital[],
  catalog: ServiceCatalogEntry[],
  selection: Selection,
  doctorFee: number
): HospitalEstimate[] {
  return hospitals
    .map((hospital) => estimateHospital(hospital, catalog, selection, doctorFee))
    .sort((a, b) => {
      if (a.complete !== b.complete) return a.complete ? -1 : 1;
      return a.total - b.total;
    });
}

/** Summarises complete estimates only — partial quotes are never averaged. */
export function summarizeEstimates(
  estimates: HospitalEstimate[]
): EstimateSummary {
  const complete = estimates.filter((estimate) => estimate.complete);
  if (complete.length === 0) {
    return {
      cheapest: null,
      mostExpensive: null,
      averageTotal: null,
      spread: null,
      completeCount: 0,
    };
  }
  const totals = complete.map((estimate) => estimate.total);
  const cheapest = complete.reduce((min, est) =>
    est.total < min.total ? est : min
  );
  const mostExpensive = complete.reduce((max, est) =>
    est.total > max.total ? est : max
  );
  const averageTotal = Math.round(
    totals.reduce((sum, total) => sum + total, 0) / totals.length
  );
  return {
    cheapest,
    mostExpensive,
    averageTotal,
    spread:
      complete.length > 1 ? mostExpensive.total - cheapest.total : null,
    completeCount: complete.length,
  };
}

/**
 * Budget check used by the "শুধু বাজেটের মধ্যে দেখান" filter. Incomplete
 * estimates fail closed: an unknown price can never be confirmed to fit.
 */
export function isWithinBudget(
  estimate: HospitalEstimate,
  budget: number | null
): boolean {
  if (budget === null || !Number.isFinite(budget) || budget <= 0) return true;
  return estimate.complete && estimate.total <= budget;
}

export interface BedRates {
  ward: number | null;
  cabin: number | null;
  deluxeCabin: number | null;
  icu: number | null;
  nicu: number | null;
  ccu: number | null;
  hdu: number | null;
}

function servicePriceByKeywords(
  hospital: Hospital,
  keywords: string[]
): number | null {
  for (const service of hospital.services ?? []) {
    const name = normalizeServiceKey(service.name);
    if (keywords.some((keyword) => name.includes(keyword))) {
      return serviceEffectivePrice(service);
    }
  }
  return null;
}

/**
 * Bed/critical-care day rates for the cabin & ICU comparison table. Uses the
 * structured hospital fields first, then falls back to keyword-matching the
 * seeded service names so partial admin-entered data still renders.
 */
export function getBedRates(hospital: Hospital): BedRates {
  const pick = (
    field: number | undefined,
    keywords: string[]
  ): number | null => {
    if (typeof field === "number" && field > 0) return field;
    return servicePriceByKeywords(hospital, keywords);
  };
  return {
    ward: pick(hospital.ward, ["জেনারেল বেড", "ওয়ার্ড"]),
    cabin: pick(hospital.cabin, ["স্ট্যান্ডার্ড সিঙ্গেল এসি কেবিন", "কেবিন ভাড়া"]),
    deluxeCabin: servicePriceByKeywords(hospital, ["ডিলাক্স", "ভিআইপি"]),
    icu: pick(hospital.icu, ["icu"]),
    nicu: pick(hospital.nicu, ["nicu"]),
    ccu: pick(hospital.ccu, ["ccu"]),
    hdu: servicePriceByKeywords(hospital, ["hdu"]),
  };
}

export interface ServiceComparisonRow {
  hospital: Hospital;
  price: number;
  /** Difference from the cheapest listed price (0 for the cheapest). */
  extraVsCheapest: number;
  /** Discount the hospital applies to this service, when listed. */
  discountPercent?: number;
}

/**
 * Ranks hospitals listing one service by price, ascending. Used for the
 * "same operation / test, different hospitals" comparison.
 */
export function compareServiceAcrossHospitals(
  hospitals: Hospital[],
  key: string
): ServiceComparisonRow[] {
  const rows: { hospital: Hospital; price: number; discountPercent?: number }[] = [];
  for (const hospital of hospitals) {
    const service = findService(hospital, key);
    if (service) {
      rows.push({
        hospital,
        price: serviceEffectivePrice(service),
        discountPercent:
          typeof service.discountPercent === "number" &&
          Number.isFinite(service.discountPercent) &&
          service.discountPercent > 0
            ? service.discountPercent
            : undefined,
      });
    }
  }
  rows.sort((a, b) => a.price - b.price);
  const cheapest = rows[0]?.price ?? 0;
  return rows.map((row) => ({
    ...row,
    extraVsCheapest: row.price - cheapest,
  }));
}

/** Sensible default quantity for a service, based on its unit/category. */
export function defaultQuantity(entry: ServiceCatalogEntry): number {
  const unit = entry.unit.toLowerCase();
  const name = entry.name.toLowerCase();
  if (unit.includes("প্রতিদিন")) return 3;
  if (name.includes("অক্সিজেন")) return 4;
  return 1;
}
