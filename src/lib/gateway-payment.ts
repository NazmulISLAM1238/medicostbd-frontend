import { apiClient } from "@/lib/api-client";
import type { PaymentMethod } from "@/types";

/** SSLCommerz hosted payment pages (documented at developer.sslcommerz.com). */
function isSslCommerzUrl(url: URL): boolean {
  return (
    url.protocol === "https:" &&
    ["securepay.sslcommerz.com", "sandbox.sslcommerz.com"].includes(
      url.hostname
    )
  );
}

/**
 * Sonali Payment Gateway (SPG) hosts. SPG issues its merchant hostname at
 * onboarding; the sandbox advertised on https://spg.com.bd is
 * spgapi.sblesheba.com and production traffic is served from
 * sonalibank.com.bd / spg.com.bd subdomains.
 */
function isSonaliUrl(url: URL): boolean {
  // Plain-HTTP localhost is accepted only in development builds, where the
  // backend mounts the local SPG simulator (SONALI_SIMULATION=true).
  if (
    import.meta.env.DEV &&
    url.protocol === "http:" &&
    (url.hostname === "localhost" || url.hostname === "127.0.0.1")
  ) {
    return true;
  }
  if (url.protocol !== "https:") return false;
  const host = url.hostname.toLowerCase();
  return (
    host === "sonalibank.com.bd" ||
    host.endsWith(".sonalibank.com.bd") ||
    host === "spg.com.bd" ||
    host.endsWith(".spg.com.bd") ||
    host === "sblesheba.com" ||
    host.endsWith(".sblesheba.com")
  );
}

const GATEWAYS: Partial<
  Record<PaymentMethod, { initPath: string; isAllowedGatewayUrl: (url: URL) => boolean }>
> = {
  sslcommerz: {
    initPath: "/payments/sslcommerz/init",
    isAllowedGatewayUrl: isSslCommerzUrl,
  },
  sonali: {
    initPath: "/payments/sonali/init",
    isAllowedGatewayUrl: isSonaliUrl,
  },
};

/**
 * Starts an online payment for an already-created order and navigates the
 * browser straight to the gateway's secure hosted page. Throws with a
 * customer-readable Bengali message on failure — the order stays unpaid and
 * can be retried from the receipt page.
 */
export async function startGatewayPayment(
  orderId: string,
  payment: PaymentMethod
): Promise<void> {
  const gateway = GATEWAYS[payment];
  if (!gateway) {
    throw new Error("এই পেমেন্ট পদ্ধতিটি অনলাইন পেমেন্ট সমর্থন করে না।");
  }
  const response = await apiClient.request<{
    success: boolean;
    data: { gatewayUrl: string };
  }>(gateway.initPath, {
    method: "POST",
    body: { orderId },
    timeoutMs: 20000,
  });
  let gatewayUrl: URL;
  try {
    gatewayUrl = new URL(response.data.gatewayUrl);
  } catch {
    throw new Error("পেমেন্ট গেটওয়ের ঠিকানা যাচাই করা যায়নি।");
  }
  if (!gateway.isAllowedGatewayUrl(gatewayUrl)) {
    throw new Error("পেমেন্ট গেটওয়ের ঠিকানা যাচাই করা যায়নি।");
  }
  window.location.assign(gatewayUrl.toString());
}
