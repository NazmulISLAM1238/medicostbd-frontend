import { useEffect, useState } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";
import { ShieldCheck, Lock, CheckCircle2, AlertTriangle, Download } from "lucide-react";
import ReceiptDocument from "@/components/receipt/ReceiptDocument";
import { ordersService } from "@/services/orders.service";
import { startGatewayPayment } from "@/lib/gateway-payment";
import { formatTaka } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import type { Order } from "@/types";

export default function ReceiptPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const { user, ready } = useAuth();
  const [o, setO] = useState<Order | null | undefined>(undefined);
  const [retryBusy, setRetryBusy] = useState(false);
  const [retryError, setRetryError] = useState("");

  const paymentResult = searchParams.get("payment");
  const statePaymentError =
    location.state && typeof location.state === "object"
      ? (location.state as Record<string, unknown>).paymentError
      : undefined;

  async function retryPayment() {
    if (!o || retryBusy) return;
    setRetryBusy(true);
    setRetryError("");
    try {
      await startGatewayPayment(o.id, o.payment);
    } catch (reason) {
      setRetryError(
        reason instanceof Error
          ? reason.message
          : "পেমেন্ট গেটওয়েতে সংযোগ করা যায়নি।"
      );
      setRetryBusy(false);
    }
  }

  useEffect(() => {
    if (!ready) return;
    if (!id) {
      setO(null);
      return;
    }
    let active = true;
    void ordersService
      .fetchByIdFromDatabase(id)
      .then((found) => {
        if (active) {
          setO(
            found && (found.userId === "guest" || found.userId === user?.id)
              ? found
              : null
          );
        }
      })
      .catch(() => {
        if (active) setO(null);
      });
    return () => {
      active = false;
    };
  }, [ready, id, user?.id]);

  if (o === undefined) return null;

  if (!o) {
    return (
      <main className="max-w-md mx-auto px-4 py-12 space-y-4">
        <div className="card p-8 text-center space-y-4">
          <p className="text-slate-600 text-sm">
            অর্ডার বা রিসিট খুঁজে পাওয়া যায়নি।
          </p>
          <Link to="/pharmacy" className="btn-primary">
            ফার্মেসিতে যান
          </Link>
        </div>
      </main>
    );
  }

  if (o.payment === "cod" && o.status === "placed") {
    return (
      <main className="max-w-md mx-auto px-4 py-12">
        <div className="card p-7 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center mx-auto">
            <ShieldCheck size={22} />
          </div>
          <h1 className="text-xl font-bold text-slate-900">অর্ডার নিশ্চিত হয়েছে</h1>
          <p className="text-sm text-slate-600">
            অর্ডার #{o.id.slice(0, 8).toUpperCase()} ডেলিভারির সময় পণ্য হাতে পেয়ে নগদ পরিশোধ করুন।
          </p>
          <p className="text-sm font-bold text-brand-700">
            মোট {formatTaka(o.total)}
          </p>
          <p className="text-xs text-slate-500">
            এটি অর্ডার নিশ্চিতকরণ, পেমেন্ট রিসিট নয়। পেমেন্টের পর রিসিট দেওয়া হবে।
          </p>
          <Link
            to={o.userId === "guest" ? "/pharmacy" : "/profile"}
            className="btn-secondary w-full"
          >
            {o.userId === "guest" ? "ফার্মেসিতে ফিরে যান" : "অর্ডার ইতিহাসে যান"}
          </Link>
        </div>
      </main>
    );
  }

  // STRICT POLICY: Receipt is NOT generated unless payment is completed (status === "paid")
  if (o.status !== "paid") {
    return (
      <main className="max-w-md mx-auto px-3 sm:px-4 py-8 sm:py-12 space-y-4">
        <div className="card p-6 sm:p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center mx-auto">
            <Lock size={22} />
          </div>

          <div className="space-y-1">
            <span className="inline-block text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-md">
              পেমেন্ট স্ট্যাটাস: UNPAID (অপরিশোধিত)
            </span>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 pt-1">
              রিসিট জেনারেট হয়নি
            </h1>
            <p className="text-xs text-slate-500 font-mono tabular-nums">
              অর্ডার রেফারেন্স #{o.id.slice(0, 8).toUpperCase()} · পরিশোধযোগ্য:{" "}
              <strong>{formatTaka(o.total)}</strong>
            </p>
          </div>

          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
            পেমেন্ট সফলভাবে সম্পন্ন না হওয়া পর্যন্ত কোনো ডিজিটাল রিসিট জেনারেট বা
            ডাউনলোড করা যাবে না। রিসিট পেতে অনুগ্রহ করে পেমেন্ট সম্পন্ন করুন।
          </p>

          {(paymentResult === "failed" || paymentResult === "cancelled" || statePaymentError || retryError) && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-left text-xs leading-relaxed text-amber-900"
            >
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <span>
                {retryError ||
                  (typeof statePaymentError === "string" ? statePaymentError : "") ||
                  (paymentResult === "failed"
                    ? "পেমেন্ট সম্পন্ন হয়নি। অর্ডারটি অপরিশোধিত আছে — আবার চেষ্টা করুন।"
                    : "পেমেন্ট বাতিল হয়েছে। অর্ডারটি অপরিশোধিত আছে — আবার চেষ্টা করুন।")}
              </span>
            </p>
          )}

          <div className="flex flex-col gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => void retryPayment()}
              disabled={retryBusy}
              className="btn-primary w-full py-3 tabular-nums disabled:opacity-60"
            >
              {retryBusy
                ? "পেমেন্ট গেটওয়েতে নিয়ে যাওয়া হচ্ছে…"
                : `পেমেন্ট সম্পন্ন করুন (${formatTaka(o.total)})`}
            </button>
            <Link
              to={o.userId === "guest" ? "/pharmacy" : "/profile"}
              className="btn-secondary w-full py-2.5 text-xs"
            >
              {o.userId === "guest"
                ? "ফার্মেসিতে ফিরে যান"
                : "অর্ডার ইতিহাসে ফিরে যান"}
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-xl mx-auto px-3 sm:px-4 py-6 sm:py-8 space-y-4">
      {paymentResult === "success" && (
        <div
          role="status"
          className="no-print flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-800"
        >
          <CheckCircle2 size={22} className="shrink-0 text-emerald-600" />
          <div className="min-w-0">
            <p className="text-sm font-bold">পেমেন্ট সফল হয়েছে!</p>
            <p className="text-xs">আপনার অর্ডার নিশ্চিত হয়েছে। নিচে ডিজিটাল রিসিট দেখুন ও চাইলে ডাউনলোড/প্রিন্ট করুন।</p>
          </div>
        </div>
      )}
      <ReceiptDocument order={o} />

      <div className="no-print flex flex-col sm:flex-row gap-2.5">
        <button
          type="button"
          onClick={() => window.print()}
          className="btn-primary sm:flex-1"
        >
          <Download size={16} />
          <span>রিসিট ডাউনলোড / প্রিন্ট</span>
        </button>
        <Link
          to={o.userId === "guest" ? "/pharmacy" : "/profile"}
          className="btn-secondary text-center sm:flex-1"
        >
          {o.userId === "guest" ? "ফার্মেসিতে ফিরুন" : "অর্ডার ইতিহাস"}
        </Link>
        <Link to="/pharmacy" className="btn-secondary text-center sm:flex-1">
          আরও কিনুন
        </Link>
      </div>
    </main>
  );
}
