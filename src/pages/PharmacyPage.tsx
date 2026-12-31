import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Repeat, ShoppingCart, Trash2, Pill } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/hooks/useCart";
import {
  bundlesService,
  BUNDLES_UPDATED_EVENT,
} from "@/services/bundles.service";
import {
  catalogService,
  CATALOG_UPDATED_EVENT,
} from "@/services/catalog.service";
import { write } from "@/lib/storage";
import { formatDate, formatTaka } from "@/lib/utils";
import CartDrawer from "@/components/pharmacy/CartDrawer";
import { canNavigateBack } from "@/lib/nav";
import type { Bundle, Medicine } from "@/types";

const ALL = "সকল পণ্য";

export default function PharmacyPage() {
  const { user } = useAuth();
  const cart = useCart();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const [medicines, setMedicines] = useState<Medicine[]>(() =>
    catalogService.getMedicines()
  );
  const [q, setQ] = useState("");
  const [bundles, setBundles] = useState<Bundle[]>([]);
  const [bundleError, setBundleError] = useState("");
  const [reminderDays, setReminderDays] = useState<Record<string, string>>({});
  const [savingReminderId, setSavingReminderId] = useState("");

  const cats = useMemo(
    () => [ALL, ...Array.from(new Set(medicines.map((m) => m.category)))],
    [medicines]
  );
  const priceOf = (id: number) =>
    medicines.find((m) => m.id === id)?.price ?? 0;

  const rawCat = searchParams.get("cat");
  const cat = rawCat && cats.includes(rawCat) ? rawCat : ALL;
  const open = searchParams.get("cart") === "1";

  function updatePharmacyParams(
    patch: Record<string, string | number | null | undefined>
  ) {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === undefined || v === "") {
        next.delete(k);
      } else {
        next.set(k, String(v));
      }
    }
    setSearchParams(next);
  }

  function handleCloseCart() {
    if (searchParams.get("cart") === "1" && canNavigateBack()) {
      navigate(-1);
    } else {
      const next = new URLSearchParams(searchParams);
      next.delete("cart");
      setSearchParams(next, { replace: true });
    }
  }

  async function removeBundle(id: string) {
    setBundleError("");
    try {
      await bundlesService.remove(id);
      refreshBundles();
    } catch {
      setBundleError("বান্ডিল মুছে ফেলা যায়নি। আবার চেষ্টা করুন।");
    }
  }

  async function saveReminder(bundle: Bundle) {
    setBundleError("");
    const value = reminderDays[bundle.id] ?? "";
    const day = value === "" ? null : Number(value);
    if (day !== null && (!Number.isInteger(day) || day < 1 || day > 31)) {
      setBundleError("রিমাইন্ডারের তারিখ ১ থেকে ৩১-এর মধ্যে দিন।");
      return;
    }
    setSavingReminderId(bundle.id);
    try {
      await bundlesService.setReminder(bundle.id, day);
      setBundleError("");
    } catch (err) {
      setBundleError(
        err instanceof Error ? err.message : "রিমাইন্ডার আপডেট করা যায়নি।"
      );
    } finally {
      setSavingReminderId("");
    }
  }

  const refreshBundles = () => {
    if (!user) {
      setBundles([]);
      return;
    }
    bundlesService
      .list()
      .then(setBundles)
      .catch(() => setBundles([]));
  };

  useEffect(() => {
    refreshBundles();
    const syncCatalog = () => setMedicines(catalogService.getMedicines());
    const syncBundles = () => refreshBundles();
    window.addEventListener(CATALOG_UPDATED_EVENT, syncCatalog);
    window.addEventListener(BUNDLES_UPDATED_EVENT, syncBundles);
    return () => {
      window.removeEventListener(CATALOG_UPDATED_EVENT, syncCatalog);
      window.removeEventListener(BUNDLES_UPDATED_EVENT, syncBundles);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const list = useMemo(
    () =>
      medicines.filter(
        (m) =>
          (cat === ALL || m.category === cat) &&
          [m.name, m.generic, m.company].some((s) =>
            s.toLowerCase().includes(q.trim().toLowerCase())
          )
      ),
    [medicines, q, cat]
  );

  function orderBundle(b: Bundle) {
    cart.replace(b.items);
    write("mc_cart_bundle", b.id);
    updatePharmacyParams({ cart: "1" });
  }

  return (
    <main className="max-w-6xl mx-auto px-3 sm:px-4 py-6 sm:py-8 space-y-5">
      {/* Top Bar: Title on Left, Search/Category in Middle, Cart strictly on the Right */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2">
              <Pill size={22} className="text-brand-600" />
              <span>অনলাইন ফার্মেসি</span>
            </h1>
            <p className="text-xs text-slate-500">
              আসল ওষুধ ও মেডিক্যাল জেনেরিক আইটেম
            </p>
          </div>

          <button
            type="button"
            onClick={() => updatePharmacyParams({ cart: "1" })}
            className="btn-primary sm:hidden shrink-0 tabular-nums ml-auto"
          >
            <ShoppingCart size={16} />
            <span>
              কার্ট ({cart.count}) · {formatTaka(cart.subtotal)}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 sm:ml-auto">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="পণ্য বা জেনেরিক নাম খুঁজুন..."
            aria-label="পণ্য খুঁজুন"
            className="input flex-1 min-w-44 sm:w-60"
          />

          <select
            value={cat}
            onChange={(e) =>
              updatePharmacyParams({
                cat: e.target.value === ALL ? null : e.target.value,
              })
            }
            aria-label="পণ্যের ক্যাটাগরি"
            className="input w-auto shrink-0"
          >
            {cats.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => updatePharmacyParams({ cart: "1" })}
            className="hidden sm:inline-flex btn-primary shrink-0 tabular-nums ml-auto"
          >
            <ShoppingCart size={16} />
            <span>
              কার্ট ({cart.count}) · {formatTaka(cart.subtotal)}
            </span>
          </button>
        </div>
      </div>

      {bundles.length > 0 && (
        <section aria-label="আমার মাসিক বান্ডিল" className="space-y-2.5">
          <h2 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
            <Repeat size={15} className="text-brand-600" />
            <span>আমার সংরক্ষিত মাসিক ওষুধের বান্ডিল</span>
          </h2>
          {bundleError && (
            <p role="alert" className="text-xs text-rose-700">
              {bundleError}
            </p>
          )}
          <div className="flex gap-3 overflow-x-auto pb-2 -mx-3 px-3 sm:mx-0 sm:px-0">
            {bundles.map((b) => (
              <div
                key={b.id}
                className="card p-4 min-w-[16rem] shrink-0 space-y-2"
              >
                <div className="flex justify-between items-start gap-2">
                  <p className="font-bold text-slate-900 truncate">{b.name}</p>
                  <button
                    type="button"
                    onClick={() => void removeBundle(b.id)}
                    aria-label={`${b.name} বান্ডিল মুছুন`}
                    className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
                <p className="text-xs text-slate-600 tabular-nums">
                  {b.items.length}টি ওষুধ ·{" "}
                  <strong>
                    {formatTaka(
                      b.items.reduce(
                        (s, i) => s + priceOf(i.id) * i.qty,
                        0
                      )
                    )}
                  </strong>
                </p>
                <p className="text-[11px] text-slate-400">
                  {b.lastOrderedAt
                    ? `শেষ অর্ডার: ${formatDate(b.lastOrderedAt)}`
                    : "এখনো অর্ডার করা হয়নি"}
                </p>
                <div className="space-y-1.5">
                  <label
                    htmlFor={`bundle-reminder-${b.id}`}
                    className="block text-[11px] font-semibold text-slate-600"
                  >
                    মাসিক SMS রিমাইন্ডারের তারিখ
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id={`bundle-reminder-${b.id}`}
                      type="number"
                      min="1"
                      max="31"
                      placeholder="বন্ধ"
                      value={reminderDays[b.id] ?? (b.reminderDay ? String(b.reminderDay) : "")}
                      onChange={(e) =>
                        setReminderDays((current) => ({
                          ...current,
                          [b.id]: e.target.value,
                        }))
                      }
                      className="input !py-1.5 text-xs tabular-nums"
                      aria-label={`${b.name} SMS রিমাইন্ডারের তারিখ`}
                    />
                    <button
                      type="button"
                      onClick={() => void saveReminder(b)}
                      disabled={savingReminderId === b.id}
                      className="btn-secondary !py-1.5 !px-2.5 text-xs whitespace-nowrap"
                    >
                      {savingReminderId === b.id ? "সেভ হচ্ছে…" : "তারিখ সেভ"}
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    খালি রাখলে SMS বন্ধ থাকবে · সকাল ১০টা
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => orderBundle(b)}
                  className="btn-primary w-full !py-2 text-xs"
                >
                  এই মাসের বান্ডিল অর্ডার করুন
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {list.map((m) => {
          const inCart = cart.items.find((i) => i.id === m.id);
          const discountPct =
            m.mrp > 0
              ? Math.max(0, Math.round(((m.mrp - m.price) / m.mrp) * 100))
              : 0;
          return (
            <article
              key={m.id}
              className="card p-4 sm:p-5 flex flex-col justify-between hover:border-brand-500 transition"
            >
              <div>
                <div className="flex justify-between items-center text-[11px] font-bold mb-2 min-h-4">
                  {discountPct > 0 && (
                    <span className="text-emerald-700 tabular-nums">
                      {discountPct}% সাশ্রয়
                    </span>
                  )}
                </div>
                <h3 className="font-bold text-slate-900 leading-snug">
                  {m.name}
                </h3>
                <p className="text-xs text-slate-500 italic mt-0.5">
                  {m.generic}
                </p>
                <p className="text-[11px] text-slate-400">{m.company}</p>
                <p className="text-xs text-slate-600 mt-2 tabular-nums">
                  {m.unit}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 tabular-nums">
                <div className="whitespace-nowrap shrink-0">
                  <span className="text-xs text-slate-400 line-through mr-1.5">
                    {formatTaka(m.mrp)}
                  </span>
                  <span className="text-base sm:text-lg font-bold text-slate-900">
                    {formatTaka(m.price)}
                  </span>
                </div>
                {inCart ? (
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <button
                      type="button"
                      onClick={() => cart.change(m.id, -1)}
                      aria-label={`${m.name} কমান`}
                      className="w-10 h-10 rounded-lg border border-slate-300 hover:bg-slate-100 cursor-pointer"
                    >
                      -
                    </button>
                    <span className="w-5 text-center">{inCart.qty}</span>
                    <button
                      type="button"
                      onClick={() => cart.change(m.id, 1)}
                      aria-label={`${m.name} বাড়ান`}
                      className="w-10 h-10 rounded-lg bg-brand-600 text-white hover:bg-brand-700 cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => cart.add({ id: m.id })}
                    className="btn-primary !py-2 !px-3.5 text-xs whitespace-nowrap"
                  >
                    কার্টে দিন
                  </button>
                )}
              </div>
            </article>
          );
        })}

        {list.length === 0 && (
          <p className="col-span-full card p-10 text-center text-sm text-slate-500">
            এই নামে বা ক্যাটাগরিতে কোনো পণ্য পাওয়া যায়নি।
          </p>
        )}
      </div>

      <CartDrawer
        open={open}
        onClose={handleCloseCart}
        cart={cart}
        onBundleSaved={refreshBundles}
      />
    </main>
  );
}
