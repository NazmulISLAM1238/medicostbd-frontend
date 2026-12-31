import type { DeliveryZone, PaymentMethod, TierKey } from "@/types";

/**
 * Service districts & delivery charges are business data — they live in the
 * database (delivery_zones) and arrive with /api/catalog. The list below is a
 * live view that gets populated by setServiceZones() when the catalog syncs;
 * nothing is hardcoded here.
 */
let serviceZones: DeliveryZone[] = [];

/** Live list of service districts, sourced from the database. */
export let DISTRICTS: string[] = [];

/** Replaces the in-memory zone list from the /api/catalog payload. */
export function setServiceZones(zones: DeliveryZone[] | undefined): void {
  serviceZones = Array.isArray(zones)
    ? zones.filter(
        (zone) =>
          zone &&
          typeof zone.district === "string" &&
          zone.district.trim().length > 0 &&
          Number.isFinite(zone.fee)
      )
    : [];
  DISTRICTS = serviceZones.map((zone) => zone.district);
}

export function getServiceZones(): DeliveryZone[] {
  return serviceZones;
}

/**
 * Delivery charge for a district, looked up from the database-backed zone list.
 * Unknown districts are charged at the highest configured zone fee; if the
 * catalog has not loaded yet, returns 0 (the backend recomputes the charge
 * authoritatively at order time).
 */
export function deliveryFee(district: string): number {
  const zone = serviceZones.find((z) => z.district === district);
  if (zone) return zone.fee;
  if (serviceZones.length === 0) return 0;
  return Math.max(...serviceZones.map((z) => z.fee));
}

/**
 * Payment methods exposed to customers.
 * SECURITY POLICY: Receiver (MediCostBD) bank account numbers, merchant IDs, branch names,
 * or wallet numbers are strictly omitted and never shown to the customer.
 */
export const PAYMENTS: Record<
  PaymentMethod,
  { label: string; hint: string; badge: string; logo: string }
> = {
  cod: {
    label: "ক্যাশ অন ডেলিভারি",
    hint: "ওষুধ ও সিল যাচাই করে ডেলিভারিম্যানের কাছে নগদ পরিশোধ করুন",
    badge: "পণ্য হাতে পেয়ে পরিশোধ",
    logo: "/brands/cod.svg",
  },
  sslcommerz: {
    label: "SSLCommerz (অনলাইন পেমেন্ট)",
    hint: "কার্ড, মোবাইল ব্যাংকিং বা ইন্টারনেট ব্যাংকিং — SSLCommerz গেটওয়ে",
    badge: "অনলাইন পেমেন্ট",
    logo: "/brands/sslcommerz.png",
  },
  sonali: {
    label: "Sonali Payment Gateway",
    hint: "সোনালী ব্যাংক — কার্ড, মোবাইল ব্যাংকিং ও ইন্টারনেট ব্যাংকিং",
    badge: "অনলাইন পেমেন্ট",
    logo: "/brands/sonali.png",
  },
};

export const TIER_META: Record<
  TierKey,
  { label: string; shortLabel: string; desc: string; active: string; panel: string; badgeText: string }
> = {
  gov: {
    label: "সরকারি হাসপাতাল",
    shortLabel: "সরকারি",
    desc: "খরচ সবচেয়ে সাশ্রয়ী ও সরকারি ভর্তুকিযুক্ত, তবে বহির্বিভাগে রোগীর চাপ ও অপেক্ষার সময় বেশি হতে পারে।",
    active: "bg-emerald-600 text-white shadow-xs",
    panel: "bg-emerald-50/80 border-emerald-200",
    badgeText: "text-emerald-700",
  },
  mid: {
    label: "প্রাইভেট হাসপাতাল",
    shortLabel: "প্রাইভেট",
    desc: "মাঝারি খরচে তুলনামূলক দ্রুত সিরিয়াল, নির্ধারিত চেম্বার সময় এবং আধুনিক ডায়াগনস্টিক সুবিধা।",
    active: "bg-brand-600 text-white shadow-xs",
    panel: "bg-brand-50/80 border-brand-200",
    badgeText: "text-brand-700",
  },
  prem: {
    label: "কর্পোরেট হাসপাতাল",
    shortLabel: "কর্পোরেট",
    desc: "আন্তর্জাতিক মানের মাল্টি-ডিসিপ্লিনারি কেয়ার ও উন্নত প্রযুক্তি, তবে চিকিৎসা ব্যয় তুলনামূলক বেশি।",
    active: "bg-indigo-600 text-white shadow-xs",
    panel: "bg-indigo-50/80 border-indigo-200",
    badgeText: "text-indigo-700",
  },
};

