import test, { before } from "node:test";
import assert from "node:assert/strict";
import {
  sanitizeText,
  isValidBdPhone,
  normalizeBdPhone,
  validatePasswordStrength,
  verifyFileSignature,
} from "./security";
import { PAYMENTS, DISCLAIMERS } from "./constants";
import {
  calculateVerifiedOrderPricing,
  detectSymptomKey,
  getAvailableDepartments,
  groupDoctorsByDepartment,
} from "./cart";
import { catalogService } from "../services/catalog.service";

// The backend database is the source of truth; seed the in-memory catalog
// from a mocked /api/catalog payload before any test reads it.
const TEST_CATALOG = {
  hospitals: [
    {
      id: 2, tier: "mid", name: "ইবনে সিনা হাসপাতাল", dist: "ঢাকা", type: "private",
      addr: "ধানমন্ডি, ঢাকা", cabin: 3500, icu: 9500, nicu: 8500, ccu: 8000, ward: 1400,
      phone: "02-8112211",
      departments: ["Cardiology"],
      services: [
        { id: "h2-csection", name: "সিজারিয়ান ডেলিভারি প্যাকেজ", category: "Surgery Package", unit: "প্যাকেজ", price: 38000 },
      ],
    },
    {
      id: 3, tier: "prem", name: "স্কয়ার হাসপাতাল", dist: "ঢাকা", type: "corporate",
      addr: "পান্থপথ, ঢাকা", cabin: 9500, icu: 24000, nicu: 21000, ccu: 19500, ward: 3800,
      phone: "10616",
      services: [
        { id: "h3-csection", name: "সিজারিয়ান ডেলিভারি প্যাকেজ", category: "Surgery Package", unit: "প্যাকেজ", price: 92000 },
      ],
    },
  ],
  doctors: [],
  medicines: [
    { id: 101, name: "Napa Extend", generic: "Paracetamol", company: "Beximco", category: "ব্যথানাশক", unit: "500mg ট্যাবলেট", mrp: 22, price: 22, icon: "Pill", rx: false },
    { id: 104, name: "Bizoran", generic: "Bizoram", company: "Square", category: "মেডিকেল ডিভাইস", unit: "যন্ত্র", mrp: 145, price: 145, icon: "Pill", rx: true },
  ],
  knowledgeBase: {
    chest: {
      symptomText: "বুকে ব্যথা", condition: "অ্যানজাইনা", advice: "ডাক্তার দেখান",
      dept: "Cardiology", deptKey: "Cardiology", tests: ["ECG"],
      costs: { gov: { total: "১", doc: "১", test: "১" }, mid: { total: "২", doc: "২", test: "২" }, prem: { total: "৩", doc: "৩", test: "৩" } },
    },
  },
  costs: [
    { id: 1, name: "CBC (Complete Blood Count)", cat: "Lab Test", gov: 150, mid: 380, prem: 650 },
  ],
};

before(async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ success: true, data: TEST_CATALOG }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })) as typeof fetch;
  try {
    await catalogService.fetchFromDatabase();
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("sanitizeText removes XSS payloads and dangerous protocols", () => {
  const dirty = `<script>alert("xss")</script>Hello <img src=x onerror=alert(1)> javascript:void(0)`;
  const cleaned = sanitizeText(dirty);
  assert.equal(cleaned.includes("<script>"), false);
  assert.equal(cleaned.includes("onerror="), false);
  assert.equal(cleaned.includes("javascript:"), false);
  assert.equal(cleaned.includes("Hello"), true);
});

test("isValidBdPhone and normalizeBdPhone validate BD mobile numbers", () => {
  assert.equal(isValidBdPhone("01712345678"), true);
  assert.equal(isValidBdPhone("+8801812-345678"), true);
  assert.equal(normalizeBdPhone("+8801812-345678"), "01812345678");
  assert.equal(isValidBdPhone("০১৭১২৩৪৫৬৭৮"), true);
  assert.equal(normalizeBdPhone("+৮৮০১৮১২-৩৪৫৬৭৮"), "01812345678");
  assert.equal(isValidBdPhone("01112345678"), false);
  assert.equal(isValidBdPhone("0171234567"), false);
});

test("validatePasswordStrength enforces minimum length and rejects whitespace", () => {
  assert.equal(validatePasswordStrength("12345").valid, false);
  assert.equal(validatePasswordStrength("      ").valid, false);
  assert.equal(validatePasswordStrength("SecurePass123").valid, true);
});

test("payment methods contain no client-managed receiver or account details", () => {
  const serializedPayments = JSON.stringify(PAYMENTS).toLowerCase();
  assert.equal(serializedPayments.includes("medicost"), false);
  assert.equal(serializedPayments.includes("0000"), false);
});

test("calculateVerifiedOrderPricing includes all medicines regardless of legacy Rx flags", () => {
  // 101: Napa Extend (price 22), 104: Bizoran (price 145, formerly rx: true)
  const legacyRxMedicine = catalogService.getMedicines().find((item) => item.id === 104);
  assert.ok(legacyRxMedicine);
  legacyRxMedicine.rx = true;
  try {
    const order = calculateVerifiedOrderPricing(
      [
        { id: 101, qty: 2 },
        { id: 104, qty: 1 },
      ],
      "ঢাকা"
    );
    assert.equal(order.items.length, 2);
    assert.equal(order.subtotal, 22 * 2 + 145);
    assert.equal(order.items.every((item) => item.rx === false), true);
  } finally {
    legacyRxMedicine.rx = false;
  }
});

test("verifyFileSignature checks magic bytes for PDF, JPEG, and PNG", () => {
  const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]);
  const jpgBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
  const exeBytes = new Uint8Array([0x4d, 0x5a, 0x90, 0x00]);

  assert.equal(verifyFileSignature(pdfBytes, "application/pdf"), true);
  assert.equal(verifyFileSignature(jpgBytes, "image/jpeg"), true);
  assert.equal(verifyFileSignature(pngBytes, "image/png"), true);
  assert.equal(verifyFileSignature(exeBytes, "application/pdf"), false);
  assert.equal(verifyFileSignature(exeBytes, "image/jpeg"), false);
});

