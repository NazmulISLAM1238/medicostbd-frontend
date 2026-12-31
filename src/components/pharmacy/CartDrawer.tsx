import { useEffect, useState, FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { bundlesService } from "@/services/bundles.service";
import { paymentsService, type PaymentAvailability } from "@/services/payments.service";
import { DISTRICTS, PAYMENTS, deliveryFee } from "@/lib/constants";
import { isValidBdPhone, normalizeBdPhone } from "@/lib/security";
import { read, removeKey } from "@/lib/storage";
import { formatTaka } from "@/lib/utils";
import { startGatewayPayment } from "@/lib/gateway-payment";
import type { useCart } from "@/hooks/useCart";
import type { PaymentMethod } from "@/types";

interface Props {
  open: boolean;
  onClose: () => void;
  cart: ReturnType<typeof useCart>;
  onBundleSaved: () => void;
}

export default function CartDrawer({
  open,
  onClose,
  cart,
  onBundleSaved,
}: Props) {
  const { user, openAuth, saveOrder } = useAuth();
  const navigate = useNavigate();
  const [pay, setPay] = useState<PaymentMethod | "">("");
  const [customerName, setCustomerName] = useState(user?.name ?? "");
  const [customerPhone, setCustomerPhone] = useState(user?.phone ?? "");
  const [address, setAddress] = useState("");
  const [dist, setDist] = useState("");
  const [bundleName, setBundleName] = useState("");
  const [bundleReminderDay, setBundleReminderDay] = useState("1");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [paymentSelectionAttempted, setPaymentSelectionAttempted] =
    useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [savingBundle, setSavingBundle] = useState(false);
  const [availability, setAvailability] = useState<PaymentAvailability | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void paymentsService.getAvailability().then((result) => {
      if (active) setAvailability(result);
    });
    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    if (!user) return;
    setCustomerName((current) => current || user.name);
    setCustomerPhone((current) => current || user.phone);
    setDist((current) => current || user.district);
  }, [user]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const delivery = DISTRICTS.includes(dist) ? deliveryFee(dist) : 0;
  const total = cart.subtotal + delivery;
  const missingCheckoutDetails = [
    ...(customerName.trim().length === 0 ? ["পূর্ণ নাম"] : []),
    ...(customerPhone.trim().length === 0 ? ["মোবাইল নম্বর"] : []),
    ...(dist.trim().length === 0 ? ["জেলা"] : []),
    ...(address.trim().length === 0 ? ["ডেলিভারির পূর্ণ ঠিকানা"] : []),
  ];
  const checkoutDetailsComplete = missingCheckoutDetails.length === 0;

  function getFirstMissingFieldId(): string {
    if (customerName.trim().length === 0) return "checkout-name";
    if (customerPhone.trim().length === 0) return "checkout-phone";
    if (dist.trim().length === 0) return "checkout-dist";
    return "checkout-address";
  }

  async function saveBundle() {
    setError("");
    if (!user) {
      openAuth();
      return;
    }
    setSavingBundle(true);
    try {
      await bundlesService.add(
        user.id,
        bundleName.trim(),
        cart.items.map((i) => ({ id: i.id, qty: i.qty })),
        Number(bundleReminderDay)
      );
      setBundleName("");
      setBundleReminderDay("1");
      setNote(
        "বান্ডিল সেভ হয়েছে। নির্ধারিত দিনে মোবাইলে SMS রিমাইন্ডার পাবেন।"
      );
      onBundleSaved();
    } catch (err) {
      setNote(
        err instanceof Error ? err.message : "বান্ডিল সেভ করা যায়নি।"
      );
    } finally {
      setSavingBundle(false);
    }
  }

  function isGatewayAvailable(method: PaymentMethod): boolean {
    if (method === "cod") return true;
    if (!availability) return false;
    return availability[method];
  }

  function choosePaymentMethod(method: PaymentMethod) {
    if (!isGatewayAvailable(method)) return;
    if (!checkoutDetailsComplete) {
      setPaymentSelectionAttempted(true);
      setPay("");
      document.getElementById(getFirstMissingFieldId())?.focus();
      return;
    }

    setPaymentSelectionAttempted(false);
    setError("");
    setPay(method);
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    if (!checkoutDetailsComplete) {
      setError(
        `পেমেন্টে যাওয়ার আগে প্রয়োজনীয় তথ্য দিন: ${missingCheckoutDetails.join(", ")}।`
      );
      document.getElementById(getFirstMissingFieldId())?.focus();
      return;
    }
    if (!isValidBdPhone(customerPhone)) {
      setError("সঠিক মোবাইল নম্বর দিন।");
      document.getElementById("checkout-phone")?.focus();
      return;
    }
    if (!pay) {
      setError("অর্ডার করার আগে একটি পেমেন্ট মেথড নির্বাচন করুন।");
      return;
    }
    if (!isGatewayAvailable(pay)) {
      setError("নির্বাচিত পেমেন্ট গেটওয়েটি বর্তমানে অনুপলব্ধ। অন্য একটি মাধ্যম বেছে নিন।");
      setPay("");
      return;
    }
    setSubmitting(true);
    try {
      const order = await saveOrder({
        name: customerName.trim(),
        phone: normalizeBdPhone(customerPhone),
        address: address.trim(),
        district: dist,
        items: cart.items.map((i) => ({ id: i.id, qty: i.qty })),
        payment: pay,
      });

      const bundleId = read<string | null>("mc_cart_bundle", null);
      if (bundleId) {
        void bundlesService.markOrdered(bundleId).catch((err: unknown) => {
          console.error("Could not update the saved bundle after checkout.", err);
        });
      }
      removeKey("mc_cart_bundle");
      cart.clear();
      if (order.payment === "cod") {
        navigate(`/receipt/${order.id}`, { replace: true });
        return;
      }
      // Online payment: straight to the gateway's secure page — no extra steps.
      try {
        await startGatewayPayment(order.id, order.payment);
      } catch (reason) {
        navigate(`/receipt/${order.id}`, {
          replace: true,
          state: {
            paymentError:
              reason instanceof Error
                ? reason.message
                : "পেমেন্ট গেটওয়েতে সংযোগ করা যায়নি।",
          },
        });
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "অর্ডার সম্পন্ন করা যায়নি। অনুগ্রহ করে সব তথ্য যাচাই করুন।"
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="আপনার কার্ট ও চেকআউট"
        className="absolute inset-y-0 right-0 w-full sm:max-w-md h-[100dvh] bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 sm:p-5 border-b border-slate-200 flex justify-between items-center gap-2">
          <div>
            <h2 className="font-bold text-slate-900">আপনার পণ্যের কার্ট</h2>
            <p className="text-xs text-slate-500 tabular-nums">
              মোট {cart.count}টি আইটেম নির্বাচিত
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="কার্ট বন্ধ করুন"
            className="p-2.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-grow overflow-y-auto">
          <div className="p-4 sm:p-5 space-y-3">
            {cart.items.length === 0 && (
              <p className="text-center text-sm text-slate-400 py-10">
                আপনার কার্টে বর্তমানে কোনো পণ্য নেই।
              </p>
            )}
            {cart.items.map((i) => (
              <div
                key={i.id}
                className="flex justify-between items-center gap-2 bg-slate-50 border border-slate-200/80 rounded-xl p-3 text-sm"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="font-bold text-slate-900 truncate">
                      {i.name}
                    </p>
                  </div>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {formatTaka(i.price)} × {i.qty} ={" "}
                    <strong className="text-slate-700">
                      {formatTaka(i.price * i.qty)}
                    </strong>
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                  <button
                    type="button"
                    onClick={() => cart.change(i.id, -1)}
                    aria-label={`${i.name} কমান`}
                    className="w-10 h-10 rounded-lg border border-slate-300 bg-white font-bold hover:bg-slate-100 cursor-pointer"
                  >
                    -
                  </button>
                  <span className="w-6 text-center font-bold">{i.qty}</span>
                  <button
                    type="button"
                    onClick={() => cart.change(i.id, 1)}
                    aria-label={`${i.name} বাড়ান`}
                    className="w-10 h-10 rounded-lg bg-brand-600 text-white font-bold hover:bg-brand-700 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            ))}
          </div>

          {cart.items.length > 0 && (
            <div className="p-4 sm:p-5 border-t border-slate-200 bg-slate-50/80 space-y-4">
              {/* Monthly bundle save box */}
              <div className="rounded-xl bg-white border border-dashed border-brand-300 p-3.5 space-y-2">
                <p className="text-xs font-bold text-slate-700">
                  নিয়মিত মাসিক ওষুধ? এই তালিকাটি বান্ডিল হিসেবে সংরক্ষণ করুন
                </p>
                <div className="flex gap-2">
                  <input
                    value={bundleName}
                    onChange={(e) => setBundleName(e.target.value)}
                    placeholder="যেমন: আব্বুর মাসিক প্রেসারের ওষুধ"
                    aria-label="বান্ডিলের নাম"
                    className="input !py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={saveBundle}
                    disabled={savingBundle}
                    className="shrink-0 rounded-xl border border-brand-600 text-brand-700 hover:bg-brand-50 text-xs font-bold px-3.5 cursor-pointer disabled:opacity-60"
                  >
                    {savingBundle ? "সেভ হচ্ছে…" : "সেভ"}
                  </button>
                </div>
                <label className="flex items-center justify-between gap-3 text-xs text-slate-600">
                  <span>প্রতি মাসে কোন তারিখে SMS চান?</span>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    required
                    value={bundleReminderDay}
                    onChange={(e) => setBundleReminderDay(e.target.value)}
                    aria-label="মাসিক SMS রিমাইন্ডারের তারিখ"
                    className="input !w-20 !py-1.5 text-center tabular-nums"
                  />
                </label>
                <p className="text-[11px] text-slate-500">
                  নির্বাচিত তারিখে সকাল ১০টায় SMS যাবে; ছোট মাসে মাসের শেষ দিনে।
                </p>
                {note && (
                  <p role="status" className="text-xs text-emerald-700 font-medium">
                    {note}
                  </p>
                )}
              </div>

              <form onSubmit={submit} className="space-y-3" noValidate>
                <p className="text-xs text-slate-600">লগইন ছাড়াই অর্ডার করা যাবে।</p>
                <div>
                  <label
                    htmlFor="checkout-name"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    গ্রাহক বা রোগীর নাম
                  </label>
                  <input
                    id="checkout-name"
                    name="name"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="আপনার পূর্ণ নাম"
                    autoComplete="name"
                    className="input"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="checkout-phone"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      মোবাইল নম্বর
                    </label>
                    <input
                      id="checkout-phone"
                      name="phone"
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      autoComplete="tel"
                      aria-invalid={
                        customerPhone.length > 0 &&
                        !isValidBdPhone(customerPhone)
                      }
                      className="input tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="checkout-dist"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      জেলা
                    </label>
                    <select
                      id="checkout-dist"
                      value={dist}
                      onChange={(e) => setDist(e.target.value)}
                      aria-label="জেলা"
                      required
                      className="input"
                    >
                      <option value="" disabled>
                        জেলা নির্বাচন করুন
                      </option>
                      {DISTRICTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="checkout-address"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    ডেলিভারির পূর্ণ ঠিকানা
                  </label>
                  <input
                    id="checkout-address"
                    name="address"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="বাড়ি/ফ্ল্যাট, রোড, এলাকা/গ্রাম, থানা"
                    autoComplete="street-address"
                    className="input"
                  />
                </div>

                <fieldset
                  className="space-y-2"
                >
                  <legend className="text-xs font-bold text-slate-700 mb-1">
                    পেমেন্ট মেথড নির্বাচন করুন
                  </legend>
                  {(Object.keys(PAYMENTS) as PaymentMethod[]).map((p) => {
                    const gatewayAvailable = isGatewayAvailable(p);
                    const checking = p !== "cod" && availability === null;
                    return (
                    <div key={p} className="space-y-2">
                      <label
                        className={`flex items-start gap-3 rounded-xl border p-3 transition ${
                          gatewayAvailable
                            ? "cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500"
                            : "cursor-not-allowed opacity-60"
                        } ${
                          pay === p
                            ? "border-brand-600 bg-brand-50/80"
                            : "border-slate-300 bg-white"
                        }`}
                      >
                        <input
                          type="radio"
                          name="payment"
                          value={p}
                          checked={pay === p}
                          disabled={!gatewayAvailable}
                          onChange={() => choosePaymentMethod(p)}
                          className="mt-1 accent-teal-600"
                        />
                        <span className="flex-1 min-w-0">
                          <span className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-2 min-w-0">
                              <img
                                src={PAYMENTS[p].logo}
                                alt=""
                                aria-hidden="true"
                                loading="lazy"
                                className="h-6 w-auto rounded-[4px] border border-slate-200/80"
                                width="42"
                                height="20"
                              />
                              <span className="text-sm font-bold text-slate-900 truncate">
                                {PAYMENTS[p].label}
                              </span>
                            </span>
                            <span className={`text-[10px] font-semibold ${gatewayAvailable ? "text-brand-700" : "text-slate-400"}`}>
                              {gatewayAvailable
                                ? PAYMENTS[p].badge
                                : checking
                                  ? "যাচাই হচ্ছে…"
                                  : "এই মুহূর্তে অনুপলব্ধ"}
                            </span>
                          </span>
                          {PAYMENTS[p].hint && (
                            <span className="mt-0.5 block text-[11px] text-slate-500">
                              {PAYMENTS[p].hint}
                            </span>
                          )}
                        </span>
                      </label>
                    </div>
                    );
                  })}
                </fieldset>
                {paymentSelectionAttempted && !checkoutDetailsComplete && (
                  <p
                    role="alert"
                    className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-900"
                  >
                    পেমেন্ট মেথড বেছে নিতে আগে দিন:{" "}
                    {missingCheckoutDetails.join(", ")}।
                  </p>
                )}

                <div className="text-sm space-y-1.5 pt-1 tabular-nums bg-white rounded-xl border border-slate-200/80 p-3.5">
                  <div className="flex justify-between text-slate-600">
                    <span>পণ্যের মোট মূল্য</span>
                    <strong>{formatTaka(cart.subtotal)}</strong>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>
                      ডেলিভারি চার্জ (
                      {!DISTRICTS.includes(dist)
                        ? "জেলা নির্বাচন করুন"
                        : dist === "ঢাকা"
                          ? "ঢাকা সিটি"
                          : "ঢাকার বাইরে"})
                    </span>
                    <strong>{formatTaka(delivery)}</strong>
                  </div>
                  <div className="flex justify-between text-base font-bold pt-2 border-t border-slate-100">
                    <span>সর্বমোট পরিশোধযোগ্য</span>
                    <span className="text-brand-700">{formatTaka(total)}</span>
                  </div>
                </div>

                {error && (
                  <p
                    role="alert"
                    className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2.5"
                  >
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={
                    submitting ||
                    !pay ||
                    !checkoutDetailsComplete
                  }
                  className="btn-primary w-full py-3 tabular-nums disabled:opacity-60"
                >
                  {submitting
                    ? "অর্ডার সংরক্ষণ হচ্ছে…"
                    : !pay
                      ? "পেমেন্ট মেথড নির্বাচন করুন"
                      : pay === "cod"
                        ? `ক্যাশ অন ডেলিভারি অর্ডার করুন (${formatTaka(total)})`
                        : `অর্ডার নিশ্চিত ও পেমেন্টে যান (${formatTaka(total)})`}
                </button>
                <p className="text-[11px] text-center text-slate-500">
                  {!pay
                    ? "অর্ডার করার আগে একটি পেমেন্ট মেথড নির্বাচন করুন।"
                    : pay === "cod"
                      ? "পণ্য হাতে পেয়ে ডেলিভারিম্যানকে নগদে পরিশোধ করুন।"
                      : "বাটনে চাপ দিলে সরাসরি সুরক্ষিত পেমেন্ট পেজে নিয়ে যাওয়া হবে।"}
                </p>
              </form>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
