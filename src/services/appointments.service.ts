import { apiClient } from "@/lib/api-client";
import { sanitizeText, isValidBdPhone, normalizeBdPhone } from "@/lib/security";
import type { Appointment, Doctor } from "@/types";

export const APPOINTMENTS_UPDATED_EVENT = "mc_appointments_updated";

/**
 * Appointments are persisted in the backend database; every read comes from
 * there — no browser-side shadow copies.
 */
export const appointmentsService = {
  /** Authenticated user's appointments, fetched from the backend database. */
  async list(): Promise<Appointment[]> {
    const res = await apiClient.request<{
      success: boolean;
      data?: Appointment[];
    }>("/appointments");
    return Array.isArray(res?.data) ? res.data : [];
  },

  create(input: {
    userId: string;
    doctor: Doctor;
    patientName: string;
    patientPhone: string;
    patientAge?: string;
    preferredDate: string;
    symptomsNote?: string;
  }): Promise<Appointment> {
    const cleanName = sanitizeText(input.patientName, 80);
    const cleanPhone = normalizeBdPhone(input.patientPhone);
    const cleanAge = sanitizeText(input.patientAge, 10);
    const cleanNote = sanitizeText(input.symptomsNote, 200);
    const cleanDate =
      sanitizeText(input.preferredDate, 20) ||
      new Date().toISOString().slice(0, 10);

    if (!cleanName || cleanName.length < 2) {
      throw new Error("রোগীর পূর্ণ নাম লিখুন।");
    }
    if (!isValidBdPhone(cleanPhone)) {
      throw new Error("সঠিক 11 ডিজিটের মোবাইল নম্বর দিন (01XXXXXXXXX)।");
    }

    const appointment: Appointment = {
      id: "",
      userId: input.userId || "guest",
      doctorId: input.doctor.id,
      doctorName: input.doctor.name,
      doctorDept: input.doctor.dept,
      hospitalName: input.doctor.hosp,
      district: input.doctor.dist,
      visitTime: input.doctor.time,
      fee: input.doctor.fee,
      patientName: cleanName,
      patientPhone: cleanPhone,
      patientAge: cleanAge || undefined,
      symptomsNote: cleanNote || undefined,
      preferredDate: cleanDate,
      serialToken: "",
      status: "confirmed",
      createdAt: new Date().toISOString(),
    };

    return apiClient
      .request<{ success: boolean; data: Appointment }>("/appointments", {
        method: "POST",
        body: appointment,
      })
      .then((response) => {
        if (!response?.success || !response.data?.id) {
          throw new Error("বুকিং সার্ভারে সংরক্ষণ করা যায়নি।");
        }
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event(APPOINTMENTS_UPDATED_EVENT));
        }
        return response.data;
      });
  },

  async cancel(id: string): Promise<void> {
    await apiClient.request(`/appointments/${encodeURIComponent(id)}/cancel`, {
      method: "PATCH",
    });
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(APPOINTMENTS_UPDATED_EVENT));
    }
  },
};
