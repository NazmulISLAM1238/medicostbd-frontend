import { apiClient } from "@/lib/api-client";
import { calculateVerifiedOrderPricing } from "@/lib/cart";
import {
  sanitizeText,
  isValidBdPhone,
  normalizeBdPhone,
} from "@/lib/security";
import type { Order, PaymentMethod } from "@/types";

export const ORDERS_UPDATED_EVENT = "mc_orders_updated";

export interface CreateOrderInput {
  userId?: string;
  name: string;
  phone: string;
  address: string;
  district: string;
  items: { id: number; qty: number }[];
  payment: PaymentMethod;
}

/**
 * Orders are persisted in the backend database and every read comes from
 * there — no browser-side shadow copies.
 */
export const ordersService = {
  /** Authenticated user's orders, fetched from the backend database. */
  async list(): Promise<Order[]> {
    const res = await apiClient.request<{ success: boolean; data?: Order[] }>(
      "/orders"
    );
    return Array.isArray(res?.data) ? res.data : [];
  },

  /** Fetches a single order from the backend database (owner, guest link, or admin). */
  async fetchByIdFromDatabase(id: string): Promise<Order | undefined> {
    const res = await apiClient.request<{ success: boolean; data?: Order }>(
      `/orders/${encodeURIComponent(id)}`
    );
    return res?.data;
  },

  async add(input: CreateOrderInput): Promise<Order> {
    const cleanName = sanitizeText(input.name, 80);
    const cleanPhone = normalizeBdPhone(input.phone);
    const cleanAddress = sanitizeText(input.address, 200);
    const cleanDistrict = sanitizeText(input.district, 40) || "ঢাকা";

    if (!cleanName || cleanName.length < 2) {
      throw new Error("রোগী বা গ্রাহকের পূর্ণ নাম লিখুন।");
    }
    if (!isValidBdPhone(cleanPhone)) {
      throw new Error("সঠিক 11 ডিজিটের মোবাইল নম্বর দিন (01XXXXXXXXX)।");
    }
    if (!cleanAddress || cleanAddress.length < 5) {
      throw new Error("ডেলিভারির জন্য পূর্ণ ঠিকানা (বাসা, রোড, এলাকা) লিখুন।");
    }

    const pricing = calculateVerifiedOrderPricing(input.items, cleanDistrict);
    if (pricing.items.length === 0) {
      throw new Error("কার্টে কোনো বৈধ ওষুধ নেই।");
    }

    const newOrder: Order = {
      id: "",
      userId: input.userId || "guest",
      date: new Date().toISOString(),
      name: cleanName,
      phone: cleanPhone,
      address: cleanAddress,
      district: cleanDistrict,
      items: pricing.items,
      subtotal: pricing.subtotal,
      delivery: pricing.delivery,
      total: pricing.total,
      payment: input.payment,
      status: "unpaid",
    };

    const response = await apiClient.request<{ success: boolean; data: Order }>(
      "/orders",
      {
        method: "POST",
        body: newOrder,
      }
    );
    if (!response?.success || !response.data?.id) {
      throw new Error("অর্ডার সার্ভারে সংরক্ষণ করা যায়নি।");
    }

    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(ORDERS_UPDATED_EVENT));
    }
    return response.data;
  },
};
