import { TIER_META } from "@/lib/constants";
import type { TierKey } from "@/types";

/**
 * Compact Hospital-category selector bar.
 * Explicitly constrained to a smaller centered width (max-w-md) rather than full-line width.
 */
export default function TierNav({
  tier,
  onChange,
}: {
  tier: TierKey;
  onChange: (t: TierKey) => void;
}) {
  return (
    <nav
      aria-label="হাসপাতালের ক্যাটাগরি"
      className="sticky top-16 z-30 py-1.5 bg-slate-50/90 backdrop-blur-xs"
    >
      <div
        role="tablist"
        aria-label="হাসপাতালের ধরন নির্বাচন"
        className="max-w-xs sm:max-w-md mx-auto grid grid-cols-3 gap-1 p-1 bg-white border border-slate-200/90 rounded-xl shadow-xs"
      >
        {(Object.keys(TIER_META) as TierKey[]).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tier === k}
            onClick={() => onChange(k)}
            className={`whitespace-nowrap px-2.5 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-bold cursor-pointer ${
              tier === k
                ? TIER_META[k].active
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <span className="sm:hidden">{TIER_META[k].shortLabel}</span>
            <span className="hidden sm:inline">{TIER_META[k].label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
