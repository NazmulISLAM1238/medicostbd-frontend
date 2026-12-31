import { uid } from "./utils";

export interface RequestConfig extends Omit<RequestInit, "body"> {
  body?: unknown;
  timeoutMs?: number;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** Same-origin HTTP client using a server-managed session cookie. */
export const apiClient = {
  getBaseUrl(): string {
    if (typeof import.meta !== "undefined" && import.meta.env?.VITE_API_BASE_URL) {
      return String(import.meta.env.VITE_API_BASE_URL).replace(/\/$/, "");
    }
    return "/api";
  },

  async request<T>(endpoint: string, config: RequestConfig = {}): Promise<T> {
    const { body, timeoutMs = 12000, headers: customHeaders, ...rest } = config;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const headers: Record<string, string> = {
      Accept: "application/json",
      "X-Request-ID": uid(),
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(customHeaders as Record<string, string>),
    };

    try {
      const response = await fetch(`${this.getBaseUrl()}${endpoint}`, {
        ...rest,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
        credentials: "include",
      });

      const text = await response.text();
      let data: unknown = null;
      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          if (response.ok) {
            throw new ApiError("সার্ভার থেকে সঠিক তথ্য পাওয়া যায়নি।", response.status);
          }
        }
      }
      if (!response.ok) {
        const message =
          data &&
          typeof data === "object" &&
          "error" in data &&
          String(data.error)
            ? String(data.error)
            : `রিকোয়েস্ট সফল হয়নি (HTTP ${response.status})`;
        throw new ApiError(message, response.status);
      }
      return data as T;
    } finally {
      clearTimeout(timer);
    }
  },
};