test("detectSymptomKey maps Bengali symptom text accurately and disclaimers exist", () => {
  assert.equal(detectSymptomKey("পেটের ডান দিকে ব্যথা ও বমি"), "stomach");
  assert.equal(detectSymptomKey("4 দিন ধরে তীব্র জ্বর ও মাথা ব্যথা"), "fever");
  assert.equal(detectSymptomKey("বুকের বাম পাশে চাপ ব্যথা ও শ্বাসকষ্ট"), "chest");
  assert.equal(DISCLAIMERS.medicalPrimary.includes("বিকল্প নয়"), true);
});

test("getAvailableDepartments and groupDoctorsByDepartment organize hospital doctors by backend departments", () => {
  const sampleDocs = [
    {
      id: 1,
      hospId: 2,
      name: "ডাঃ মাহমুদুল হাসান",
      deg: "MBBS",
      dept: "Cardiology",
      hosp: "ইবনে সিনা",
      dist: "ঢাকা",
      time: "5PM-9PM",
      fee: 800,
      status: "Active",
    },
    {
      id: 2,
      hospId: 2,
      name: "ডাঃ আয়েশা সিদ্দিকা",
      deg: "MBBS",
      dept: "Surgery",
      hosp: "ইবনে সিনা",
      dist: "ঢাকা",
      time: "6PM-9PM",
      fee: 700,
      status: "Active",
    },
  ];

  const depts = getAvailableDepartments(
    { departments: ["Surgery", "Cardiology"] },
    sampleDocs
  );
  assert.equal(depts.length, 2);
  assert.equal(depts[0].key, "Surgery");
  assert.equal(depts[1].key, "Cardiology");

  const groups = groupDoctorsByDepartment(
    sampleDocs,
    depts.map((d) => d.key)
  );
  assert.equal(groups.length, 2);
  assert.equal(groups[0].key, "Surgery");
  assert.equal(groups[0].doctors[0].name, "ডাঃ আয়েশা সিদ্দিকা");
});

test("catalogService loads the DB catalog: pass-through, normalization, and in-memory upsert", () => {
  // Data comes straight from the (mocked) backend payload — no local re-pricing
  const ibnSina = catalogService.getHospitalById(2);
  const square = catalogService.getHospitalById(3);
  assert.ok(ibnSina && square);
  assert.equal(ibnSina.cabin, 3500);
  assert.equal(square.cabin, 9500);

  // Hospital-specific services arrive with the catalog
  const squareCsec = catalogService
    .getHospitalServices(3)
    .find((s) => s.id.endsWith("-csection"));
  assert.ok(squareCsec);
  assert.equal(squareCsec.price, 92000);

  // Legacy category and rx flags are normalized on load
  const bizoran = catalogService.getMedicines().find((m) => m.id === 104);
  assert.ok(bizoran);
  assert.equal(bizoran.category, "মেডিক্যাল জেনেরিক আইটেম");
  assert.equal(bizoran.rx, false);

  // Knowledge base and cost tables load too
  assert.ok(catalogService.getKnowledgeBase().chest);
  assert.equal(catalogService.getCosts().length, 1);

  // Upsert updates the in-memory catalog
  const updated = catalogService.upsertHospitalFromBackend({
    ...ibnSina,
    icu: 9900,
  });
  assert.equal(updated.find((h) => h.id === 2)?.icu, 9900);
});
