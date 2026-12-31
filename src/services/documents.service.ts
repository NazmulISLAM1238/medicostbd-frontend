import { apiClient } from "@/lib/api-client";
import { sanitizeText, verifyFileSignature } from "@/lib/security";
import type { MedDoc } from "@/types";

export type StoredDoc = MedDoc & { createdAt: string };
export type NewDoc = Pick<MedDoc, "kind" | "title" | "date" | "doctor" | "note">;

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

function baseUrl(): string {
  return apiClient.getBaseUrl();
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/**
 * Medical vault documents are stored in the backend database (MySQL/MongoDB),
 * scoped to the signed-in user — nothing is kept in browser storage.
 */
export const documentsService = {
  async list(): Promise<StoredDoc[]> {
    const res = await apiClient.request<{ success: boolean; data?: StoredDoc[] }>(
      "/documents"
    );
    return Array.isArray(res?.data) ? res.data : [];
  },

  async add(meta: NewDoc, file: File): Promise<void> {
    if (!file || file.size === 0) {
      throw new Error("একটি ফাইল নির্বাচন করুন।");
    }
    if (file.size > MAX_FILE_BYTES) {
      throw new Error("ফাইলের আকার সর্বোচ্চ 5 MB হতে পারবে।");
    }
    if (!ALLOWED_MIMES.has(file.type)) {
      throw new Error("শুধুমাত্র JPG, PNG, WebP বা PDF ফাইল আপলোড করা যাবে।");
    }

    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    if (!verifyFileSignature(bytes.subarray(0, 8), file.type)) {
      throw new Error(
        "ফাইলটির ফরম্যাট সঠিক নয় বা পরিবর্তন করা হয়েছে। আসল JPG, PNG, WebP বা PDF ফাইল দিন।"
      );
    }

    const cleanTitle = sanitizeText(meta.title, 100);
    if (!cleanTitle) {
      throw new Error("ডকুমেন্টের একটি শিরোনাম লিখুন।");
    }

    const response = await apiClient.request<{ success: boolean; data: StoredDoc }>(
      "/documents",
      {
        method: "POST",
        body: {
          kind: meta.kind === "prescription" ? "prescription" : "report",
          title: cleanTitle,
          date:
            sanitizeText(meta.date, 20) || new Date().toISOString().slice(0, 10),
          doctor: sanitizeText(meta.doctor, 80) || undefined,
          note: sanitizeText(meta.note, 250) || undefined,
          fileName: sanitizeText(file.name, 100) || "document",
          mime: file.type,
          dataBase64: arrayBufferToBase64(buffer),
        },
        timeoutMs: 60000,
      }
    );
    if (!response?.success || !response.data?.id) {
      throw new Error("ডকুমেন্ট সার্ভারে সংরক্ষণ করা যায়নি।");
    }
  },

  /** Downloads the file bytes for a preview/download link. */
  async fetchFileBlob(id: string): Promise<Blob> {
    const response = await fetch(
      `${baseUrl()}/documents/${encodeURIComponent(id)}/file`,
      { credentials: "include" }
    );
    if (!response.ok) {
      throw new Error("ডকুমেন্টটি লোড করা যায়নি। আবার চেষ্টা করুন।");
    }
    return response.blob();
  },

  async remove(id: string): Promise<void> {
    await apiClient.request(`/documents/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  },
};