export const DEPT_LABELS: Record<string, string> = {
  Cardiology: "হৃদরোগ (Cardiology)",
  Surgery: "সার্জারি (Surgery)",
  Medicine: "মেডিসিন (Medicine)",
};

export const DISCLAIMERS = {
  medicalPrimary:
    "সতর্কতা: এটি কোনোভাবেই রেজিস্টার্ড চিকিৎসকের (BM&DC নিবন্ধিত ডাক্তার) পরামর্শ, রোগ নির্ণয় বা প্রেসক্রিপশনের বিকল্প নয়। এখানে প্রদর্শিত ফলাফল শুধুমাত্র প্রাথমিক ধারণা ও সম্ভাব্য খরচের পরিকল্পনার জন্য।",
  emergencyAlert:
    "জরুরি সতর্কতা: বুকে তীব্র চাপ ব্যথা, শ্বাসকষ্ট, অজ্ঞান হয়ে যাওয়া, কথা জড়িয়ে যাওয়া বা অতিরিক্ত রক্তক্ষরণের মতো জরুরি লক্ষণ দেখা দিলে এখানে সময় নষ্ট না করে তাৎক্ষণিক নিকটস্থ হাসপাতালের জরুরি বিভাগে (Emergency) যান অথবা 999 / 16263 নম্বরে কল করুন।",
  costEstimate:
    "খরচের সতর্কতা: ডাক্তারের ভিজিট ফি, ল্যাব টেস্ট, কেবিন ভাড়া ও সার্জারি প্যাকেজের এই হিসাবটি বাজার জরিপের ওপর ভিত্তি করে একটি আনুমানিক ধারণা। হাসপাতালের নীতিমালা, রোগীর শারীরিক অবস্থা ও সময়ের সাথে প্রকৃত খরচ পরিবর্তিত হতে পারে।",
  pharmacyRx:
    "ওষুধ সেবন সতর্কতা: রেজিস্টার্ড চিকিৎসকের পরামর্শ ছাড়া কোনো ওষুধ (বিশেষ করে অ্যান্টিবায়োটিক, স্টেরয়েড বা ঘুমের ওষুধ) সেবন করবেন না। এটি ডাক্তারের বিকল্প নয়।",
  paymentSecurity:
    "নিরাপত্তা ও গোপনীয়তা: আপনার পেমেন্ট এনক্রিপ্টেড মার্চেন্ট গেটওয়ের মাধ্যমে সম্পন্ন হয়; নিরাপত্তার স্বার্থে রিসিভারের কোনো ব্যাংক বা অ্যাকাউন্ট তথ্য এখানে প্রদর্শন করা হয় না। কখনোই আপনার পিন (PIN), ওটিপি (OTP) বা CVV কারো সাথে শেয়ার করবেন না।",
  bookingNotice:
    "সিরিয়াল সতর্কতা: অনলাইনে বুকিং রিকোয়েস্ট পাঠানোর পর সংশ্লিষ্ট হাসপাতালের চেম্বার ডেস্ক থেকে ফোনে সিরিয়াল নম্বর ও সময় নিশ্চিত করা হবে। জরুরি রোগীর ক্ষেত্রে সিরিয়ালের অপেক্ষা না করে সরাসরি জরুরি বিভাগে যোগাযোগ করুন।",
  vaultPrivacy:
    "তথ্য সুরক্ষা ও সতর্কতা: আপলোডকৃত প্রেসক্রিপশন ও রিপোর্ট শুধুমাত্র আপনার ব্যক্তিগত রেফারেন্সের জন্য সংরক্ষিত থাকে। হাসপাতালে বা ডাক্তারের চেম্বারে যাওয়ার সময় অবশ্যই মূল কাগজপত্র সাথে রাখুন।",
} as const;
