export interface ImportField {
  key: string;
  label: string;
  placeholder: string;
  type?: "number" | "text" | "textarea" | "select" | "boolean" | "list" | "json";
  required?: boolean;
  options?: { value: string; label: string }[];
  helpText?: string;
}

export const GENERIC_MEDICAL_ITEM_CATEGORY = "মেডিক্যাল জেনেরিক আইটেম";

export const importFields: Record<
  keyof typeof requiredFields,
  ImportField[]
> = {
  hospitals: [
    {
      key: "tier",
      label: "হাসপাতালের ধরন",
      placeholder: "হাসপাতালের ধরন বেছে নিন",
      type: "select",
      required: true,
      options: [
        { value: "gov", label: "সরকারি হাসপাতাল" },
        { value: "mid", label: "বেসরকারি হাসপাতাল" },
        { value: "prem", label: "প্রিমিয়াম হাসপাতাল" },
      ],
    },
    { key: "name", label: "হাসপাতালের নাম", placeholder: "যেমন: সিটি হাসপাতাল", required: true },
    { key: "dist", label: "জেলা", placeholder: "যেমন: ঢাকা", required: true },
    { key: "addr", label: "ঠিকানা", placeholder: "যেমন: মিরপুর-১০, ঢাকা", required: true },
    { key: "location.city", label: "শহর / সিটি কর্পোরেশন (ঐচ্ছিক)", placeholder: "যেমন: ঢাকা উত্তর সিটি কর্পোরেশন" },
    { key: "location.upazila", label: "উপজেলা (ঐচ্ছিক)", placeholder: "যেমন: সাভার" },
    { key: "location.thana", label: "থানা (ঐচ্ছিক)", placeholder: "যেমন: মিরপুর" },
    { key: "location.area", label: "এলাকা / ওয়ার্ড (ঐচ্ছিক)", placeholder: "যেমন: মিরপুর-১০, সেকশন ৬" },
    { key: "location.road", label: "সড়ক / রোড (ঐচ্ছিক)", placeholder: "যেমন: সেনপাড়া পর্বতা, রোড ৩" },
    { key: "location.building", label: "ভবন / হোল্ডিং (ঐচ্ছিক)", placeholder: "যেমন: প্লট ১২, ব্লক বি" },
    { key: "location.landmark", label: "নিকটবর্তী পরিচিত স্থান (ঐচ্ছিক)", placeholder: "যেমন: মেট্রো স্টেশনের পাশে" },
    { key: "location.postalCode", label: "পোস্টকোড (ঐচ্ছিক)", placeholder: "যেমন: ১২১৬" },
    { key: "location.mapUrl", label: "Google Maps লিংক (ঐচ্ছিক)", placeholder: "https://maps.google.com/?q=..." },
    { key: "cabin", label: "কেবিনের সংখ্যা", placeholder: "যেমন: 20", type: "number", required: true },
    { key: "phone", label: "ফোন নম্বর", placeholder: "যেমন: 02-1234567", required: true },
    { key: "icu", label: "ICU বেড (ঐচ্ছিক)", placeholder: "যেমন: 5", type: "number" },
    { key: "nicu", label: "NICU বেড (ঐচ্ছিক)", placeholder: "যেমন: 2", type: "number" },
    { key: "ccu", label: "CCU বেড (ঐচ্ছিক)", placeholder: "যেমন: 3", type: "number" },
    { key: "ward", label: "ওয়ার্ড বেড (ঐচ্ছিক)", placeholder: "যেমন: 40", type: "number" },
    {
      key: "departments",
      label: "বিভাগসমূহ (ঐচ্ছিক)",
      placeholder: "যেমন: Medicine, Cardiology, Surgery",
      type: "list",
      helpText: "একাধিক বিভাগের নাম কমা দিয়ে আলাদা করুন।",
    },
  ],
  doctors: [
    { key: "hospId", label: "হাসপাতালের ID", placeholder: "যেমন: 101", type: "number", required: true },
    { key: "name", label: "ডাক্তারের নাম", placeholder: "যেমন: ডা. উদাহরণ", required: true },
    { key: "deg", label: "ডিগ্রি", placeholder: "যেমন: MBBS, FCPS", required: true },
    { key: "dept", label: "বিভাগ / বিশেষজ্ঞতা", placeholder: "যেমন: Medicine", required: true },
    { key: "hosp", label: "হাসপাতালের নাম", placeholder: "যেমন: সিটি হাসপাতাল", required: true },
    { key: "dist", label: "জেলা", placeholder: "যেমন: ঢাকা", required: true },
    { key: "time", label: "রোগী দেখার সময়", placeholder: "যেমন: সন্ধ্যা ৬টা–৯টা", required: true },
    { key: "fee", label: "ভিজিট ফি (৳)", placeholder: "যেমন: 500", type: "number", required: true },
    { key: "status", label: "অবস্থা", placeholder: "যেমন: Active", required: true },
    { key: "bmdcReg", label: "BMDC রেজিস্ট্রেশন", placeholder: "যেমন: A-12345", required: true },
    {
      key: "serialPhones",
      label: "সিরিয়াল যোগাযোগ নম্বর",
      placeholder: 'যেমন: ["02-12345678","01700000000"]',
      type: "json",
      required: true,
      helpText: "এক বা একাধিক নম্বর JSON array হিসেবে দিন।",
    },
  ],
  medicines: [
    { key: "name", label: "ওষুধের নাম", placeholder: "যেমন: Napa", required: true },
    { key: "generic", label: "জেনেরিক নাম", placeholder: "যেমন: Paracetamol", required: true },
    { key: "company", label: "প্রস্তুতকারক কোম্পানি", placeholder: "যেমন: বেক্সিমকো", required: true },
    { key: "category", label: "ধরন / ক্যাটাগরি", placeholder: "যেমন: Tablet", required: true },
    { key: "unit", label: "পরিমাপ / ইউনিট", placeholder: "যেমন: 500mg", required: true },
    { key: "mrp", label: "গায়ে লেখা দাম (৳)", placeholder: "যেমন: 2.5", type: "number", required: true },
    { key: "price", label: "বিক্রয়মূল্য (৳)", placeholder: "যেমন: 2", type: "number", required: true },
    { key: "icon", label: "আইকন", placeholder: "যেমন: Pill", required: true },
  ],
  genericItems: [
    { key: "name", label: "জেনেরিক আইটেমের নাম", placeholder: "যেমন: সার্জিক্যাল মাস্ক", required: true },
    { key: "company", label: "প্রস্তুতকারক / ব্র্যান্ড", placeholder: "যেমন: XYZ Healthcare", required: true },
    { key: "unit", label: "পরিমাপ / ইউনিট", placeholder: "যেমন: ১টি / ১ প্যাকেট", required: true },
    { key: "mrp", label: "গায়ে লেখা দাম (৳)", placeholder: "যেমন: 100", type: "number", required: true },
    { key: "price", label: "বিক্রয়মূল্য (৳)", placeholder: "যেমন: 85", type: "number", required: true },
  ],
  deliveryZones: [
    { key: "district", label: "জেলা / সেবা এলাকা", placeholder: "যেমন: ঢাকা", required: true },
    { key: "fee", label: "ডেলিভারি চার্জ (৳)", placeholder: "যেমন: 60", type: "number", required: true },
  ],
};

