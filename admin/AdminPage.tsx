import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Banknote,
  CheckCircle2,
  FileText,
  Hospital,
  LogIn,
  LogOut,
  Plus,
  Pill,
  PackageCheck,
  Pencil,
  Printer,
  RefreshCw,
  Search,
  ShoppingBag,
  Truck,
  Trash2,
  Upload,
  UserRound,
  X,
} from "lucide-react";
import { createPortal } from "react-dom";
import ReceiptDocument from "@/components/receipt/ReceiptDocument";
import type { Order } from "@/types";
import {
  adminLogin,
  completeOrderDelivery,
  createDoctor,
  createHospital,
  createMedicine,
  deleteDoctor,
  deleteHospital,
  deleteMedicine,
  fetchAdminStats,
  fetchDoctors,
  fetchHospitals,
  fetchMedicines,
  fetchOrders,
  fetchDeliveryZones,
  getAdminToken,
  deleteDeliveryZone,
  importDeliveryZones,
  updateDeliveryZone,
  updateDoctor,
  updateHospital,
  updateMedicine,
  importDoctors,
  importHospitals,
  importMedicines,
  logoutAdmin,
  setAdminToken,
  type AdminStats,
} from "./admin-api";
import {
  GENERIC_MEDICAL_ITEM_CATEGORY,
  importFields,
  parseCsvImport,
  parseFormImport,
} from "./csv-import";

type Section = "dashboard" | "hospitals" | "doctors" | "medicines" | "deliveryZones" | "orders" | "payments";
type OrderTab = "all" | "pending" | "complete";
type OrderPeriod = "all" | "day" | "month" | "last3months";
type RecordRow = Record<string, unknown>;
type HospitalServiceDraft = {
  name: string;
  category: string;
  unit: string;
  price: string;
  discount: string;
};

const orderTabs: { key: OrderTab; label: string }[] = [
  { key: "all", label: "সব অর্ডার" },
  { key: "pending", label: "ডেলিভারি বাকি" },
  { key: "complete", label: "ডেলিভারি সম্পন্ন" },
];

const sections: { key: Section; label: string; icon: typeof Activity }[] = [
  { key: "dashboard", label: "Dashboard", icon: Activity },
  { key: "hospitals", label: "হাসপাতাল", icon: Hospital },
  { key: "doctors", label: "ডাক্তার", icon: UserRound },
  { key: "medicines", label: "ওষুধ ও জেনেরিক আইটেম", icon: Pill },
  { key: "deliveryZones", label: "ডেলিভারি চার্জ", icon: Truck },
  { key: "orders", label: "অর্ডার", icon: ShoppingBag },
  { key: "payments", label: "পেমেন্ট", icon: Banknote },
];

const dataConfig: Partial<
  Record<
    Section,
    {
      fetch: () => Promise<RecordRow[]>;
    remove?: (id: string | number) => Promise<void>;
      import?: (items: unknown[]) => Promise<void>;
      importType?: "hospitals" | "doctors" | "medicines" | "deliveryZones";
      update?: (id: string | number, payload: Record<string, unknown>) => Promise<Record<string, unknown>>;
      nameField: string;
    }
  >
> = {
  hospitals: { fetch: fetchHospitals, remove: deleteHospital, import: importHospitals, importType: "hospitals", update: updateHospital, nameField: "name" },
  doctors: { fetch: fetchDoctors, remove: deleteDoctor, import: importDoctors, importType: "doctors", update: updateDoctor, nameField: "name" },
  medicines: { fetch: fetchMedicines, remove: deleteMedicine, import: importMedicines, importType: "medicines", update: updateMedicine, nameField: "name" },
  deliveryZones: { fetch: fetchDeliveryZones, remove: (id) => deleteDeliveryZone(String(id)), import: importDeliveryZones, importType: "deliveryZones", update: (id, payload) => updateDeliveryZone(String(id), payload), nameField: "district" },
  orders: { fetch: fetchOrders, nameField: "name" },
  payments: { fetch: fetchOrders, nameField: "name" },
};

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "অনুরোধটি সম্পন্ন করা যায়নি।";
}

