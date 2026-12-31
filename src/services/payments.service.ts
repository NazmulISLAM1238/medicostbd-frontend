import { apiClient } from "@/lib/api-client";

export interface PaymentAvailability {
  cod: boolean;
  sslcommerz: boolean;
  sonali: boolean;
}

const fallback: PaymentAvailability = { cod: true, sslcommerz: false, sonali: false };

/**
 * Asks the backend which gateways are configured server-side. Fails closed:
 * on any error only cash-on-delivery is offered, so a customer can never
 * walk into a payment dead-end after placing the order.
 */
export const paymentsService = {
  async getAvailability(): Promise<PaymentAvailability> {
    try {
      const res = await apiClient.request<{
        success: boolean;
        data?: Partial<PaymentAvailability>;
      }>("/payments/availability", { timeoutMs: 8000 });
      if (!res?.success || !res.data) return fallback;
      return {
        cod: true,
        sslcommerz: Boolean(res.data.sslcommerz),
        sonali: Boolean(res.data.sonali),
      };
    } catch {
      return fallback;
    }
  },
};
