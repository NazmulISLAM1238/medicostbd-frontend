import { Link } from "react-router-dom";
import { Stethoscope, Sparkles, FlaskConical } from "lucide-react";
import { DISTRICTS, TIER_META } from "@/lib/constants";
import type { Symptom, TierKey } from "@/types";

const TIERS: TierKey[] = ["gov", "mid", "prem"];

interface Props {
  knowledgeBase: Record<string, Symptom>;
  district: string;
}

/**
 * Disease-wise treatment cost: what the symptom flow knows, presented as a
 * side-by-side gov/private/corporate estimate per condition, with a deep link
 * into the AI analyzer for the full breakdown.
 */
export default function DiseaseCostTab({ knowledgeBase, district }: Props) {
  const entries = Object.entries(knowledgeBase);
  // The AI analyzer only understands real district names.
  const aiDistrict = (DISTRICTS as readonly string[]).includes(district)
    ? district
    : DISTRICTS[0];

  if (entries.length === 0) {
    return (
      <p className="card p-8 text-center text-sm text-slate-500">
        কোনো রোগ-সম্পর্কিত খরচের তথ্য এখনো প্রকাশিত হয়নি।
      </p>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {entries.map(([key, symptom]) => (
        <article
          key={key}
          className="card p-4 sm:p-5 flex flex-col gap-3"
        >
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
              রোগ অনুযায়ী প্রাথমিক চিকিৎসার খরচ
            </p>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
              {symptom.condition}
            </h3>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-brand-800 bg-brand-50 border border-brand-200/70 rounded-md px-2 py-0.5">
              <Stethoscope size={11} aria-hidden="true" />
              {symptom.dept}
            </p>
          </div>

          {symptom.tests.length > 0 && (
            <div>
              <p className="text-[11px] font-bold text-slate-500 flex items-center gap-1 mb-1">
                <FlaskConical size={11} aria-hidden="true" />
                সম্ভাব্য প্রয়োজনীয় পরীক্ষা
              </p>
              <div className="flex flex-wrap gap-1">
                {symptom.tests.map((test) => (
                  <span
                    key={test}
                    className="text-[11px] font-semibold bg-slate-100 text-slate-600 rounded-md px-2 py-0.5"
                  >
                    {test}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-1.5 text-center tabular-nums">
            {TIERS.map((tier) => {
              const cost = symptom.costs[tier];
              const meta = TIER_META[tier];
              return (
                <div
                  key={tier}
                  className={`rounded-xl border px-2 py-2 ${meta.panel}`}
                >
                  <p className={`text-[11px] font-bold ${meta.badgeText}`}>
                    {meta.shortLabel}
                  </p>
                  <p className="text-xs sm:text-sm font-extrabold text-slate-900 mt-0.5 leading-tight">
                    {cost.total}
                  </p>
                  <p className="text-[10px] text-slate-500 mt-1 leading-snug">
                    ডাক্তার: {cost.doc}
                    <br />
                    টেস্ট: {cost.test}
                  </p>
                </div>
              );
            })}
          </div>

          <Link
            to={`/?analyzed=1&symptom=${encodeURIComponent(
              key
            )}&dist=${encodeURIComponent(aiDistrict)}`}
            className="btn-primary mt-auto text-xs"
          >
            <Sparkles size={14} aria-hidden="true" />
            এই লক্ষণটি AI দিয়ে বিস্তারিত বিশ্লেষণ করুন
          </Link>
        </article>
      ))}
    </div>
  );
}
