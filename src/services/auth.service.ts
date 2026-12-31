import { apiClient, ApiError } from "@/lib/api-client";
import { purgeLegacyBrowserDb } from "@/lib/storage";
import {
  isValidBdPhone,
  normalizeBdPhone,
  validatePasswordStrength,
} from "@/lib/security";
import type { AuthSession, MedInfo, User } from "@/types";

interface AuthResponse {
  success: boolean;
  data: {
    user: User;
    session: AuthSession;
  };
}

/**
 * Authentication is verified against the backend database on every page load
 * (HttpOnly session cookie → /auth/me). No user records or session markers are
 * kept in browser storage.
 */
export const authService = {
  async restore(): Promise<User | null> {
    // Drop any legacy localStorage shadow copies of user data / sessions.
    purgeLegacyBrowserDb();
    try {
      const response = await apiClient.request<{ success: boolean; data: User }>(
        "/auth/me"
      );
      return response?.data?.id ? response.data : null;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        return null;
      }
      throw error;
    }
  },

  async register(input: {
    name: string;
    phone: string;
    district: string;
    password: string;
  }): Promise<void> {
    const name = input.name.trim();
    const phone = normalizeBdPhone(input.phone);
    const district = input.district.trim();
    const passwordCheck = validatePasswordStrength(input.password);

    if (name.length < 2) throw new Error("অনুগ্রহ করে আপনার পূর্ণ নাম লিখুন।");
    if (!isValidBdPhone(phone)) {
      throw new Error("সঠিক 11 ডিজিটের মোবাইল নম্বর দিন (01XXXXXXXXX)।");
    }
    if (!district) throw new Error("আপনার জেলা নির্বাচন করুন।");
    if (!passwordCheck.valid) throw new Error(passwordCheck.message);

    await apiClient.request<{ success: boolean; message: string }>(
      "/auth/register/request-otp",
      {
        method: "POST",
        body: { name, phone, district, password: input.password },
      }
    );
  },

  async resendRegistrationOtp(phone: string): Promise<void> {
    const normalizedPhone = normalizeBdPhone(phone);
    if (!isValidBdPhone(normalizedPhone)) {
      throw new Error("সঠিক 11 ডিজিটের মোবাইল নম্বর দিন (01XXXXXXXXX)।");
    }
    await apiClient.request<{ success: boolean; message: string }>(
      "/auth/register/resend-otp",
      { method: "POST", body: { phone: normalizedPhone } }
    );
  },

  async verifyRegistrationOtp(phone: string, code: string): Promise<User> {
    const normalizedPhone = normalizeBdPhone(phone);
    if (!isValidBdPhone(normalizedPhone)) {
      throw new Error("সঠিক 11 ডিজিটের মোবাইল নম্বর দিন (01XXXXXXXXX)।");
    }
    if (!/^\d{6}$/.test(code)) throw new Error("৬ সংখ্যার OTP দিন।");

    const response = await apiClient.request<AuthResponse>(
      "/auth/register/verify-otp",
      { method: "POST", body: { phone: normalizedPhone, code } }
    );
    return response.data.user;
  },

  async login(phone: string, password: string): Promise<User> {
    const normalizedPhone = normalizeBdPhone(phone);
    const isPhone = isValidBdPhone(normalizedPhone);
    const demoId = phone.trim();
    if (!isPhone && !/^[A-Z0-9][A-Z0-9_-]{2,31}$/i.test(demoId)) {
      throw new Error("সঠিক 11 ডিজিটের মোবাইল নম্বর দিন।");
    }
    const response = await apiClient.request<AuthResponse>("/auth/login", {
      method: "POST",
      body: isPhone ? { phone: normalizedPhone, password } : { demoId, password },
    });
    return response.data.user;
  },

  async updateProfile(
    patch: {
      name?: string;
      district?: string;
      photo?: string;
      setupDone?: boolean;
      info?: MedInfo;
    }
  ): Promise<User> {
    const response = await apiClient.request<{ success: boolean; data: User }>(
      "/auth/profile",
      { method: "PATCH", body: patch }
    );
    return response.data;
  },

  async deleteAccount(): Promise<void> {
    await apiClient.request("/auth/profile", { method: "DELETE" });
  },

  logout(): void {
    void apiClient
      .request("/auth/logout", { method: "POST" })
      .catch((error: unknown) => {
        console.error("Could not invalidate server session during logout.", error);
      });
  },
};
