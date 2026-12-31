export interface MedInfo {
  bloodGroup?: string;
  gender?: string;
  age?: string;
  height?: string;
  weight?: string;
  allergies?: string;
  conditions?: string;
  emergency?: string;
}

export interface User {
  id: string;
  name: string;
  phone: string;
  district: string;
  createdAt: string;
  info: MedInfo;
  photo?: string;
  setupDone?: boolean;
}

export interface AuthSession {
  userId: string;
  expiresAt: number;
}

export type PaymentMethod = "cod" | "sslcommerz" | "sonali";

export interface OrderItem {
  id: number;
  name: string;
  unit: string;
  price: number;
  qty: number;
  rx?: boolean;
  rxVerifiedId?: string;
  rxBmdc?: string;
}

export type OrderStatus =
  | "unpaid"
  | "placed"
  | "verifying"
  | "pending_payment"
  | "paid"
  | "failed";

export type OrderDeliveryStatus = "pending" | "complete";

export interface Order {
  id: string;
  userId: string;
  date: string;
  name: string;
  phone: string;
  address: string;
  district: string;
  items: OrderItem[];
  subtotal: number;
  delivery: number;
  total: number;
  payment: PaymentMethod;
  paymentSessionToken?: string;
  trxId?: string;
  senderBank?: string;
  rxConfirmed?: boolean;
  status: OrderStatus;
  deliveryStatus?: OrderDeliveryStatus;
  paidAt?: string;
}

export interface Appointment {
  id: string;
  userId: string;
  doctorId: number;
  doctorName: string;
  doctorDept: string;
  hospitalName: string;
  district: string;
  visitTime: string;
  fee: number;
  patientName: string;
  patientPhone: string;
  patientAge?: string;
  symptomsNote?: string;
  preferredDate: string;
  serialToken: string;
  status: "requested" | "confirmed" | "cancelled";
  createdAt: string;
}

export interface Bundle {
  id: string;
  userId: string;
  name: string;
  items: { id: number; qty: number }[];
  createdAt: string;
  lastOrderedAt?: string;
  reminderDay?: number;
  lastReminderSentFor?: string;
}

export type DocKind = "report" | "prescription";

export interface MedDoc {
  id: string;
  userId: string;
  kind: DocKind;
  title: string;
  date: string;
  doctor?: string;
  note?: string;
  fileName: string;
  mime: string;
  size: number;
}

export interface Doctor {
  id: number;
  hospId: number;
  name: string;
  deg: string;
  dept: string;
  hosp: string;
  dist: string;
  time: string;
  fee: number;
  status: string;
  bmdcReg?: string;
  serialPhones?: string[];
}

export interface Medicine {
  id: number;
  name: string;
  generic: string;
  company: string;
  category: string;
  unit: string;
  mrp: number;
  price: number;
  icon: string;
  rx: boolean;
}

export interface Tier {
  total: string;
  doc: string;
  test: string;
}

export interface Symptom {
  symptomText: string;
  condition: string;
  advice: string;
  dept: string;
  deptKey: string;
  tests: string[];
  emergencySigns?: string[];
  costs: { gov: Tier; mid: Tier; prem: Tier };
}

export interface CostItem {
  id: number;
  name: string;
  cat: string;
  gov: number;
  mid: number;
  prem: number;
}

export type TierKey = "gov" | "mid" | "prem";

export type HospitalServiceCategory =
  | "Bed & Cabin"
  | "Critical Care (ICU/NICU/CCU)"
  | "Lab Test"
  | "Imaging"
  | "Cardiac Test"
  | "Surgery Package"
  | "Emergency & Others";

export interface HospitalServiceRate {
  id: string;
  name: string;
  category: HospitalServiceCategory | string;
  unit: string;
  price: number;
  /** Optional 0–100 discount the hospital applies to this item. */
  discountPercent?: number;
}

export interface HospitalLocation {
  city?: string;
  upazila?: string;
  thana?: string;
  area?: string;
  road?: string;
  building?: string;
  landmark?: string;
  postalCode?: string;
  latitude?: number;
  longitude?: number;
  mapUrl?: string;
}

export interface Hospital {
  id: number;
  tier: TierKey;
  name: string;
  dist: string;
  type: string;
  addr: string;
  location?: HospitalLocation;
  cabin: number;
  icu?: number;
  nicu?: number;
  ccu?: number;
  ward?: number;
  phone: string;
  /** Available departments in this hospital (populated from backend API or catalog) */
  departments?: string[];
  /** Hospital-specific services, room/ICU/NICU rates, lab tests & operation packages */
  services?: HospitalServiceRate[];
}

export interface DeliveryZone {
  /** District/service area name (e.g. ঢাকা) */
  district: string;
  /** Delivery charge in BDT for this district */
  fee: number;
}

export interface DB {
  knowledgeBase: Record<string, Symptom>;
  doctors: Doctor[];
  costs: CostItem[];
  hospitals: Hospital[];
  medicines: Medicine[];
  deliveryZones?: DeliveryZone[];
}
