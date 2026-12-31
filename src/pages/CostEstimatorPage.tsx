import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Calculator,
  BedDouble,
  GitCompareArrows,
  Stethoscope,
  Building2,
} from "lucide-react";
import { DISTRICTS, DISCLAIMERS } from "@/lib/constants";
import { useCatalogData } from "@/hooks/useCatalogData";
import MedicalDisclaimer from "@/components/common/MedicalDisclaimer";
import CalculatorTab from "@/components/costs/CalculatorTab";
import BedIcuCompareTab from "@/components/costs/BedIcuCompareTab";
import ServiceCompareTab from "@/components/costs/ServiceCompareTab";
import DiseaseCostTab from "@/components/costs/DiseaseCostTab";
import type { TierKey } from "@/types";

const TABS = [
  ["calc", "মোট খরচ ক্যালকুলেটর", Calculator],
  ["bed", "কেবিন ও ICU তুলনা", BedDouble],
  ["service", "অপারেশন ও টেস্ট তুলনা", GitCompareArrows],
  ["disease", "রোগ অনুযায়ী খরচ", Stethoscope],
] as const;

type TabKey = (typeof TABS)[number][0];

const TIER_FILTERS: [TierKey | "all", string][] = [
  ["all", "সব হাসপাতাল"],
  ["gov", "সরকারি"],
  ["mid", "প্রাইভেট"],
  ["prem", "কর্পোরেট"],
];

/**
 * MediCostBD's decision-support hub: instead of merely showing treatment
 * prices, it helps a patient see the same treatment priced across competing
 * hospitals, filter by their own budget and pick where to go.
 */
export default function CostEstimatorPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { hospitals, knowledgeBase } = useCatalogData();

  const rawTab = searchParams.get("tab");
  const tab: TabKey = TABS.some(([key]) => key === rawTab)
    ? (rawTab as TabKey)
    : "calc";

  const rawDist = searchParams.get("dist");
  const district: string =
    rawDist === "all" || (rawDist && (DISTRICTS as readonly string[]).includes(rawDist))
      ? rawDist
      : DISTRICTS[0];

  const rawTier = searchParams.get("tier");
  const tierFilter: TierKey | "all" =
    rawTier === "gov" || rawTier === "mid" || rawTier === "prem"
      ? rawTier
      : "all";

  const scopedHospitals = useMemo(
    () =>
      hospitals.filter(
        (hospital) =>
          (district === "all" || hospital.dist === district) &&
          (tierFilter === "all" || hospital.tier === tierFilter)
      ),
    [hospitals, district, tierFilter]
  );

  function updateParams(
    patch: Record<string, string | null | undefined>
  ) {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(patch)) {
      if (value === null || value === undefined || value === "") {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    }
    setSearchParams(next, { replace: true });
  }

  return (
    <main className="max-w-6xl mx-auto px-3 sm:px-4 py-5 sm:py-7 space-y-4 sm:space-y-5">
      {/* Hero */}
      <section className="text-center space-y-1.5">
        <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-wide text-brand-800 bg-brand-50 border border-brand-200 rounded-full px-3 py-1">
          MediCostBD-এর বিশেষ সুবিধা
        </span>
        <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-slate-900 text-balance leading-tight">
          ভর্তি হওয়ার আগেই জানুন —<br className="hidden sm:block" /> একই চিকিৎসা, কোন
          হাসপাতালে কত খরচ
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 max-w-2xl mx-auto">
          টেস্ট, অপারেশন, কেবিন, ICU — প্রতিটি হাসপাতালের নিজস্ব মূল্যতালিকা এক
          জায়গায়। নিজের বাজেট ঠিক করে বেছে নিন সবচেয়ে ভালো সিদ্ধান্তটি।
        </p>
      </section>

      {/* Shared filters */}
      <div className="card p-3 sm:p-4 flex flex-col md:flex-row md:items-center gap-3">
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 shrink-0">
          <Building2 size={15} className="text-brand-600" aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">জেলা</span>
          <select
            value={district}
            onChange={(event) => updateParams({ dist: event.target.value })}
            className="input !py-2 !text-xs w-auto"
            aria-label="জেলা ফিল্টার"
          >
            {DISTRICTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
            <option value="all">সব জেলা</option>
          </select>
        </label>

        <div
          role="group"
          aria-label="হাসপাতালের ধরন"
          className="flex items-center gap-1.5 overflow-x-auto"
        >
          {TIER_FILTERS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={tierFilter === key}
              onClick={() =>
                updateParams({ tier: key === "all" ? null : key })
              }
              className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition cursor-pointer ${
                tierFilter === key
                  ? "bg-brand-600 text-white border-brand-600"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <p className="text-[11px] text-slate-500 md:ml-auto tabular-nums">
          <strong className="text-slate-700">{scopedHospitals.length}টি</strong>{" "}
          হাসপাতাল দেখানো হচ্ছে
        </p>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="খরচ তুলনা টুলস"
        className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-3 px-3 sm:mx-0 sm:px-0"
      >
        {TABS.map(([key, label, Icon]) => {
          const active = tab === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => updateParams({ tab: key === "calc" ? null : key })}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap border transition cursor-pointer ${
                active
                  ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                  : "bg-white text-slate-600 border-slate-200 hover:text-slate-900 hover:bg-slate-100"
              }`}
            >
              <Icon size={15} aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>

      {tab === "calc" && (
        <CalculatorTab hospitals={scopedHospitals} districtLabel={district} />
      )}
      {tab === "bed" && <BedIcuCompareTab hospitals={scopedHospitals} />}
      {tab === "service" && <ServiceCompareTab hospitals={scopedHospitals} />}
      {tab === "disease" && (
        <DiseaseCostTab knowledgeBase={knowledgeBase} district={district} />
      )}

      <MedicalDisclaimer
        variant="cost"
        text={DISCLAIMERS.costEstimate}
        compact
      />
    </main>
  );
}