function asGenericMedicalItem(item: Record<string, unknown>): Record<string, unknown> {
  return {
    ...item,
    generic: String(item.name),
    category: GENERIC_MEDICAL_ITEM_CATEGORY,
    icon: "fa-kit-medical",
    rx: false,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function orderText(value: unknown, fallback = "—"): string {
  return typeof value === "string" || typeof value === "number"
    ? String(value)
    : fallback;
}

function orderMoney(value: unknown): string {
  const amount = Number(value);
  return Number.isFinite(amount) ? `৳ ${amount.toLocaleString("en-IN")}` : "—";
}

/** Effective price after an admin-set discount percent (0–100). */
function effectiveServicePrice(service: Record<string, unknown>): number {
  const price = Number(service.price);
  if (!Number.isFinite(price)) return 0;
  const d = Number(service.discountPercent);
  if (!Number.isFinite(d) || d <= 0) return price;
  const clamped = Math.min(100, Math.max(0, d));
  return Math.round((price * (100 - clamped)) / 100);
}

/** Maps an admin order row (RecordRow) into a typed Order for the receipt view. */
function orderRowToOrder(row: RecordRow): Order | null {
  const id = orderText(row.id, "").trim();
  if (!id) return null;
  const items = Array.isArray(row.items)
    ? row.items.filter(isRecord).map((item) => ({
        id: Number(item.id) || 0,
        name: orderText(item.name, "ওষুধ"),
        unit: orderText(item.unit, ""),
        price: Number(item.price) || 0,
        qty: Number(item.qty) || 1,
        rx: false,
      }))
    : [];
  const payment = orderText(row.payment, "cod");
  const status = orderText(row.status, "unpaid");
  const deliveryStatus = orderText(row.deliveryStatus, "");
  return {
    id,
    userId: orderText(row.userId, "guest"),
    date: orderText(row.date, ""),
    name: orderText(row.name, "নাম নেই"),
    phone: orderText(row.phone, ""),
    address: orderText(row.address, ""),
    district: orderText(row.district, ""),
    items,
    subtotal: Number(row.subtotal) || 0,
    delivery: Number(row.delivery) || 0,
    total: Number(row.total) || 0,
    payment: (payment === "sslcommerz" || payment === "sonali" ? payment : "cod") as Order["payment"],
    status: (
      ["unpaid", "placed", "verifying", "pending_payment", "paid", "failed"].includes(status)
        ? status
        : "unpaid"
    ) as Order["status"],
    deliveryStatus: deliveryStatus === "complete" ? "complete" : deliveryStatus === "pending" ? "pending" : undefined,
    paidAt: typeof row.paidAt === "string" ? row.paidAt : undefined,
    trxId: typeof row.trxId === "string" ? row.trxId : undefined,
    senderBank: typeof row.senderBank === "string" ? row.senderBank : undefined,
  };
}

function readableValue(value: unknown) {
  if (value === undefined || value === null || value === "") return "—";
  if (typeof value === "boolean") return value ? "হ্যাঁ" : "না";
  if (Array.isArray(value)) {
    if (value.length === 0) return "—";
    return (
      <ul className="list-inside list-disc space-y-0.5">
        {value.map((item, index) => (
          <li key={index}>{isRecord(item) ? readableValue(item) : String(item)}</li>
        ))}
      </ul>
    );
  }
  if (isRecord(value)) {
    return (
      <dl className="space-y-1">
        {Object.entries(value).map(([key, item]) => (
          <div key={key} className="flex flex-wrap gap-x-2">
            <dt className="font-medium text-slate-500">{detailLabel(key)}:</dt>
            <dd>{readableValue(item)}</dd>
          </div>
        ))}
      </dl>
    );
  }
  return String(value);
}

function detailLabel(key: string): string {
  const labels: Record<string, string> = {
    tier: "ধরণ",
    name: "নাম",
    dist: "জেলা",
    type: "ধরণ",
    addr: "ঠিকানা",
    cabin: "কেবিন",
    icu: "ICU বেড",
    nicu: "NICU বেড",
    ccu: "CCU বেড",
    ward: "ওয়ার্ড বেড",
    phone: "ফোন",
    departments: "বিভাগ",
    services: "সেবা ও খরচ",
    location: "অবস্থান",
    city: "শহর",
    upazila: "উপজেলা",
    thana: "থানা",
    area: "এলাকা",
    road: "সড়ক",
    building: "ভবন",
    landmark: "পরিচিত স্থান",
    postalCode: "পোস্টকোড",
    mapUrl: "ম্যাপ",
    category: "ধরন",
    unit: "একক",
    price: "খরচ",
    id: "ID",
    hospId: "হাসপাতালের ID",
    deg: "ডিগ্রি",
    dept: "বিভাগ",
    hosp: "হাসপাতাল",
    time: "সময়",
    fee: "ফি",
    status: "অবস্থা",
    bmdcReg: "BMDC রেজিস্ট্রেশন",
    serialPhones: "সিরিয়াল নম্বর",
    generic: "জেনেরিক নাম",
    company: "কোম্পানি",
    mrp: "গায়ে লেখা দাম",
    date: "তারিখ",
    address: "ঠিকানা",
    district: "জেলা",
    payment: "পেমেন্ট",
    subtotal: "সাবটোটাল",
    delivery: "ডেলিভারি চার্জ",
    total: "সর্বমোট",
    items: "পণ্য",
    quantity: "পরিমাণ",
  };
  return labels[key] ?? key;
}

function HospitalDetails({ row }: { row: RecordRow }) {
  const services = Array.isArray(row.services) ? row.services.filter(isRecord) : [];
  const departments = Array.isArray(row.departments)
    ? row.departments.filter((department): department is string => typeof department === "string")
    : [];
  const location = isRecord(row.location) ? row.location : {};
  const tierLabels: Record<string, string> = {
    gov: "সরকারি",
    mid: "বেসরকারি",
    prem: "প্রিমিয়াম",
  };

  return (
    <div className="min-w-0 space-y-3 text-xs text-slate-700 sm:min-w-[320px]">
      <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
        <p><span className="text-slate-500">ধরণ: </span>{tierLabels[String(row.tier)] ?? readableValue(row.tier)}</p>
        <p><span className="text-slate-500">জেলা: </span>{readableValue(row.dist)}</p>
        <p><span className="text-slate-500">ফোন: </span>{readableValue(row.phone)}</p>
        <p><span className="text-slate-500">ঠিকানা: </span>{readableValue(row.addr)}</p>
        {Object.entries(location).map(([key, value]) => (
          <p key={key}><span className="text-slate-500">{detailLabel(key)}: </span>{readableValue(value)}</p>
        ))}
      </div>
      <p className="text-slate-600">
        বেড: কেবিন {readableValue(row.cabin)} · ICU {readableValue(row.icu)} · NICU {readableValue(row.nicu)} · CCU {readableValue(row.ccu)} · ওয়ার্ড {readableValue(row.ward)}
      </p>
      {departments.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-slate-500">বিভাগ:</span>
          {departments.map((department) => (
            <span key={department} className="rounded-full bg-slate-100 px-2 py-0.5">{department}</span>
          ))}
        </div>
      )}
      <div>
        <p className="mb-1 font-semibold text-slate-600">সেবা ও খরচ ({services.length}টি)</p>
        {services.length === 0 ? (
          <span className="text-slate-400">সেবার তথ্য দেওয়া হয়নি</span>
        ) : (
          <ul className="space-y-1">
            {services.map((service, index) => (
              <li key={String(service.id ?? index)} className="rounded-lg bg-slate-50 px-2 py-1.5">
                <span className="font-semibold">{readableValue(service.name)}</span>
                <span className="text-slate-500"> · {readableValue(service.category)} · {readableValue(service.unit)} · {orderMoney(effectiveServicePrice(service))}{typeof service.discountPercent === "number" && service.discountPercent > 0 && (
                  <> <s className="text-slate-400">{orderMoney(service.price)}</s> <span className="font-semibold text-emerald-700">({service.discountPercent}% ছাড়)</span></>
                )}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function RecordDetails({ row }: { row: RecordRow }) {
  const entries = Object.entries(row).filter(
    ([key]) => key !== "id" && key !== "name" && key !== "rx"
  );
  return (
    <dl className="grid min-w-0 gap-x-4 gap-y-2 sm:min-w-[260px] sm:grid-cols-2">
      {entries.map(([key, value]) => (
        <div key={key} className="min-w-0">
          <dt className="font-semibold text-slate-500">{detailLabel(key)}</dt>
          <dd className="mt-0.5 break-words text-slate-700">{readableValue(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

function orderDate(value: unknown): string {
  if (typeof value !== "string" && typeof value !== "number") return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("bn-BD", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
}

function localDateKey(date: Date): string {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const day = String(date.getDate()).padStart(2, "0");
      return `${year}-${month}-${day}`;
}

function localMonthKey(date: Date): string {
      return localDateKey(date).slice(0, 7);
}

function orderAmount(row: RecordRow, field: "total" | "subtotal" | "delivery"): number {
      const amount = Number(row[field]);
      return Number.isFinite(amount) ? amount : 0;
}

const orderStatusLabels: Record<string, string> = {
  unpaid: "পেমেন্ট বাকি",
  placed: "অর্ডার করা হয়েছে",
  verifying: "যাচাই হচ্ছে",
  pending_payment: "পেমেন্ট অপেক্ষমাণ",
  paid: "পরিশোধিত",
  failed: "ব্যর্থ",
};

const paymentLabels: Record<string, string> = {
  cod: "ক্যাশ অন ডেলিভারি",
  sslcommerz: "SSLCommerz",
  sonali: "Sonali Payment Gateway",
};

function LoginPage({ onLogin }: { onLogin: (email: string, password: string) => Promise<void> }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await onLogin(email.trim(), password);
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-brand-900 via-brand-800 to-slate-900 flex items-center justify-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-5 shadow-2xl sm:p-8">
        <div className="text-center mb-6">
          <img
            src="/logo-mark.svg"
            alt="MediCostBD"
            width="56"
            height="56"
            className="mx-auto mb-3 h-14 w-14"
          />
          <h1 className="text-2xl font-bold text-slate-800">Admin Panel</h1>
          <p className="mt-1 text-sm text-slate-500">MediCostBD ডাটা ম্যানেজমেন্ট</p>
        </div>
        <label className="block text-sm font-semibold text-slate-700">
          Admin Email
          <input
            required
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-2.5 font-normal outline-none focus:ring-2 focus:ring-brand-500"
          />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Password
          <input
            required
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-2.5 font-normal outline-none focus:ring-2 focus:ring-brand-500"
          />
        </label>
        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="btn-primary w-full py-3"
        >
          {loading ? <RefreshCw size={16} className="animate-spin" /> : <LogIn size={16} />}
          {loading ? "যাচাই করা হচ্ছে…" : "প্রবেশ করুন"}
        </button>
      </form>
    </main>
  );
}

function AdminPage() {
  const [loggedIn, setLoggedIn] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [section, setSection] = useState<Section>("dashboard");
  const [orderTab, setOrderTab] = useState<OrderTab>("all");
  const [orderPeriod, setOrderPeriod] = useState<OrderPeriod>("all");
  const [orderDay, setOrderDay] = useState(() => localDateKey(new Date()));
  const [orderMonth, setOrderMonth] = useState(() => localMonthKey(new Date()));
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [rows, setRows] = useState<RecordRow[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [importText, setImportText] = useState("");
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [medicineEntryType, setMedicineEntryType] = useState<"medicine" | "genericItems">("medicine");
  const [hospitalServices, setHospitalServices] = useState<HospitalServiceDraft[]>([]);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ section: Section; id: string } | null>(null);
  const [payFilter, setPayFilter] = useState<"all" | "online" | "cod">("all");
  const [payQuery, setPayQuery] = useState("");
  const [receiptRow, setReceiptRow] = useState<RecordRow | null>(null);
  const receiptOrder = receiptRow ? orderRowToOrder(receiptRow) : null;

  const loadStats = useCallback(async () => {
    setStats(await fetchAdminStats());
  }, []);

  const loadRows = useCallback(async () => {
    const config = dataConfig[section];
    if (!config) return;
    setBusy(true);
    setError("");
    try {
      setRows(await config.fetch());
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setBusy(false);
    }
  }, [section]);

  useEffect(() => {
    if (!getAdminToken()) {
      setCheckingSession(false);
      return;
    }
    void fetchAdminStats()
      .then(() => setLoggedIn(true))
      .catch(() => {
        setAdminToken("");
      })
      .finally(() => setCheckingSession(false));
  }, []);

  useEffect(() => {
    if (loggedIn && section === "dashboard") {
      void loadStats().catch((reason: unknown) => setError(messageOf(reason)));
    } else if (loggedIn) {
      void loadRows();
    }
  }, [loggedIn, section, loadRows, loadStats]);

  useEffect(() => {
    if (!receiptRow) return;
    document.body.classList.add("printing-receipt");
    return () => {
      document.body.classList.remove("printing-receipt");
    };
  }, [receiptRow]);

  async function login(email: string, password: string) {
    await adminLogin(email, password);
    try {
      await loadStats();
      setLoggedIn(true);
      setError("");
    } catch (reason) {
      setAdminToken("");
      throw reason;
    }
  }

  async function logout() {
    try {
      await logoutAdmin();
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setLoggedIn(false);
      setStats(null);
      setRows([]);
    }
  }

  function startEdit(row: RecordRow) {
    const config = dataConfig[section];
    if (!config?.update) return;
    const id = row.id ?? row[config.nameField];
    if (typeof id !== "string" && typeof id !== "number") {
      setError("এই রেকর্ডের বৈধ ID পাওয়া যায়নি।");
      return;
    }
    const genericRow =
      section === "medicines" && row.category === GENERIC_MEDICAL_ITEM_CATEGORY;
    if (section === "medicines") {
      setMedicineEntryType(genericRow ? "genericItems" : "medicine");
    }
    const formTypeLocal =
      section === "medicines" ? (genericRow ? "genericItems" : "medicines") : section;
    const fields = importFields[formTypeLocal as keyof typeof importFields] ?? [];
    const location = isRecord(row.location) ? row.location : {};
    const values: Record<string, string> = {};
    for (const field of fields) {
      const key = field.key;
      if (section === "hospitals" && key.startsWith("location.")) {
        const value = location[key.slice("location.".length)];
        values[key] = value === undefined ? "" : String(value);
      } else if (key === "departments") {
        values[key] = Array.isArray(row.departments)
          ? (row.departments as unknown[]).map(String).join(", ")
          : "";
      } else if (key === "serialPhones") {
        values[key] = JSON.stringify(row.serialPhones ?? []);
      } else {
        const value = row[key];
        values[key] = value === undefined || value === null ? "" : String(value);
      }
    }
    setFormValues(values);
    if (section === "hospitals") {
      const services = Array.isArray(row.services)
        ? row.services.filter(isRecord)
        : [];
      setHospitalServices(
        services.map((service) => ({
          name: String(service.name ?? ""),
          category: String(service.category ?? ""),
          unit: String(service.unit ?? ""),
          price: String(service.price ?? ""),
          discount:
            service.discountPercent === undefined || service.discountPercent === null
              ? ""
              : String(service.discountPercent),
        }))
      );
    }
    setEditing({ section, id: String(id) });
    setError("");
    setNotice("রেকর্ডটি এডিট মোডে লোড হয়েছে। উপরে ফর্মে পরিবর্তন করে সংরক্ষণ করুন।");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditing(null);
    setFormValues({});
    setHospitalServices([]);
  }

  async function removeRow(row: RecordRow, index: number) {
    const config = dataConfig[section];
    const id = row.id ?? row[config?.nameField ?? "id"];
    if (!config?.remove || (typeof id !== "string" && typeof id !== "number")) {
      setError("এই রেকর্ডের বৈধ ID পাওয়া যায়নি।");
      return;
    }
    if (!window.confirm("এই রেকর্ডটি মুছে ফেলতে চান?")) return;
    try {
      await config.remove(id);
      setRows((current) => current.filter((_, rowIndex) => rowIndex !== index));
      setNotice("রেকর্ড মুছে ফেলা হয়েছে।");
    } catch (reason) {
      setError(messageOf(reason));
    }
  }

  async function importData() {
    const config = dataConfig[section];
    if (!config?.import || !config.importType) return;
    const importType =
      section === "medicines" && medicineEntryType === "genericItems"
        ? "genericItems"
        : config.importType;
    let items: Record<string, unknown>[];
    try {
      items = parseCsvImport(importText, importType);
      if (importType === "genericItems") {
        items = items.map((item) => asGenericMedicalItem(item));
      }
    } catch (reason) {
      setError(messageOf(reason));
      return;
    }
    setBusy(true);
    setError("");
    try {
      await config.import(items);
      setImportText("");
      setNotice(`${items.length}টি রেকর্ড import হয়েছে।`);
      await loadRows();
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setBusy(false);
    }
  }

  async function importFormData(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const config = dataConfig[section];
    if (editing) {
      if (!config?.update) return;
    } else if (!config?.import || !config.importType) {
      return;
    }
    if (!config.importType) return;

    const formType =
      section === "medicines" && medicineEntryType === "genericItems"
        ? "genericItems"
        : config.importType;
    let item: Record<string, unknown>;
    try {
      item = parseFormImport(formValues, formType);
      if (formType === "genericItems") {
        item = asGenericMedicalItem(item);
      }
    } catch (reason) {
      setError(messageOf(reason));
      return;
    }

    setBusy(true);
    setError("");
    try {
      if (config.importType === "hospitals") {
        const services = hospitalServices.flatMap((service, index) => {
          const name = service.name.trim();
          const category = service.category.trim();
          const unit = service.unit.trim();
          const priceText = service.price.trim();
          const discountText = service.discount.trim();
          if (!name && !category && !unit && !priceText && !discountText) return [];
          if (!name || !category || !unit || !priceText) {
            throw new Error(`${index + 1} নম্বর সেবার নাম, ধরন, একক ও খরচ পূরণ করুন।`);
          }
          const price = Number(priceText);
          if (!Number.isFinite(price) || price < 0) {
            throw new Error(`${index + 1} নম্বর সেবার খরচ সঠিকভাবে লিখুন।`);
          }
          let discountPercent: number | undefined;
          if (discountText !== "") {
            discountPercent = Number(discountText);
            if (
              !Number.isFinite(discountPercent) ||
              discountPercent < 0 ||
              discountPercent > 100
            ) {
              throw new Error(`${index + 1} নম্বর সেবার ডিসকাউন্ট ০ থেকে ১০০ এর মধ্যে লিখুন।`);
            }
            if (discountPercent === 0) discountPercent = undefined;
          }
          return [
            {
              id: `service-${index + 1}`,
              name,
              category,
              unit,
              price,
              ...(discountPercent !== undefined ? { discountPercent } : {}),
            },
          ];
        });
        item.services = services;
      }

      if (editing) {
        if (section === "deliveryZones") {
          await updateDeliveryZone(editing.id, { fee: item.fee });
        } else if (config.update) {
          await config.update(editing.id, item);
        }
        setNotice("রেকর্ডটি আপডেট হয়েছে।");
        setEditing(null);
        setFormValues({});
        setHospitalServices([]);
        await loadRows();
        return;
      }

      if (config.importType === "hospitals") {
        const created = await createHospital(item);
        setNotice(`হাসপাতালটি ID ${String(created.id)} দিয়ে সংরক্ষণ হয়েছে।`);
        setHospitalServices([]);
      } else if (config.importType === "doctors") {
        const created = await createDoctor(item);
        setNotice(`ডাক্তারটি ID ${String(created.id)} দিয়ে সংরক্ষণ হয়েছে।`);
      } else if (config.importType === "medicines") {
        const created = await createMedicine(item);
        setNotice(
          `${medicineEntryType === "genericItems" ? "জেনেরিক আইটেমটি" : "ওষুধটি"} ID ${String(created.id)} দিয়ে সংরক্ষণ হয়েছে।`
        );
      } else {
        if (!config.import) return;
        await config.import([item]);
        setNotice("রেকর্ডটি সফলভাবে import হয়েছে।");
      }
      setFormValues({});
      await loadRows();
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setBusy(false);
    }
  }

  const currentImportType = dataConfig[section]?.importType;
  const formType =
    currentImportType === "medicines" && medicineEntryType === "genericItems"
      ? "genericItems"
      : currentImportType;
  const periodOrders = rows.filter((row) => {
    if (orderPeriod === "all") return true;
    const date = new Date(String(row.date ?? ""));
    if (Number.isNaN(date.getTime())) return false;
    if (orderPeriod === "day") return localDateKey(date) === orderDay;
    if (orderPeriod === "month") return localMonthKey(date) === orderMonth;
    const start = new Date();
    start.setMonth(start.getMonth() - 3);
    return date >= start && date <= new Date();
  });
  const deliveredOrders = periodOrders.filter((row) => row.deliveryStatus === "complete");
  const filteredOrderTotals = {
    orders: periodOrders.length,
    total: periodOrders.reduce((sum, row) => sum + orderAmount(row, "total"), 0),
    subtotal: periodOrders.reduce((sum, row) => sum + orderAmount(row, "subtotal"), 0),
    delivery: periodOrders.reduce((sum, row) => sum + orderAmount(row, "delivery"), 0),
    delivered: deliveredOrders.length,
    deliveredAmount: deliveredOrders.reduce((sum, row) => sum + orderAmount(row, "total"), 0),
    paidAmount: periodOrders
      .filter((row) => row.status === "paid")
      .reduce((sum, row) => sum + orderAmount(row, "total"), 0),
  };
  const pendingOrderCount = periodOrders.length - filteredOrderTotals.delivered;
  const completedOrderCount = filteredOrderTotals.delivered;
  const visibleOrders =
    orderTab === "pending"
      ? periodOrders.filter((row) => row.deliveryStatus !== "complete")
      : orderTab === "complete"
        ? deliveredOrders
        : periodOrders;

  // ── Payments section: customer payment information & receipts ────────────
  const payQueryNorm = payQuery.trim().toLowerCase();
  const paymentRows = rows
    .filter((row) =>
      payFilter === "all"
        ? true
        : payFilter === "cod"
          ? orderText(row.payment) === "cod"
          : orderText(row.payment) !== "cod"
    )
    .filter((row) => {
      if (!payQueryNorm) return true;
      return [row.name, row.phone, row.id, row.trxId, row.senderBank, row.district]
        .map((v) => orderText(v, "").toLowerCase())
        .some((v) => v.includes(payQueryNorm));
    })
    .slice()
    .sort(
      (a, b) =>
        new Date(orderText(b.date, "0")).getTime() -
        new Date(orderText(a.date, "0")).getTime()
    );
  interface PaymentSummary {
    collected: number;
    onlinePaid: number;
    codPaid: number;
    codPending: number;
    unpaid: number;
    paidCount: number;
    unpaidCount: number;
  }
  const paymentSummary = rows.reduce<PaymentSummary>(
    (acc, row) => {
      const total = orderAmount(row, "total");
      const method = orderText(row.payment);
      const status = orderText(row.status);
      if (status === "paid") {
        acc.paidCount += 1;
        acc.collected += total;
        if (method === "cod") acc.codPaid += total;
        else acc.onlinePaid += total;
      } else if (method !== "cod") {
        acc.unpaidCount += 1;
        acc.unpaid += total;
      } else if (row.deliveryStatus === "complete") {
        acc.collected += total;
        acc.codPaid += total;
      } else {
        acc.codPending += total;
      }
      return acc;
    },
    {
      collected: 0,
      onlinePaid: 0,
      codPaid: 0,
      codPending: 0,
      unpaid: 0,
      paidCount: 0,
      unpaidCount: 0,
    }
  );
  async function markOrderDeliveryComplete(row: RecordRow) {
    if (typeof row.id !== "string" && typeof row.id !== "number") {
      setError("এই অর্ডারের বৈধ ID পাওয়া যায়নি।");
      return;
    }
    const id = String(row.id);
    setUpdatingOrderId(id);
    setError("");
    setNotice("");
    try {
      await completeOrderDelivery(id);
      setRows((current) =>
        current.map((item) =>
          String(item.id) === id ? { ...item, deliveryStatus: "complete" } : item
        )
      );
      setNotice("ডেলিভারি সম্পন্ন হিসেবে চিহ্নিত করা হয়েছে।");
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setUpdatingOrderId(null);
    }
  }

  if (checkingSession) {
    return <div className="min-h-screen grid place-items-center"><RefreshCw className="animate-spin text-brand-600" /></div>;
  }
  if (!loggedIn) return <LoginPage onLogin={login} />;

  return (
    <div className="min-h-screen bg-slate-100 md:flex">
      <aside className="sticky top-0 z-30 border-b border-slate-200 bg-white px-3 py-2 sm:px-4 md:static md:z-auto md:w-60 md:min-h-screen md:shrink-0 md:border-b-0 md:border-r md:p-4">
        <div className="flex items-center justify-between gap-3 px-1 py-1 md:px-2 md:py-3">
          <div className="flex min-w-0 items-center gap-2 md:gap-3">
            <img src="/logo-mark.svg" alt="MediCostBD" width="40" height="40" className="h-8 w-8 shrink-0 md:h-10 md:w-10" />
            <div className="min-w-0"><strong className="block truncate text-sm text-slate-800 md:text-base">MediCostBD</strong><span className="text-[11px] text-slate-500 md:text-xs">Admin Panel</span></div>
          </div>
          <button onClick={() => void logout()} className="flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 md:hidden">
            <LogOut size={15} /> Logout
          </button>
        </div>
        <nav aria-label="অ্যাডমিন নেভিগেশন" className="-mx-3 flex gap-2 overflow-x-auto overscroll-x-contain px-3 pb-1 pt-1 sm:-mx-4 sm:px-4 md:mx-0 md:mt-4 md:flex-col md:overflow-visible md:px-0 md:pb-0">
          {sections.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => { setSection(key); setError(""); setNotice(""); setEditing(null); setFormValues({}); setHospitalServices([]); }}
              aria-current={section === key ? "page" : undefined}
              className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2.5 text-left text-xs font-semibold sm:text-sm md:w-full ${section === key ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-100"}`}
            >
              <Icon size={17} className="shrink-0" />{label}
            </button>
          ))}
        </nav>
        <button onClick={() => void logout()} className="mt-4 hidden items-center gap-2 rounded-xl px-3 py-2 text-sm text-red-600 hover:bg-red-50 md:flex">
          <LogOut size={16} /> Logout
        </button>
      </aside>
      <main className="min-w-0 flex-1 p-3 sm:p-4 md:p-8">
        <div className="mx-auto max-w-6xl">
          <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-xl font-bold text-slate-800 sm:text-2xl">{sections.find((item) => item.key === section)?.label}</h1>
            {section !== "dashboard" && (
              <button onClick={() => void loadRows()} disabled={busy} className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold disabled:opacity-50">
                <RefreshCw size={15} className={busy ? "animate-spin" : ""} /> Refresh
              </button>
            )}
          </header>
          {error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          {notice && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}
          {section === "dashboard" && stats && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                ["হাসপাতাল", stats.hospitals],
                ["ডাক্তার", stats.doctors],
                ["ওষুধ ও জেনেরিক আইটেম", stats.medicines],
                ["অর্ডার", stats.orders],
                ["Database", stats.db.driver],
              ].map(([label, value]) => (
                <section key={String(label)} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <p className="text-sm text-slate-500">{label}</p>
                  <p className="mt-2 text-2xl font-bold text-slate-800">{value}</p>
                </section>
              ))}
            </div>
          )}
          {section !== "dashboard" && (
            <div className="space-y-4">
              {dataConfig[section]?.import && (
                <section className="rounded-2xl border border-slate-200 bg-white p-4 md:p-6">
                  <h2 className="text-lg font-bold text-slate-800">{editing ? "তথ্য সম্পাদনা করুন" : "নতুন তথ্য যোগ করুন"}</h2>
                  {editing && (
                    <p role="status" className="mb-3 mt-1 rounded-xl bg-brand-50 px-3 py-2 text-xs font-semibold text-brand-800">
                      এডিট মোড: ID {editing.id} — পরিবর্তনের পর “পরিবর্তন সংরক্ষণ করুন” চাপুন।
                    </p>
                  )}
                  <p className="mb-5 mt-1 text-sm text-slate-500">
                    {currentImportType === "hospitals"
                      ? "হাসপাতালের ID ডাটাবেস থেকে তৈরি হবে। একাধিক বিভাগ ও সেবা/খরচ যোগ করতে পারেন।"
                      : currentImportType === "doctors"
                      ? "ডাক্তারের ID ডাটাবেস থেকে তৈরি হবে। বাকি তথ্য পূরণ করে সংরক্ষণ করুন।"
                      : currentImportType === "medicines"
                      ? medicineEntryType === "genericItems"
                        ? "জেনেরিক আইটেমের ID ডাটাবেস থেকে তৈরি হবে। দাম ও পণ্যের তথ্য দিয়ে সংরক্ষণ করুন।"
                        : "ওষুধের ID ডাটাবেস থেকে তৈরি হবে। বাকি তথ্য পূরণ করে সংরক্ষণ করুন।"
                      : "প্রতিটি ঘরে উদাহরণ দেওয়া আছে। “ঐচ্ছিক” ঘর ফাঁকা রাখতে পারেন। তথ্য লিখে সংরক্ষণ বাটনে চাপ দিন।"}
                  </p>
                  <form onSubmit={importFormData}>
                    {currentImportType === "medicines" && (
                      <label className="mb-4 block max-w-sm text-sm font-semibold text-slate-700">
                        কী যোগ করবেন
                        <select
                          value={medicineEntryType}
                          onChange={(event) => {
                            setMedicineEntryType(
                              event.target.value === "genericItems"
                                ? "genericItems"
                                : "medicine"
                            );
                            setFormValues({});
                            setImportText("");
                          }}
                          className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-normal"
                        >
                          <option value="medicine">ওষুধ</option>
                          <option value="genericItems">মেডিক্যাল জেনেরিক আইটেম</option>
                        </select>
                      </label>
                    )}
                    <div className="grid gap-4 sm:grid-cols-2">
                      {formType && importFields[formType].map((field) => (
                        <label key={field.key} className={`block text-sm font-semibold text-slate-700 ${field.type === "textarea" || field.type === "json" ? "sm:col-span-2" : ""}`}>
                          <span>{field.label}</span>
                          {field.type === "select" || field.type === "boolean" ? (
                            <select
                              required={field.required}
                              value={formValues[field.key] ?? ""}
                              onChange={(event) => setFormValues((current) => ({ ...current, [field.key]: event.target.value }))}
                              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-normal"
                            >
                              <option value="">{field.placeholder}</option>
                              {field.options?.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                            </select>
                          ) : field.type === "textarea" || field.type === "json" ? (
                            <textarea
                              required={field.required}
                              value={formValues[field.key] ?? ""}
                              onChange={(event) => setFormValues((current) => ({ ...current, [field.key]: event.target.value }))}
                              placeholder={field.placeholder}
                              rows={field.type === "json" ? 3 : 2}
                              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal"
                            />
                                      ) : (
                            <input
                              required={field.required}
                              type={field.type === "number" ? "number" : "text"}
                              step={field.type === "number" ? "any" : undefined}
                              value={formValues[field.key] ?? ""}
                              onChange={(event) => setFormValues((current) => ({ ...current, [field.key]: event.target.value }))}
                              placeholder={field.placeholder}
                              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal"
                            />
                          )}
                          {field.helpText && <span className="mt-1 block text-xs font-normal text-slate-500">{field.helpText}</span>}
                        </label>
                      ))}
                    </div>
                    {currentImportType === "hospitals" && (
                      <section className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="font-bold text-slate-800">হাসপাতালের সেবা ও খরচ</h3>
                            <p className="text-xs font-normal text-slate-500">প্রতি সেবার নাম, ধরন, একক ও মূল্য লিখুন; ডিসকাউন্ট (%) ঐচ্ছিক। যত খুশি সেবা যোগ করুন।</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setHospitalServices((current) => [...current, { name: "", category: "", unit: "", price: "", discount: "" }])}
                            className="flex items-center gap-1.5 rounded-lg border border-brand-200 bg-white px-3 py-2 text-xs font-semibold text-brand-700"
                          >
                            <Plus size={15} /> সেবা যোগ করুন
                          </button>
                        </div>
                        <datalist id="hospital-service-categories">
                          {["Bed & Cabin", "Critical Care (ICU/NICU/CCU)", "Lab Test", "Imaging", "Cardiac Test", "Surgery Package", "Emergency & Others"].map((category) => (
                            <option key={category} value={category} />
                          ))}
                        </datalist>
                        <div className="space-y-3">
                          {hospitalServices.map((service, index) => (
                            <div key={index} className="grid gap-3 rounded-lg border border-slate-200 bg-white p-3 sm:grid-cols-2 lg:grid-cols-[1.2fr_1.1fr_0.9fr_0.72fr_0.72fr_auto]">
                              <label className="text-xs font-semibold text-slate-600">
                                সেবার নাম
                                <input
                                  value={service.name}
                                  onChange={(event) => setHospitalServices((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, name: event.target.value } : item))}
                                  placeholder="যেমন: CBC পরীক্ষা"
                                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal"
                                />
                              </label>
                              <label className="text-xs font-semibold text-slate-600">
                                সেবার ধরন
                                <input
                                  list="hospital-service-categories"
                                  value={service.category}
                                  onChange={(event) => setHospitalServices((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, category: event.target.value } : item))}
                                  placeholder="যেমন: Lab Test"
                                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal"
                                />
                              </label>
                              <label className="text-xs font-semibold text-slate-600">
                                একক
                                <input
                                  value={service.unit}
                                  onChange={(event) => setHospitalServices((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, unit: event.target.value } : item))}
                                  placeholder="প্রতি পরীক্ষা / প্রতিদিন"
                                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal"
                                />
                              </label>
                              <label className="text-xs font-semibold text-slate-600">
                                খরচ (৳)
                                <input
                                  type="number"
                                  min="0"
                                  step="any"
                                  value={service.price}
                                  onChange={(event) => setHospitalServices((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, price: event.target.value } : item))}
                                  placeholder="যেমন: 500"
                                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal"
                                />
                              </label>
                              <label className="text-xs font-semibold text-slate-600">
                                ডিসকাউন্ট (%)
                                <input
                                  type="number"
                                  min="0"
                                  max="100"
                                  step="any"
                                  value={service.discount}
                                  onChange={(event) => setHospitalServices((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, discount: event.target.value } : item))}
                                  placeholder="যেমন: 10"
                                  aria-label="ডিসকাউন্ট (%) — ফাঁকা রাখলে ডিসকাউন্ট নেই"
                                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal"
                                />
                              </label>
                              <button
                                type="button"
                                aria-label={`${index + 1} নম্বর সেবা বাদ দিন`}
                                onClick={() => setHospitalServices((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                                className="self-end rounded-lg p-2 text-red-600 hover:bg-red-50"
                              >
                                <X size={17} />
                              </button>
                            </div>
                          ))}
                          {hospitalServices.length === 0 && <p className="text-sm text-slate-500">এখনো কোনো সেবা যোগ করা হয়নি।</p>}
                        </div>
                      </section>
                    )}
                    <div className="mt-5 flex flex-wrap items-center gap-2">
                      <button type="submit" disabled={busy} className="btn-primary">
                        {busy ? <RefreshCw size={15} className="animate-spin" /> : <Upload size={15} />}
                        {busy ? "সংরক্ষণ হচ্ছে…" : editing ? "পরিবর্তন সংরক্ষণ করুন" : "তথ্য সংরক্ষণ করুন"}
                      </button>
                      {editing && (
                        <button type="button" onClick={cancelEdit} className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700">
                          সম্পাদনা বাতিল
                        </button>
                      )}
                    </div>
                  </form>
                  <details className="mt-5 rounded-xl border border-slate-200 p-4">
                    <summary className="cursor-pointer text-sm font-semibold text-slate-600">অতিরিক্ত: CSV import</summary>
                    <p className="mb-2 mt-3 text-xs text-slate-500">প্রথম লাইনে field-এর header, পরের লাইনে রেকর্ড লিখুন।</p>
                    <textarea value={importText} onChange={(event) => setImportText(event.target.value)} rows={4} placeholder={formType === "deliveryZones" ? "district,fee\nঢাকা,60\nচট্টগ্রাম,120" : formType === "genericItems" ? "name,company,unit,mrp,price\nসার্জিক্যাল মাস্ক,XYZ Healthcare,১টি,100,85" : formType === "doctors" ? "hospId,name,deg,dept,hosp,dist,time,fee,status,bmdcReg,serialPhones\n1,ডা. উদাহরণ,MBBS,Medicine,সিটি হাসপাতাল,ঢাকা,সন্ধ্যা ৬টা-৯টা,500,Active,A-12345,\"[\"01700000000\"]\"" : "tier,name,dist,addr,cabin,phone,location.thana,location.area\ngov,সিটি হাসপাতাল,ঢাকা,মিরপুর-১০,20,02-1234567,মিরপুর,মিরপুর-১০"} className="w-full rounded-xl border border-slate-300 p-3 font-mono text-xs" />
                    <button type="button" onClick={() => void importData()} disabled={busy || !importText.trim()} className="mt-3 flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50">
                      <FileText size={15} /> CSV Import
                    </button>
                  </details>
                </section>
              )}
              {section === "orders" && (
                <>
                  <section
                    aria-label="অর্ডার হিসাব ও সময়সীমা"
                    className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h2 className="font-bold text-slate-900">অর্ডারের হিসাব</h2>
                        <p className="mt-1 text-xs text-slate-500">
                          নির্বাচিত সময়সীমার অর্ডার, ডেলিভারি ও পেমেন্টের সারাংশ
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {([
                          ["all", "সব সময়"],
                          ["day", "দিন"],
                          ["month", "মাস"],
                          ["last3months", "গত ৩ মাস"],
                        ] as const).map(([period, label]) => (
                          <button
                            key={period}
                            type="button"
                            onClick={() => setOrderPeriod(period)}
                            aria-pressed={orderPeriod === period}
                            className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                              orderPeriod === period
                                ? "bg-brand-600 text-white"
                                : "border border-slate-200 text-slate-600 hover:bg-slate-50"
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {orderPeriod === "day" && (
                      <label className="block max-w-xs text-xs font-semibold text-slate-600">
                        দিন নির্বাচন
                        <input
                          type="date"
                          value={orderDay}
                          onChange={(event) => setOrderDay(event.target.value)}
                          className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
                        />
                      </label>
                    )}
                    {orderPeriod === "month" && (
                      <label className="block max-w-xs text-xs font-semibold text-slate-600">
                        মাস নির্বাচন
                        <input
                          type="month"
                          value={orderMonth}
                          onChange={(event) => setOrderMonth(event.target.value)}
                          className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
                        />
                      </label>
                    )}

                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {[
                        {
                          label: "অর্ডার সংখ্যা",
                          value: filteredOrderTotals.orders.toLocaleString("bn-BD"),
                          detail: `অর্ডার মূল্য ${orderMoney(filteredOrderTotals.total)}`,
                        },
                        {
                          label: "পণ্যের মোট মূল্য",
                          value: orderMoney(filteredOrderTotals.subtotal),
                          detail: "সব অর্ডারের পণ্যের মূল্য",
                        },
                        {
                          label: "ডেলিভারি চার্জ",
                          value: orderMoney(filteredOrderTotals.delivery),
                          detail: "সব অর্ডারের চার্জ",
                        },
                        {
                          label: "ডেলিভারি সম্পন্ন",
                          value: `${filteredOrderTotals.delivered.toLocaleString("bn-BD")} টি`,
                          detail: `সম্পন্ন অর্ডারের মূল্য ${orderMoney(filteredOrderTotals.deliveredAmount)}`,
                        },
                        {
                          label: "ডেলিভারি বাকি",
                          value: `${pendingOrderCount.toLocaleString("bn-BD")} টি`,
                          detail: orderMoney(
                            periodOrders
                              .filter((row) => row.deliveryStatus !== "complete")
                              .reduce((sum, row) => sum + orderAmount(row, "total"), 0)
                          ),
                        },
                        {
                          label: "পেমেন্ট সম্পন্ন",
                          value: orderMoney(filteredOrderTotals.paidAmount),
                          detail: "যাচাইকৃত পেমেন্টের অর্ডার",
                        },
                      ].map((metric) => (
                        <article
                          key={metric.label}
                          className="min-w-0 rounded-xl border border-slate-100 bg-slate-50 p-3 sm:p-4"
                        >
                          <p className="text-xs font-medium text-slate-500">{metric.label}</p>
                          <p className="mt-1 break-words text-base font-bold text-slate-900 sm:text-lg">
                            {metric.value}
                          </p>
                          <p className="mt-1 text-[11px] leading-4 text-slate-500">
                            {metric.detail}
                          </p>
                        </article>
                      ))}
                    </div>
                  </section>

                  <nav aria-label="অর্ডার সেকশন" className="flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2">
                  {orderTabs.map(({ key, label }) => {
                    const count =
                      key === "pending"
                        ? pendingOrderCount
                        : key === "complete"
                          ? completedOrderCount
                          : rows.length;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setOrderTab(key)}
                        aria-current={orderTab === key ? "page" : undefined}
                        className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                          orderTab === key
                            ? "bg-brand-600 text-white"
                            : "text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        {label}
                        <span className={`rounded-full px-2 py-0.5 text-xs ${
                          orderTab === key ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                        }`}>{count}</span>
                      </button>
                    );
                  })}
                  </nav>
                </>
              )}
              {section === "orders" ? (
                busy ? (
                  <section className="grid min-h-40 place-items-center rounded-2xl border border-slate-200 bg-white">
                    <RefreshCw className="animate-spin text-brand-600" />
                  </section>
                ) : visibleOrders.length === 0 ? (
                  <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                    {rows.length === 0
                      ? "কোনো অর্ডার নেই"
                      : orderTab === "pending"
                        ? "ডেলিভারি বাকি এমন কোনো অর্ডার নেই"
                        : orderTab === "complete"
                          ? "সম্পন্ন ডেলিভারির কোনো অর্ডার নেই"
                          : "কোনো অর্ডার নেই"}
                  </section>
                ) : (
                  <div className="space-y-4">
                    {visibleOrders.map((row, index) => {
                      const items = Array.isArray(row.items)
                        ? row.items.filter(isRecord)
                        : [];
                      const status = orderText(row.status, "");
                      const statusLabel = orderStatusLabels[status] ?? (status || "স্ট্যাটাস নেই");
                      const orderId = orderText(row.id);

                      return (
                        <article
                          key={`${orderId}-${index}`}
                          className="max-w-3xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                        >
                          <header className="flex items-start justify-between gap-3 border-b border-slate-100 bg-slate-50 px-4 py-3 sm:px-5">
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-800">
                                {orderText(row.name, "নাম দেওয়া হয়নি")}
                                <span className="ml-2 align-middle text-xs font-normal text-slate-500">
                                  অর্ডার পাঠিয়েছেন
                                </span>
                              </p>
                              <p className="mt-1 text-xs text-slate-500">
                                #{orderId} · {orderDate(row.date)}
                              </p>
                            </div>
                          </header>

                          <div className="space-y-4 p-4 sm:p-5">
                            <div className="rounded-2xl rounded-tl-sm bg-brand-50 p-4 text-sm text-slate-700">
                              <p className="mb-2 font-semibold text-slate-800">অর্ডারের পণ্য</p>
                              {items.length > 0 ? (
                                <ul className="space-y-2">
                                  {items.map((item, itemIndex) => (
                                    <li
                                      key={`${orderText(item.id, String(itemIndex))}-${itemIndex}`}
                                      className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"
                                    >
                                      <span>
                                        {orderText(item.name, "ওষুধ")}
                                        <span className="ml-1 text-slate-500">
                                          × {orderText(item.qty, "১")}
                                        </span>
                                      </span>
                                      <span className="font-medium tabular-nums">
                                        {orderMoney(Number(item.price) * Number(item.qty))}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="text-slate-500">পণ্যের তথ্য পাওয়া যায়নি</p>
                              )}
                            </div>

                            <div className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                              <p><span className="text-slate-500">মোবাইল: </span>{orderText(row.phone)}</p>
                              <p><span className="text-slate-500">ঠিকানা: </span>{orderText(row.address)}{row.district ? `, ${orderText(row.district)}` : ""}</p>
                              <p><span className="text-slate-500">পেমেন্ট: </span>{paymentLabels[orderText(row.payment)] ?? orderText(row.payment)}</p>
                              <p>
                                <span className="text-slate-500">অবস্থা: </span>
                                <span className="font-medium text-brand-700">{statusLabel}</span>
                              </p>
                              {typeof row.trxId === "string" && row.trxId.length > 0 && (
                                <p><span className="text-slate-500">ট্রানজেকশন: </span>{row.trxId}</p>
                              )}
                              {typeof row.senderBank === "string" && row.senderBank.length > 0 && (
                                <p><span className="text-slate-500">প্রেরক চ্যানেল: </span>{row.senderBank}</p>
                              )}
                            </div>

                            <div className="border-t border-slate-100 pt-3 text-sm">
                              <p className="flex justify-between gap-4 text-slate-600">
                                <span>পণ্যের মূল্য</span><span>{orderMoney(row.subtotal)}</span>
                              </p>
                              <p className="mt-1 flex justify-between gap-4 text-slate-600">
                                <span>ডেলিভারি চার্জ</span><span>{orderMoney(row.delivery)}</span>
                              </p>
                              <p className="mt-2 flex justify-between gap-4 border-t border-slate-100 pt-2 font-bold text-slate-900">
                                <span>সর্বমোট</span><span className="text-brand-700">{orderMoney(row.total)}</span>
                              </p>
                            </div>
                            {row.deliveryStatus === "complete" ? (
                              <p className="flex items-center justify-end gap-2 text-sm font-semibold text-emerald-700">
                                <CheckCircle2 size={17} /> ডেলিভারি সম্পন্ন
                              </p>
                            ) : (
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => void markOrderDeliveryComplete(row)}
                                  disabled={updatingOrderId === orderId}
                                  className="btn-success"
                                >
                                  {updatingOrderId === orderId ? (
                                    <RefreshCw size={16} className="animate-spin" />
                                  ) : (
                                    <PackageCheck size={16} />
                                  )}
                                  ডেলিভারি সম্পন্ন করুন
                                </button>
                              </div>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )
              ) : section === "payments" ? (
                <section className="space-y-4" aria-label="গ্রাহকের পেমেন্ট তথ্য">
                  {/* Summary */}
                  <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-4">
                    <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">মোট সংগৃহীত</p>
                      <p className="mt-1 break-words text-lg font-extrabold tabular-nums text-brand-700">{orderMoney(paymentSummary.collected)}</p>
                      <p className="mt-0.5 text-[10px] text-slate-500">অনলাইন {orderMoney(paymentSummary.onlinePaid)} + COD {orderMoney(paymentSummary.codPaid)}</p>
                    </div>
                    <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">অনলাইন সংগৃহীত</p>
                      <p className="mt-1 break-words text-lg font-extrabold tabular-nums text-slate-800">{orderMoney(paymentSummary.onlinePaid)}</p>
                      <p className="mt-0.5 text-[10px] text-slate-500">SSLCommerz ও Sonali Gateway</p>
                    </div>
                    <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">COD সম্পন্ন</p>
                      <p className="mt-1 break-words text-lg font-extrabold tabular-nums text-slate-800">{orderMoney(paymentSummary.codPaid)}</p>
                      <p className="mt-0.5 text-[10px] text-slate-500">বাকি COD {orderMoney(paymentSummary.codPending)}</p>
                    </div>
                    <div className="min-w-0 rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">অপরিশোধিত অনলাইন</p>
                      <p className="mt-1 break-words text-lg font-extrabold tabular-nums text-amber-900">{orderMoney(paymentSummary.unpaid)}</p>
                      <p className="mt-0.5 text-[10px] text-amber-800">{paymentSummary.unpaidCount} টি অর্ডার পেমেন্ট বাকি</p>
                    </div>
                  </div>

                  {/* Filters */}
                  <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
                    <label className="relative block w-full sm:max-w-xs">
                      <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                      <span className="sr-only">নাম, ফোন, ট্রানজেকশন বা অর্ডার আইডি দিয়ে খুঁজুন</span>
                      <input
                        type="search"
                        value={payQuery}
                        onChange={(event) => setPayQuery(event.target.value)}
                        placeholder="নাম, ফোন, trxId বা অর্ডার নম্বর…"
                        className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-500/20"
                      />
                    </label>
                    <div className="flex items-center gap-2" role="group" aria-label="পেমেন্ট মাধ্যম ফিল্টার">
                      {([
                        { key: "all", label: "সব" },
                        { key: "online", label: "অনলাইন পেমেন্ট" },
                        { key: "cod", label: "ক্যাশ অন ডেলিভারি" },
                      ] as const).map((option) => (
                        <button
                          key={option.key}
                          type="button"
                          aria-pressed={payFilter === option.key}
                          onClick={() => setPayFilter(option.key)}
                          className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                            payFilter === option.key
                              ? "bg-brand-600 text-white shadow-sm"
                              : "border border-slate-200 text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* List */}
                  {busy ? (
                    <div className="grid min-h-40 place-items-center rounded-2xl border border-slate-200 bg-white">
                      <RefreshCw className="animate-spin text-brand-600" />
                    </div>
                  ) : paymentRows.length === 0 ? (
                    <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                      কোনো পেমেন্ট রেকর্ড পাওয়া যায়নি
                    </p>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-xs font-medium text-slate-500">{paymentRows.length} টি অর্ডারের পেমেন্ট তথ্য</p>
                      {paymentRows.map((row, index) => {
                        const status = orderText(row.status, "");
                        const isPaid = status === "paid";
                        const payment = orderText(row.payment, "cod");
                        const paidAtValue = typeof row.paidAt === "string" ? row.paidAt : undefined;
                        return (
                          <article
                            key={`${orderText(row.id, String(index))}-${index}`}
                            className="max-w-3xl rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                              <div className="min-w-0">
                                <p className="font-semibold text-slate-800">{orderText(row.name, "নাম দেওয়া হয়নি")}</p>
                                <p className="mt-0.5 text-xs tabular-nums text-slate-500">
                                  #{orderText(row.id, "").slice(0, 8).toUpperCase()} · {orderDate(row.date)}
                                </p>
                              </div>
                              <span
                                className={`inline-flex items-center rounded-full px-3 py-1 text-[11px] font-bold ${
                                  isPaid
                                    ? "bg-emerald-100 text-emerald-800"
                                    : payment === "cod"
                                      ? "bg-sky-100 text-sky-800"
                                      : "bg-amber-100 text-amber-800"
                                }`}
                              >
                                {isPaid ? "PAID — পরিশোধিত" : payment === "cod" ? "COD — ক্যাশ অন ডেলিভারি" : "UNPAID — অপরিশোধিত"}
                              </span>
                            </div>

                            <div className="grid gap-x-6 gap-y-1.5 pt-3 text-sm sm:grid-cols-2">
                              <p><span className="text-slate-500">মোবাইল: </span><span className="tabular-nums">{orderText(row.phone)}</span></p>
                              <p><span className="text-slate-500">জেলা: </span>{orderText(row.district)}</p>
                              <p><span className="text-slate-500">পেমেন্ট মেথড: </span>{paymentLabels[payment] ?? payment}</p>
                              <p><span className="text-slate-500">সর্বমোট: </span><span className="font-bold tabular-nums text-brand-700">{orderMoney(row.total)}</span></p>
                              <p><span className="text-slate-500">প্রেরক মাধ্যম: </span>{orderText(row.senderBank)}</p>
                              <p><span className="text-slate-500">ট্রানজেকশন: </span><span className="font-mono text-xs">{orderText(row.trxId)}</span></p>
                              {paidAtValue && (
                                <p className="sm:col-span-2"><span className="text-slate-500">পরিশোধের সময়: </span>{orderDate(paidAtValue)}</p>
                              )}
                            </div>

                            <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
                              {isPaid ? (
                                <button
                                  type="button"
                                  onClick={() => setReceiptRow(row)}
                                  className="btn-secondary text-xs !px-4 !py-2"
                                >
                                  <Printer size={15} />
                                  রিসিট দেখুন / প্রিন্ট করুন
                                </button>
                              ) : (
                                <p className="text-[11px] text-slate-400">পেমেন্ট সম্পন্ন হলে রিসিট জেনারেট হবে</p>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              ) : (
                <section
                  aria-label="রেকর্ডের তালিকা"
                  role="region"
                  tabIndex={0}
                  className="overflow-x-auto overscroll-x-contain rounded-2xl border border-slate-200 bg-white focus-visible:outline-2 focus-visible:outline-brand-600"
                >
                  {busy ? (
                    <div className="grid min-h-40 place-items-center"><RefreshCw className="animate-spin text-brand-600" /></div>
                  ) : rows.length === 0 ? (
                    <p className="p-8 text-center text-sm text-slate-500">কোনো ডেটা নেই</p>
                  ) : (
                    <table className="w-full min-w-[36rem] text-left text-sm">
                      <thead><tr className="border-b bg-slate-50 text-slate-500"><th className="px-4 py-3">ID</th><th className="px-4 py-3">নাম</th><th className="px-4 py-3">বিস্তারিত</th><th className="px-4 py-3">Actions</th></tr></thead>
                      <tbody>
                        {rows.map((row, index) => (
                          <tr key={`${String(row.id ?? row.district ?? index)}-${index}`} className="border-b last:border-0">
                            <td className="px-4 py-3 font-mono text-xs">{String(row.id ?? row.district ?? "—")}</td>
                            <td className="px-4 py-3 font-medium">{String(row[dataConfig[section]?.nameField ?? "name"] ?? "—")}</td>
                            <td className="max-w-md break-words px-4 py-3 text-xs">
                              {section === "hospitals" ? <HospitalDetails row={row} /> : <RecordDetails row={row} />}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-1">
                                {dataConfig[section]?.update && (
                                  <button aria-label="Edit" onClick={() => startEdit(row)} className="rounded-lg p-2 text-brand-700 hover:bg-brand-50"><Pencil size={16} /></button>
                                )}
                                <button aria-label="Delete" onClick={() => void removeRow(row, index)} className="rounded-lg p-2 text-red-600 hover:bg-red-50"><Trash2 size={16} /></button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </section>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Printable receipt (hidden on screen; only output of window.print()) */}
      {receiptOrder &&
        createPortal(
          <div className="admin-receipt-print">
            <ReceiptDocument order={receiptOrder} />
          </div>,
          document.body
        )}

      {/* Receipt modal */}
      {receiptOrder && (
        <div
          className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-slate-950/60 p-3 backdrop-blur-sm sm:p-6"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setReceiptRow(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="পেমেন্ট রিসিট"
            className="no-print my-auto w-full max-w-xl space-y-4"
          >
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3 shadow-lg">
              <h2 className="text-sm font-bold text-slate-800">পেমেন্ট রিসিট</h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn-primary text-xs !px-4 !py-2"
                >
                  <Printer size={15} />
                  প্রিন্ট / PDF
                </button>
                <button
                  type="button"
                  onClick={() => setReceiptRow(null)}
                  aria-label="রিসিট বন্ধ করুন"
                  className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <ReceiptDocument order={receiptOrder} />
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminPage;
