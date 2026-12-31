import test from "node:test";
import assert from "node:assert/strict";
import {
  collectServiceCatalog,
  compareServiceAcrossHospitals,
  defaultQuantity,
  estimateAll,
  estimateHospital,
  getBedRates,
  isWithinBudget,
  normalizeServiceKey,
  summarizeEstimates,
} from "./estimate";
import type { Hospital } from "@/types";

const HOSPITALS: Hospital[] = [
  {
    id: 1,
    tier: "gov",
    name: "সরকারি হাসপাতাল",
    dist: "ঢাকা",
    type: "সরকারি",
    addr: "ঢাকা",
    cabin: 1000,
    ward: 150,
    icu: 2000,
    nicu: 1500,
    ccu: 1500,
    phone: "123",
    services: [
      { id: "1a", name: "CBC (Complete Blood Count)", category: "Lab Test", unit: "প্রতি পরীক্ষা", price: 150 },
      { id: "1b", name: "স্ট্যান্ডার্ড সিঙ্গেল এসি কেবিন ভাড়া", category: "Bed & Cabin", unit: "প্রতিদিন", price: 1000 },
      { id: "1c", name: "সিজারিয়ান ডেলিভারি প্যাকেজ (C-Section)", category: "Surgery Package", unit: "প্যাকেজ", price: 8000 },
      { id: "1d", name: "HDU (হাই ডিপেন্ডেন্সি ইউনিট)", category: "Critical Care (ICU/NICU/CCU)", unit: "প্রতিদিন", price: 1000 },
    ],
  },
  {
    id: 2,
    tier: "mid",
    name: "মিড হাসপাতাল",
    dist: "ঢাকা",
    type: "প্রাইভেট",
    addr: "ঢাকা",
    cabin: 3500,
    ward: 1400,
    icu: 9500,
    phone: "123",
    services: [
      { id: "2a", name: "CBC (Complete Blood Count)", category: "Lab Test", unit: "প্রতি পরীক্ষা", price: 380 },
      { id: "2b", name: "স্ট্যান্ডার্ড সিঙ্গেল এসি কেবিন ভাড়া", category: "Bed & Cabin", unit: "প্রতিদিন", price: 3500 },
      { id: "2c", name: "সিজারিয়ান ডেলিভারি প্যাকেজ (C-Section)", category: "Surgery Package", unit: "প্যাকেজ", price: 38000 },
    ],
  },
  {
    id: 3,
    tier: "prem",
    name: "প্রিমিয়াম হাসপাতাল",
    dist: "চট্টগ্রাম",
    type: "কর্পোরেট",
    addr: "চট্টগ্রাম",
    cabin: 9500,
    phone: "123",
    // Deliberately missing CBC to exercise incomplete estimates.
    services: [
      { id: "3b", name: "স্ট্যান্ডার্ড সিঙ্গেল এসি কেবিন ভাড়া", category: "Bed & Cabin", unit: "প্রতিদিন", price: 9500 },
      { id: "3c", name: "সিজারিয়ান ডেলিভারি প্যাকেজ (C-Section)", category: "Surgery Package", unit: "প্যাকেজ", price: 92000 },
    ],
  },
];

const catalog = collectServiceCatalog(HOSPITALS);

test("normalizeServiceKey collapses whitespace and case", () => {
  assert.equal(normalizeServiceKey("  CBC   (Complete\nBlood Count) "), "cbc (complete blood count)");
});

test("collectServiceCatalog unions services with price ranges", () => {
  const cbc = catalog.find((e) => e.name.startsWith("CBC"));
  assert.ok(cbc);
  assert.equal(cbc.offering, 2);
  assert.equal(cbc.minPrice, 150);
  assert.equal(cbc.maxPrice, 380);
});

test("estimateHospital sums selected lines and adds doctor fee", () => {
  const cbcKey = normalizeServiceKey("CBC (Complete Blood Count)");
  const csectionKey = normalizeServiceKey("সিজারিয়ান ডেলিভারি প্যাকেজ (C-Section)");
  const estimate = estimateHospital(HOSPITALS[0], catalog, { [cbcKey]: 2, [csectionKey]: 1 }, 500);
  assert.equal(estimate.itemsTotal, 150 * 2 + 8000);
  assert.equal(estimate.total, 150 * 2 + 8000 + 500);
  assert.equal(estimate.complete, true);
  assert.deepEqual(estimate.missing, []);
});

test("estimateHospital fails closed on missing services", () => {
  const cbcKey = normalizeServiceKey("CBC (Complete Blood Count)");
  const estimate = estimateHospital(HOSPITALS[2], catalog, { [cbcKey]: 1 }, 0);
  assert.equal(estimate.complete, false);
  assert.equal(estimate.missing.length, 1);
  assert.equal(estimate.total, 0);
});

test("estimateHospital ignores zero/negative/NaN quantities", () => {
  const cbcKey = normalizeServiceKey("CBC (Complete Blood Count)");
  const estimate = estimateHospital(HOSPITALS[0], catalog, { [cbcKey]: 0 }, Number.NaN);
  assert.equal(estimate.total, 0);
  assert.equal(estimate.lines.length, 0);
});

