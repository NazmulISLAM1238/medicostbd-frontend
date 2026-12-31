import { apiClient } from "@/lib/api-client";
import { sanitizeText } from "@/lib/security";
import type { Bundle } from "@/types";

export const BUNDLES_UPDATED_EVENT = "mc_bundles_updated";

/**
 * Bundles are persisted in the backend database; every read comes from there
 * — no browser-side shadow copies.
 */
export const bundlesService = {
  /** Authenticated user's bundles, fetched from the backend database. */
  async list(): Promise<Bundle[]> {
    const res = await apiClient.request<{
      success: boolean;
      data?: Bundle[];
    }>("/bundles");
    return Array.isArray(res?.data) ? res.data : [];
  },

  async add(
    userId: string,
    name: string,
    items: Bundle["items"],
    reminderDay: number
  ): Promise<Bundle> {
    if (!userId) throw new Error("বান্ডিল সেভ করতে লগইন করুন।");
    const cleanName = sanitizeText(name, 60);
    if (!cleanName) {
      throw new Error("বান্ডিলের একটি নাম দিন।");
    }
    const validItems = items
      .map((i) => ({
        id: Number(i.id),
        qty: Math.max(1, Math.min(99, Math.floor(Number(i.qty) || 1))),
      }))
      .filter((i) => i.id > 0);

    if (validItems.length === 0) {
      throw new Error("বান্ডিলে অন্তত একটি ওষুধ থাকতে হবে।");
    }

    const response = await apiClient.request<{ success: boolean; data: Bundle }>(
      "/bundles",
      {
        method: "POST",
        body: { name: cleanName, items: validItems, reminderDay },
      }
    );
    if (!response?.success || !response.data?.id) {
      throw new Error("বান্ডিল সার্ভারে সংরক্ষণ করা যায়নি।");
    }
    notifyBundlesUpdated();
    return response.data;
  },

  async setReminder(id: string, reminderDay: number | null): Promise<Bundle> {
    const response = await apiClient.request<{ success: boolean; data: Bundle }>(
      `/bundles/${encodeURIComponent(id)}/reminder`,
      { method: "PATCH", body: { reminderDay } }
    );
    if (!response?.success || !response.data?.id) {
      throw new Error("রিমাইন্ডারের তারিখ সংরক্ষণ করা যায়নি।");
    }
    notifyBundlesUpdated();
    return response.data;
  },

  async remove(id: string): Promise<void> {
    await apiClient.request(`/bundles/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    notifyBundlesUpdated();
  },

  async markOrdered(id: string): Promise<void> {
    const response = await apiClient.request<{ success: boolean; data: Bundle }>(
      `/bundles/${encodeURIComponent(id)}/ordered`,
      { method: "PATCH" }
    );
    if (!response?.success || !response.data?.id) {
      throw new Error("বান্ডিল আপডেট করা যায়নি।");
    }
    notifyBundlesUpdated();
  },
};

function notifyBundlesUpdated(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(BUNDLES_UPDATED_EVENT));
  }
}
