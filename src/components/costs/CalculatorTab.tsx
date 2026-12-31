import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Calculator,
  ChevronDown,
  ChevronUp,
  Copy,
  CheckCheck,
  BadgePercent,
  AlertTriangle,
  Stethoscope,
  ListChecks,
  RotateCcw,
  Minus,
  Plus,
} from "lucide-react";
import { DISTRICTS, TIER_META } from "@/lib/constants";
import { formatTaka } from "@/lib/utils";
import {
  collectServiceCatalog,
  defaultQuantity,
  estimateAll,
  isWithinBudget,
  summarizeEstimates,
  type Selection,
  type ServiceCatalogEntry,
} from "@/lib/estimate";
import type { Hospital, TierKey } from "@/types";

const CATEGORY_ORDER = [
  "Surgery Package",
  "Lab Test",
  "Imaging",
  "Cardiac Test",
  "Bed & Cabin",
  "Critical Care (ICU/NICU/CCU)",
  "Emergency & Others",
] as const;

const CATEGORY_LABELS: Record<string, string> = {
  "Surgery Package": "সার্জারি / অপারেশন প্যাকেজ",
  "Lab Test": "ল্যাব টেস্ট",
  Imaging: "ইমেজিং ও আল্ট্রাসনোগ্রাম",
  "Cardiac Test": "কার্ডিয়াক টেস্ট",
  "Bed & Cabin": "কেবিন / বেড / ওয়ার্ড (প্রতিদিন)",
  "Critical Care (ICU/NICU/CCU)": "ICU / NICU / CCU / HDU (প্রতিদিন)",
  "Emergency & Others": "জরুরি ও অন্যান্য",
};

interface Props {
  /** Hospitals in scope (district + tier filters already applied by the page). */
  hospitals: Hospital[];
  /** Used for district-scoped deep links; falls back to the hospital's district. */
  districtLabel: string;
}

/**
 * Hospital cost calculator: the patient picks an operation/tests/stay and gets
 * a per-hospital estimated total — itemized, budget-checkable and ranked — so
 * they can decide where treatment fits their means, not just browse prices.
 */
