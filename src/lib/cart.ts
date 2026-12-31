import { catalogService } from "@/services/catalog.service";
import { deliveryFee, DEPT_LABELS } from "@/lib/constants";
import type { Doctor, Hospital, OrderItem } from "@/types";

/**
 * Turns {id, qty} pairs into verified cart items using authoritative catalog prices;
 * skips medicines that no longer exist or have non-positive quantities.
 */
export function toCartItems(items: { id: number; qty: number }[]): OrderItem[] {
  return items.flatMap<OrderItem>((i) => {
    const qty = Math.max(0, Math.min(99, Math.floor(Number(i.qty) || 0)));
    if (qty <= 0) return [];
    const m = catalogService.getMedicines().find((x) => x.id === i.id);
    if (!m) return [];

    return [
      {
        id: m.id,
        name: m.name,
        unit: m.unit,
        price: m.price,
        qty,
        rx: false,
      },
    ];
  });
}

/**
 * Recalculates order totals from the catalog; the server repeats this check before persistence.
 */
export function calculateVerifiedOrderPricing(
  rawItems: { id: number; qty: number }[],
  district: string
): {
  items: OrderItem[];
  subtotal: number;
  delivery: number;
  total: number;
} {
  const items = toCartItems(rawItems);
  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const delivery = items.length > 0 ? deliveryFee(district) : 0;
  const total = subtotal + delivery;
  return { items, subtotal, delivery, total };
}

/**
 * Detects symptom category key from Bengali or English user text.
 */
export function detectSymptomKey(text: string, fallback = "chest"): string {
  const t = text.toLowerCase();
  if (/পেট|বমি|ডান দিকে|আলসার|গ্যাস্ট্রিক|stomach|abdomen|vomit|appendic/i.test(t)) {
    return "stomach";
  }
  if (/জ্বর|মাথা|ডেঙ্গু|দুর্বল|ঠান্ডা|fever|dengue|headache|weak/i.test(t)) {
    return "fever";
  }
  if (/বুক|শ্বাস|হৃদ|হার্ট|প্রেসার|chest|heart|breath|cardiac/i.test(t)) {
    return "chest";
  }
  return fallback;
}

/**
 * Returns the available departments for a hospital (or set of hospitals),
 * merging backend-supplied `hospital.departments` with departments present in `doctors`.
 */
export function getAvailableDepartments(
  hospital: Pick<Hospital, "departments"> | undefined,
  doctors: Doctor[]
): { key: string; label: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const d of doctors) {
    counts.set(d.dept, (counts.get(d.dept) ?? 0) + 1);
  }

  const orderedKeys: string[] = [];
  if (hospital?.departments && hospital.departments.length > 0) {
    for (const k of hospital.departments) {
      if (!orderedKeys.includes(k)) orderedKeys.push(k);
    }
  }
  for (const k of counts.keys()) {
    if (!orderedKeys.includes(k)) orderedKeys.push(k);
  }

  return orderedKeys.map((key) => ({
    key,
    label: DEPT_LABELS[key] ?? key,
    count: counts.get(key) ?? 0,
  }));
}

/**
 * Groups doctors by department in the order of available departments so customers can browse easily.
 */
export function groupDoctorsByDepartment(
  doctors: Doctor[],
  deptOrder?: string[]
): { key: string; label: string; doctors: Doctor[] }[] {
  const map = new Map<string, Doctor[]>();
  for (const d of doctors) {
    const list = map.get(d.dept) ?? [];
    list.push(d);
    map.set(d.dept, list);
  }

  const keys = deptOrder
    ? [
        ...deptOrder.filter((k) => map.has(k)),
        ...Array.from(map.keys()).filter((k) => !deptOrder.includes(k)),
      ]
    : Array.from(map.keys());

  return keys.map((key) => ({
    key,
    label: DEPT_LABELS[key] ?? key,
    doctors: map.get(key) ?? [],
  }));
}