const numericFields = new Set([
  "id", "hospId", "fee", "mrp", "price", "cabin", "icu", "nicu", "ccu", "ward",
  "gov", "mid", "prem", "location.latitude", "location.longitude",
]);

const jsonFields = new Set(["departments", "services", "serialPhones"]);
const requiredFields = {
  hospitals: [
    "tier", "name", "dist", "addr", "cabin", "phone",
  ],
  doctors: ["hospId", "name", "deg", "dept", "hosp", "dist", "time", "fee", "status", "bmdcReg", "serialPhones"],
  medicines: ["name", "generic", "company", "category", "unit", "mrp", "price", "icon"],
  genericItems: ["name", "company", "unit", "mrp", "price"],
  deliveryZones: ["district", "fee"],
} as const;

export function parseFormImport(
  values: Record<string, string>,
  category: keyof typeof requiredFields
): Record<string, unknown> {
  const item: Record<string, unknown> = {};
  const location: Record<string, unknown> = {};

  for (const field of importFields[category]) {
    const value = values[field.key]?.trim() ?? "";
    if (!value) {
      if (field.required) throw new Error(`${field.label} পূরণ করুন।`);
      continue;
    }

    if (numericFields.has(field.key)) {
      const number = Number(value);
      if (!Number.isFinite(number)) throw new Error(`${field.label}-এ সঠিক সংখ্যা লিখুন।`);
      if ((field.key === "id" || field.key === "hospId") && (!Number.isInteger(number) || number < 1)) {
        throw new Error(`${field.label}-এ ১ বা তার বেশি পূর্ণসংখ্যা লিখুন।`);
      }
      if (field.key.startsWith("location.")) {
        location[field.key.slice("location.".length)] = number;
      } else {
        item[field.key] = number;
      }
    } else if (field.key === "departments") {
      const departments = value.split(",").map((entry) => entry.trim()).filter(Boolean);
      if (category === "hospitals" && field.required && !departments.length) {
        throw new Error(`${field.label}-এ অন্তত একটি বিভাগ দিন।`);
      }
      item[field.key] = departments;
    } else if (jsonFields.has(field.key)) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(value) as unknown;
      } catch {
        throw new Error(`${field.label}-এ সঠিক JSON দিন।`);
      }
      if (!Array.isArray(parsed)) throw new Error(`${field.label}-এ JSON array দিন।`);
      if (
        field.key === "serialPhones" &&
        (!parsed.length ||
          !parsed.every((phone) => typeof phone === "string" && phone.trim()))
      ) {
        throw new Error(`${field.label}-এ অন্তত একটি তথ্য দিন।`);
      }
      item[field.key] = parsed;
    } else if (field.key.startsWith("location.")) {
      location[field.key.slice("location.".length)] = value;
    } else {
      item[field.key] = value;
    }
  }

  if (Object.keys(location).length > 0) item.location = location;
  if (category === "hospitals" && typeof item.tier === "string") {
    item.type =
      item.tier === "gov"
        ? "সরকারি (Govt)"
        : item.tier === "prem"
          ? "কর্পোরেট (Premium)"
          : "প্রাইভেট (Mid-Range)";
  }
  if (category === "medicines") item.rx = false;
  return item;
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const normalized = text.replace(/\r\n?/g, "\n");

  for (let index = 0; index < normalized.length; index += 1) {
    const character = normalized[index];
    if (quoted) {
      if (character === '"' && normalized[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        cell += character;
      }
    } else if (character === '"' && cell.length === 0) {
      quoted = true;
    } else if (character === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (character === "\n") {
      row.push(cell.trim());
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += character;
    }
  }

  if (quoted) throw new Error("CSV-তে একটি quotation mark বন্ধ হয়নি।");
  row.push(cell.trim());
  if (row.some((value) => value !== "")) rows.push(row);
  return rows;
}

export function parseCsvImport(
  text: string,
  category: keyof typeof requiredFields
): Record<string, unknown>[] {
  const rows = parseCsvRows(text);
  const headers = rows.shift()?.map((header, index) =>
    index === 0 ? header.replace(/^\uFEFF/, "") : header
  );
  if (!headers?.length || headers.some((header) => !header)) {
    throw new Error("প্রথম লাইনে field header দিন (যেমন: id,name)।");
  }
  if (new Set(headers).size !== headers.length) {
    throw new Error("CSV header-এ একই field একাধিকবার আছে।");
  }
  const missingHeaders = requiredFields[category].filter((field) => !headers.includes(field));
  if (missingHeaders.length) {
    throw new Error(`CSV header-এ এই field-গুলো আবশ্যক: ${missingHeaders.join(", ")}`);
  }

  const items = rows.map((values, rowIndex) => {
    if (values.length !== headers.length) {
      throw new Error(`${rowIndex + 2} নম্বর লাইনে field-এর সংখ্যা মেলেনি।`);
    }

    const item: Record<string, unknown> = {};
    const location: Record<string, unknown> = {};
    headers.forEach((header, index) => {
      const value = values[index];
      if (value === "") return;

      if (numericFields.has(header)) {
        const number = Number(value);
        if (!Number.isFinite(number)) {
          throw new Error(`${rowIndex + 2} নম্বর লাইনের ${header} field-এ বৈধ সংখ্যা দিন।`);
        }
        if (header.startsWith("location.")) {
          location[header.slice("location.".length)] = number;
        } else {
          item[header] = number;
        }
      } else if (header === "rx") {
        item[header] = false;
      } else if (header === "departments") {
        const departments = value.split(",").map((entry) => entry.trim()).filter(Boolean);
        if (category === "doctors" && !departments.length) {
          throw new Error(`${rowIndex + 2} নম্বর লাইনে অন্তত একটি বিভাগ দিন।`);
        }
        item[header] = departments;
      } else if (jsonFields.has(header)) {
        try {
          item[header] = JSON.parse(value) as unknown;
        } catch {
          throw new Error(`${rowIndex + 2} নম্বর লাইনের ${header} field-এ বৈধ JSON দিন।`);
        }
        if (
          header === "serialPhones" &&
          (!Array.isArray(item[header]) ||
            !(item[header] as unknown[]).length ||
            !(item[header] as unknown[]).every(
              (phone) => typeof phone === "string" && phone.trim()
            ))
        ) {
          throw new Error(`${rowIndex + 2} নম্বর লাইনে ${header}-এর অন্তত একটি তথ্য দিন।`);
        }
      } else if (header.startsWith("location.")) {
        location[header.slice("location.".length)] = value;
      } else {
        item[header] = value;
      }
    });
    if (Object.keys(location).length > 0) item.location = location;

    const missingFields = requiredFields[category].filter((field) => {
      const value = field.startsWith("location.")
        ? location[field.slice("location.".length)]
        : item[field];
      return value === undefined || value === "";
    });
    if (missingFields.length) {
      throw new Error(`${rowIndex + 2} নম্বর লাইনে এই field-গুলো আবশ্যক: ${missingFields.join(", ")}`);
    }
    if (
      !["hospitals", "doctors", "medicines", "genericItems", "deliveryZones"].includes(category) &&
      (!Number.isInteger(item.id) || Number(item.id) < 1)
    ) {
      throw new Error(`${rowIndex + 2} নম্বর লাইনে বৈধ id আবশ্যক।`);
    }
    if (category === "hospitals" && typeof item.tier === "string" && !item.type) {
      item.type =
        item.tier === "gov"
          ? "সরকারি (Govt)"
          : item.tier === "prem"
            ? "কর্পোরেট (Premium)"
            : "প্রাইভেট (Mid-Range)";
    }
    if (category === "medicines") item.rx = false;
    return item;
  });

  if (!items.length) throw new Error("Import করার জন্য অন্তত একটি data row দিন।");
  return items;
}