export default function CalculatorTab({ hospitals, districtLabel }: Props) {
  const [selection, setSelection] = useState<Selection>({});
  const [doctorFee, setDoctorFee] = useState("");
  const [budget, setBudget] = useState("");
  const [onlyWithinBudget, setOnlyWithinBudget] = useState(false);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  const catalog = useMemo(() => collectServiceCatalog(hospitals), [hospitals]);

  const grouped = useMemo(() => {
    const byCategory = new Map<string, ServiceCatalogEntry[]>();
    for (const entry of catalog) {
      const list = byCategory.get(entry.category) ?? [];
      list.push(entry);
      byCategory.set(entry.category, list);
    }
    const ordered = [...CATEGORY_ORDER] as string[];
    for (const category of byCategory.keys()) {
      if (!ordered.includes(category)) ordered.push(category);
    }
    return ordered
      .map((category) => ({
        category,
        label: CATEGORY_LABELS[category] ?? category,
        entries: byCategory.get(category) ?? [],
      }))
      .filter((group) => group.entries.length > 0);
  }, [catalog]);

  const doctorFeeValue = useMemo(() => {
    const parsed = Number(doctorFee);
    return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : 0;
  }, [doctorFee]);

  const budgetValue = useMemo(() => {
    const parsed = Number(budget);
    return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : null;
  }, [budget]);

  const selectionCount = Object.keys(selection).length;

  const estimates = useMemo(
    () =>
      selectionCount === 0
        ? []
        : estimateAll(hospitals, catalog, selection, doctorFeeValue),
    [selectionCount, hospitals, catalog, selection, doctorFeeValue]
  );

  const summary = useMemo(() => summarizeEstimates(estimates), [estimates]);

  const visibleEstimates = useMemo(
    () =>
      onlyWithinBudget && budgetValue !== null
        ? estimates.filter((estimate) =>
            isWithinBudget(estimate, budgetValue)
          )
        : estimates,
    [onlyWithinBudget, budgetValue, estimates]
  );

  const hiddenByBudget = estimates.length - visibleEstimates.length;

  useEffect(() => {
    setCopied(false);
  }, [selection, doctorFeeValue, budgetValue, districtLabel]);

  function toggleEntry(entry: ServiceCatalogEntry) {
    setSelection((prev) => {
      const next = { ...prev };
      if (next[entry.key]) {
        delete next[entry.key];
      } else {
        next[entry.key] = defaultQuantity(entry);
      }
      return next;
    });
  }

  function changeQty(key: string, delta: number) {
    setSelection((prev) => {
      const current = prev[key];
      if (!current) return prev;
      const nextQty = Math.min(99, Math.max(1, current + delta));
      return { ...prev, [key]: nextQty };
    });
  }

  function resetAll() {
    setSelection({});
    setDoctorFee("");
    setBudget("");
    setOnlyWithinBudget(false);
    setExpandedId(null);
  }

  function buildShareText(): string {
    const districtText =
      districtLabel === "all" ? "সব জেলা" : districtLabel;
    const lines = [
      `MediCostBD — আনুমানিক চিকিৎসা খরচের হিসাব (${districtText})`,
      "",
      "নির্বাচিত আইটেম:",
    ];
    for (const estimate of estimates.slice(0, 1)) {
      for (const line of estimate.lines) {
        lines.push(`• ${line.name} × ${line.qty}`);
      }
    }
    if (doctorFeeValue > 0) {
      lines.push(`• ডাক্তার ভিজিট — ${formatTaka(doctorFeeValue)}`);
    }
    lines.push("", "হাসপাতালভিত্তিক আনুমানিক মূল্য:");
    for (const estimate of estimates) {
      const priceText = estimate.complete
        ? formatTaka(estimate.total)
        : `${formatTaka(estimate.total)} (আংশিক — কিছু মূল্য নেই)`;
      lines.push(`• ${estimate.hospital.name}: ${priceText}`);
    }
    lines.push(
      "",
      "এটি আনুমানিক হিসাব; প্রকৃত খরচ হাসপাতাল অনুযায়ী পরিবর্তিত হতে পারে।"
    );
    return lines.join("\n");
  }

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(buildShareText());
      setCopied(true);
    } catch {
      // Clipboard unavailable (permissions/insecure context) — stay silent.
    }
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Step 1: what to price */}
      <div className="card p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-brand-600 text-white grid place-items-center text-[11px] font-extrabold">১</span>
            কীসের খরচ হিসাব করতে চান?
            <span className="text-[11px] font-semibold text-slate-500">
              (অপারেশন, টেস্ট, কেবিন — যেকোনোটি বা মিলিয়ে)
            </span>
          </h3>
          {selectionCount > 0 && (
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-rose-700 border border-slate-200 hover:border-rose-200 rounded-lg px-2.5 py-1.5 transition cursor-pointer"
            >
              <RotateCcw size={13} aria-hidden="true" />
              সব মুছুন
            </button>
          )}
        </div>

        {grouped.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 text-center">
            এই এলাকার হাসপাতালগুলোর কোনো সার্ভিস তালিকা পাওয়া যায়নি।
          </p>
        ) : (
          <div className="space-y-3">
            {grouped.map((group) => (
              <fieldset key={group.category}>
                <legend className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1.5">
                  {group.label}
                </legend>
                <ul className="grid gap-1.5 sm:grid-cols-2">
                  {group.entries.map((entry) => {
                    const qty = selection[entry.key];
                    const checked = Boolean(qty);
                    const isPerDay = entry.unit.includes("প্রতিদিন");
                    return (
                      <li
                        key={entry.key}
                        className={`rounded-xl border transition ${
                          checked
                            ? "border-brand-400 bg-brand-50/60"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-center gap-2 px-2.5 py-2">
                          <input
                            id={`calc-${entry.key}`}
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleEntry(entry)}
                            className="h-4 w-4 shrink-0 accent-brand-600 cursor-pointer"
                          />
                          <label
                            htmlFor={`calc-${entry.key}`}
                            className="min-w-0 flex-1 cursor-pointer"
                          >
                            <span className="block text-xs font-semibold text-slate-800 leading-snug">
                              {entry.name}
                            </span>
                            <span className="block text-[10px] text-slate-500 tabular-nums mt-0.5">
                              {entry.unit} · {entry.offering}টি হাসপাতালে ·{" "}
                              {entry.minPrice === entry.maxPrice
                                ? formatTaka(entry.minPrice)
                                : `${formatTaka(entry.minPrice)} – ${formatTaka(entry.maxPrice)}`}
                            </span>
                          </label>
                          {checked && (
                            <div
                              className="flex items-center gap-1 shrink-0"
                              aria-label={isPerDay ? "দিন সংখ্যা" : "পরিমাণ"}
                            >
                              <button
                                type="button"
                                onClick={() => changeQty(entry.key, -1)}
                                aria-label="কমান"
                                className="w-10 h-10 grid place-items-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer"
                              >
                                <Minus size={12} />
                              </button>
                              <span className="w-6 text-center text-xs font-bold tabular-nums text-slate-800">
                                {qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => changeQty(entry.key, 1)}
                                aria-label="বাড়ান"
                                className="w-10 h-10 grid place-items-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer"
                              >
                                <Plus size={12} />
                              </button>
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </fieldset>
            ))}
          </div>
        )}
      </div>

      {/* Step 2: optional doctor fee + budget */}
      <div className="card p-4 sm:p-5 grid gap-4 sm:grid-cols-2">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2 mb-2">
            <span className="w-6 h-6 rounded-lg bg-brand-600 text-white grid place-items-center text-[11px] font-extrabold">২</span>
            ডাক্তার ভিজিট ও বাজেট (ঐচ্ছিক)
          </h3>
          <label
            htmlFor="doctor-fee"
            className="block text-[11px] font-semibold text-slate-500 mb-1"
          >
            ডাক্তার ভিজিট ফি (ঐচ্ছিক)
          </label>
          <div className="flex items-center gap-2 border border-slate-200 rounded-xl px-3 focus-within:ring-2 focus-within:ring-brand-500">
            <span className="text-sm font-bold text-slate-400">৳</span>
            <input
              id="doctor-fee"
              type="number"
              min={0}
              inputMode="numeric"
              value={doctorFee}
              onChange={(event) => setDoctorFee(event.target.value)}
              placeholder="যেমন: 500"
              className="w-full py-2.5 outline-none text-sm tabular-nums bg-transparent"
            />
          </div>
          <label
            htmlFor="budget"
            className="block text-[11px] font-semibold text-slate-500 mt-3 mb-1"
          >
            আপনার সর্বোচ্চ বাজেট
          </label>
          <div className="flex items-center gap-2 border border-slate-200 rounded-xl px-3 focus-within:ring-2 focus-within:ring-brand-500">
            <span className="text-sm font-bold text-slate-400">৳</span>
            <input
              id="budget"
              type="number"
              min={0}
              inputMode="numeric"
              value={budget}
              onChange={(event) => setBudget(event.target.value)}
              placeholder="যেমন: 50000"
              className="w-full py-2.5 outline-none text-sm tabular-nums bg-transparent"
            />
          </div>
          {budgetValue !== null && (
            <label className="mt-2 inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={onlyWithinBudget}
                onChange={(event) => setOnlyWithinBudget(event.target.checked)}
                className="h-4 w-4 accent-brand-600 cursor-pointer"
              />
              শুধু বাজেটের মধ্যে থাকা হাসপাতালগুলো দেখান
            </label>
          )}
        </div>

        <div className="rounded-2xl border border-brand-200 bg-brand-50/60 p-4 flex flex-col justify-center gap-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wide text-brand-800">
            হিসাবের পদ্ধতি
          </p>
          <p className="text-xs text-slate-700 leading-relaxed">
            প্রতিটি হাসপাতালের প্রকাশিত সার্ভিস রেট অনুযায়ী আলাদা হিসাব করা
            হয় — একই অপারেশন, একই টেস্ট, কিন্তু হাসপাতাল ভেদে ভিন্ন মূল্য। যে
            হাসপাতাল কোনো আইটেমের মূল্য দেয়নি, তাকে &quot;আংশিক&quot; হিসেবে
            চিহ্নিত করা হয় — কখনোই আন্দাজ মূল্য যোগ করা হয় না।
          </p>
          <p className="text-[11px] text-slate-500 leading-snug">
            ওষুধ, পথ্য, বিশেষ ডিভাইস ও ভর্তির মেয়াদ বাড়ানোর মতো উপাদান
            অন্তর্ভুক্ত নয়।
          </p>
        </div>
      </div>

      {/* Step 3: results */}
      {selectionCount === 0 ? (
        <div className="card p-8 text-center space-y-2">
          <Calculator size={30} className="mx-auto text-slate-300" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-600">
            উপর থেকে অপারেশন, টেস্ট বা কেবিন নির্বাচন করুন — প্রতিটি
            হাসপাতালের আনুমানিক মোট খরচ এখানে হিসাব করে দেখানো হবে।
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Summary strip */}
          {summary.cheapest && (
            <div className="card p-3.5 sm:p-4 bg-gradient-to-br from-emerald-50 to-teal-50 border-emerald-200">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm tabular-nums">
                  <span className="inline-flex items-center gap-1.5 text-emerald-900 font-bold">
                    <BadgePercent size={16} className="text-emerald-600" />
                    সর্বনিম্ন: {summary.cheapest.hospital.name} —{" "}
                    {formatTaka(summary.cheapest.total)}
                  </span>
                  {summary.averageTotal !== null && (
                    <span className="text-slate-700 font-semibold">
                      গড়: <strong>{formatTaka(summary.averageTotal)}</strong>
                    </span>
                  )}
                  {summary.spread !== null && summary.spread > 0 && (
                    <span className="text-rose-800 font-semibold">
                      সর্বোচ্চ-সর্বনিম্ন পার্থক্য:{" "}
                      <strong>{formatTaka(summary.spread)}</strong>
                      <span className="hidden sm:inline text-slate-500 font-normal">
                        {" "}(সঠিক হাসপাতাল বাছাই সাশ্রয়ের সুযোগ)
                      </span>
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={copySummary}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-800 bg-white border border-brand-300 hover:bg-brand-50 rounded-lg px-3 py-2 transition cursor-pointer shrink-0"
                >
                  {copied ? (
                    <>
                      <CheckCheck size={13} aria-hidden="true" /> কপি হয়েছে
                    </>
                  ) : (
                    <>
                      <Copy size={13} aria-hidden="true" /> হিসাব কপি করুন
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {onlyWithinBudget && budgetValue !== null && hiddenByBudget > 0 && (
            <p className="text-xs text-slate-500 text-center">
              বাজেটের বাইরে বা আংশিক-তথ্য থাকা {hiddenByBudget}টি হাসপাতাল লুকানো হয়েছে।
            </p>
          )}

          {visibleEstimates.length === 0 ? (
            <div className="card p-6 text-center space-y-1.5">
              <AlertTriangle size={22} className="mx-auto text-amber-500" aria-hidden="true" />
              <p className="text-sm font-semibold text-slate-700">
                বাজেটের মধ্যে কোনো হাসপাতাল নেই
              </p>
              <p className="text-xs text-slate-500">
                বাজেট বাড়ানো বা কিছু আইটেম বাদ দিয়ে আবার দেখুন।
              </p>
            </div>
          ) : (
            visibleEstimates.map((estimate, index) => {
              const { hospital } = estimate;
              const tierMeta = TIER_META[hospital.tier as TierKey];
              const district = DISTRICTS.includes(hospital.dist)
                ? hospital.dist
                : "ঢাকা";
              const isCheapest =
                summary.cheapest?.hospital.id === hospital.id &&
                estimate.complete;
              const overBudget =
                budgetValue !== null &&
                estimate.complete &&
                estimate.total > budgetValue
                  ? estimate.total - budgetValue
                  : null;
              const expanded = expandedId === hospital.id;
              return (
                <article
                  key={hospital.id}
                  className={`card p-4 sm:p-5 space-y-3 ${
                    isCheapest ? "ring-2 ring-emerald-500 border-emerald-300" : ""
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-extrabold text-slate-400 tabular-nums">
                          #{index + 1}
                        </span>
                        <h4 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                          {hospital.name}
                        </h4>
                        <span className="text-[10px] font-bold bg-slate-100 text-slate-600 rounded-md px-1.5 py-0.5">
                          {tierMeta?.shortLabel ?? hospital.type}
                        </span>
                        {isCheapest && (
                          <span className="text-[10px] font-bold bg-emerald-600 text-white rounded-md px-1.5 py-0.5">
                            সবচেয়ে কম খরচ
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {hospital.dist} · {hospital.type}
                        {hospital.phone ? ` · ${hospital.phone}` : ""}
                      </p>
                      {budgetValue !== null && (
                        <p
                          className={`text-[11px] font-bold inline-flex items-center gap-1 ${
                            estimate.complete && estimate.total <= budgetValue
                              ? "text-emerald-700"
                              : "text-slate-500"
                          }`}
                        >
                          {estimate.complete
                            ? estimate.total <= budgetValue
                              ? "বাজেটের মধ্যে"
                              : `বাজেটের বাইরে (${formatTaka(overBudget ?? 0)} বেশি)`
                            : "আংশিক তথ্য — বাজেটের সাথে মেলাতে পারিনি"}
                        </p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[10px] text-slate-500 font-semibold">
                        আনুমানিক মোট খরচ
                      </p>
                      <p className="text-xl sm:text-2xl font-extrabold text-brand-700 tabular-nums leading-none">
                        {formatTaka(estimate.total)}
                      </p>
                      {!estimate.complete && (
                        <p className="text-[10px] font-semibold text-amber-700 mt-1 max-w-[10rem] ml-auto">
                          আংশিক — {estimate.missing.length}টি আইটেমের মূল্য নেই
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedId((current) =>
                          current === hospital.id ? null : hospital.id
                        )
                      }
                      aria-expanded={expanded}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg px-3 py-2 transition cursor-pointer"
                    >
                      <ListChecks size={13} aria-hidden="true" />
                      খরচের বিস্তারিত বিভাজন
                      {expanded ? (
                        <ChevronUp size={13} aria-hidden="true" />
                      ) : (
                        <ChevronDown size={13} aria-hidden="true" />
                      )}
                    </button>
                    <Link
                      to={`/?mode=manual&view=doctors&dist=${encodeURIComponent(
                        district
                      )}&tier=${hospital.tier}&hospId=${hospital.id}`}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-800 border border-brand-200 bg-brand-50 hover:bg-brand-100 rounded-lg px-3 py-2 transition"
                    >
                      <Stethoscope size={13} aria-hidden="true" />
                      এই হাসপাতালের ডাক্তার দেখুন
                    </Link>
                    <Link
                      to={`/?mode=manual&view=costs&dist=${encodeURIComponent(
                        district
                      )}&tier=${hospital.tier}&hospId=${hospital.id}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 border border-slate-200 hover:bg-slate-50 rounded-lg px-3 py-2 transition"
                    >
                      পূর্ণ খরচ তালিকা
                    </Link>
                  </div>

                  {expanded && (
                    <div className="rounded-xl border border-slate-200 overflow-x-auto">
                      <table className="w-full min-w-[18rem] text-xs">
                        <caption className="sr-only">
                          {hospital.name}-এর আনুমানিক খরচের বিভাজন
                        </caption>
                        <thead className="bg-slate-100/80 text-slate-600">
                          <tr>
                            <th className="text-left p-2.5 font-bold">আইটেম</th>
                            <th className="text-center p-2.5 font-bold">পরিমাণ</th>
                            <th className="text-right p-2.5 font-bold">মূল্য</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 tabular-nums">
                          {estimate.lines.map((line) => (
                            <tr key={line.key}>
                              <td className="p-2.5 text-slate-800">
                                {line.name}
                                <span className="block text-[10px] text-slate-400">
                                  {line.unit}
                                </span>
                              </td>
                              <td className="p-2.5 text-center text-slate-700">
                                × {line.qty}
                                {line.unitPrice !== null && (
                                  <span className="block text-[10px] text-slate-400">
                                    @ {formatTaka(line.unitPrice)}
                                  </span>
                                )}
                              </td>
                              <td className="p-2.5 text-right font-semibold text-slate-900">
                                {line.lineTotal !== null ? (
                                  formatTaka(line.lineTotal)
                                ) : (
                                  <span className="text-amber-700 font-semibold">
                                    মূল্য নেই
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                          {estimate.doctorFee > 0 && (
                            <tr>
                              <td className="p-2.5 text-slate-800">
                                ডাক্তার ভিজিট ফি
                              </td>
                              <td className="p-2.5 text-center text-slate-700">× 1</td>
                              <td className="p-2.5 text-right font-semibold text-slate-900">
                                {formatTaka(estimate.doctorFee)}
                              </td>
                            </tr>
                          )}
                          <tr className="bg-slate-50">
                            <td
                              colSpan={2}
                              className="p-2.5 font-bold text-slate-900"
                            >
                              আনুমানিক মোট
                              {!estimate.complete && (
                                <span className="block text-[10px] font-semibold text-amber-700">
                                  {estimate.missing.join(", ")} — মূল্য তালিকায় নেই
                                </span>
                              )}
                            </td>
                            <td className="p-2.5 text-right font-extrabold text-brand-800">
                              {formatTaka(estimate.total)}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