test("estimateAll sorts complete estimates first, then by total", () => {
  const cbcKey = normalizeServiceKey("CBC (Complete Blood Count)");
  const result = estimateAll(HOSPITALS, catalog, { [cbcKey]: 1 }, 0);
  assert.equal(result[0].hospital.id, 1);
  assert.equal(result[1].hospital.id, 2);
  assert.equal(result[2].hospital.id, 3); // incomplete last
});

test("summarizeEstimates averages complete estimates only", () => {
  const cbcKey = normalizeServiceKey("CBC (Complete Blood Count)");
  const estimates = estimateAll(HOSPITALS, catalog, { [cbcKey]: 1 }, 0);
  const summary = summarizeEstimates(estimates);
  assert.equal(summary.completeCount, 2);
  assert.equal(summary.cheapest?.hospital.id, 1);
  assert.equal(summary.mostExpensive?.hospital.id, 2);
  assert.equal(summary.averageTotal, Math.round((150 + 380) / 2));
  assert.equal(summary.spread, 230);
});

test("isWithinBudget requires complete estimates", () => {
  const cbcKey = normalizeServiceKey("CBC (Complete Blood Count)");
  const [gov, , prem] = estimateAll(HOSPITALS, catalog, { [cbcKey]: 1 }, 0);
  assert.equal(isWithinBudget(gov, 200), true);
  assert.equal(isWithinBudget(gov, 100), false);
  assert.equal(isWithinBudget(prem, 100000), false); // incomplete never fits
  assert.equal(isWithinBudget(gov, null), true);
});

test("getBedRates prefers structured fields and falls back to services", () => {
  const gov = getBedRates(HOSPITALS[0]);
  assert.equal(gov.cabin, 1000);
  assert.equal(gov.ward, 150);
  assert.equal(gov.icu, 2000);
  assert.equal(gov.hdu, 1000); // from services
  assert.equal(gov.deluxeCabin, null); // not listed anywhere
  const prem = getBedRates(HOSPITALS[2]);
  assert.equal(prem.cabin, 9500);
  assert.equal(prem.icu, null);
});

test("compareServiceAcrossHospitals ranks by price with deltas", () => {
  const csectionKey = normalizeServiceKey("সিজারিয়ান ডেলিভারি প্যাকেজ (C-Section)");
  const rows = compareServiceAcrossHospitals(HOSPITALS, csectionKey);
  assert.deepEqual(rows.map((r) => r.hospital.id), [1, 2, 3]);
  assert.equal(rows[0].extraVsCheapest, 0);
  assert.equal(rows[1].extraVsCheapest, 30000);
});

test("defaultQuantity picks 3 for per-day units, 4 for oxygen, else 1", () => {
  const daily = catalog.find((e) => e.unit.includes("প্রতিদিন"));
  assert.ok(daily);
  assert.equal(defaultQuantity(daily), 3);
  assert.equal(defaultQuantity({ key: "x", name: "সাধারণ টেস্ট", category: "Lab Test", unit: "প্রতি পরীক্ষা", offering: 1, minPrice: 1, maxPrice: 1 }), 1);
});

test("serviceEffectivePrice applies valid discounts and clamps bad ones", async () => {
  const { serviceEffectivePrice } = await import("./estimate");
  assert.equal(serviceEffectivePrice({ id: "s", name: "CBC", category: "Lab Test", unit: "প্রতি পরীক্ষা", price: 200 }), 200);
  assert.equal(serviceEffectivePrice({ id: "s", name: "CBC", category: "Lab Test", unit: "প্রতি পরীক্ষা", price: 200, discountPercent: 15 }), 170);
  assert.equal(serviceEffectivePrice({ id: "s", name: "CBC", category: "Lab Test", unit: "প্রতি পরীক্ষা", price: 200, discountPercent: 0 }), 200);
  assert.equal(serviceEffectivePrice({ id: "s", name: "CBC", category: "Lab Test", unit: "প্রতি পরীক্ষা", price: 200, discountPercent: 150 }), 0);
  assert.equal(serviceEffectivePrice({ id: "s", name: "CBC", category: "Lab Test", unit: "প্রতি পরীক্ষা", price: 200, discountPercent: Number.NaN }), 200);
});

test("estimateHospital uses discounted price for line totals", () => {
  const discounted: Hospital = {
    ...HOSPITALS[0],
    id: 99,
    services: [
      { id: "99a", name: "CBC (Complete Blood Count)", category: "Lab Test", unit: "প্রতি পরীক্ষা", price: 200, discountPercent: 50 },
    ],
  };
  const cbcKey = normalizeServiceKey("CBC (Complete Blood Count)");
  const estimate = estimateHospital(discounted, catalog, { [cbcKey]: 2 }, 100);
  assert.equal(estimate.itemsTotal, 200); // 2 × 100 after 50% off
  assert.equal(estimate.total, 300);
});
