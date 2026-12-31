import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Search, GitCompareArrows, Building2, ChevronRight, X } from "lucide-react";
import { TIER_META } from "@/lib/constants";
import { formatTaka } from "@/lib/utils";
import {
  collectServiceCatalog,
  compareServiceAcrossHospitals,
} from "@/lib/estimate";
import type { Hospital, TierKey } from "@/types";

const CATEGORY_LABELS: Record<string, string> = {
  all: "সব ক্যাটাগরি",
  "Surgery Package": "সার্জারি প্যাকেজ",
  "Lab Test": "ল্যাব টেস্ট",
  Imaging: "ইমেজিং",
  "Cardiac Test": "কার্ডিয়াক",
  "Bed & Cabin": "কেবিন / বেড",
  "Critical Care (ICU/NICU/CCU)": "ICU / NICU",
  "Emergency & Others": "জরুরি",
};

interface Props {
  hospitals: Hospital[];
}

/**
 * "একই অপারেশন/টেস্ট — কোন হাসপাতালে কত": pick any service, see every
 * hospital listing it ranked by price, cheapest first, with the surplus over
 * the cheapest option spelled out per row.
 */
export default function ServiceCompareTab({ hospitals }: Props) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const catalog = useMemo(() => collectServiceCatalog(hospitals), [hospitals]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.filter(
      (entry) =>
        (category === "all" || entry.category === category) &&
        (!q ||
          entry.name.toLowerCase().includes(q) ||
          entry.category.toLowerCase().includes(q) ||
          (CATEGORY_LABELS[entry.category] ?? "").toLowerCase().includes(q))
    );
  }, [catalog, query, category]);

  // Default-select the most consequential item (first surgery package) so the
  // comparison is immediately meaningful.
  useEffect(() => {
    if (selectedKey && catalog.some((entry) => entry.key === selectedKey)) {
      return;
    }
    const firstSurgery = catalog.find(
      (entry) => entry.category === "Surgery Package"
    );
    setSelectedKey(firstSurgery?.key ?? catalog[0]?.key ?? null);
  }, [catalog, selectedKey]);

  const selected = useMemo(
    () => catalog.find((entry) => entry.key === selectedKey) ?? null,
    [catalog, selectedKey]
  );

  const rows = useMemo(
    () =>
      selected
        ? compareServiceAcrossHospitals(hospitals, selected.key)
        : [],
    [hospitals, selected]
  );

  const cheapest = rows[0]?.price ?? null;

  useEffect(() => {
    listRef.current
      ?.querySelector(`[data-key="${CSS.escape(selectedKey ?? "")}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [selectedKey]);

  if (catalog.length === 0) {
    return (
      <p className="card p-8 text-center text-sm text-slate-500">
        এই এলাকার হাসপাতালগুলোর কোনো সার্ভিস তালিকা পাওয়া যায়নি।
      </p>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      {/* Service picker */}
      <div className="card p-3.5 sm:p-4 space-y-2.5 flex flex-col max-h-[45vh] lg:max-h-[70vh]">
        <div className="flex items-center gap-2">
          <GitCompareArrows size={17} className="text-brand-600 shrink-0" aria-hidden="true" />
          <h3 className="text-sm font-bold text-slate-900">
            কোন সার্ভিসটি তুলনা করবেন?
          </h3>
        </div>
        <div className="flex items-center gap-2 border border-slate-200 rounded-xl px-3 focus-within:ring-2 focus-within:ring-brand-500">
          <Search size={15} className="text-slate-400 shrink-0" aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="সার্জারি, টেস্ট, কেবিন… খুঁজুন"
            aria-label="সার্ভিস খুঁজুন"
            className="w-full py-2 outline-none text-sm bg-transparent"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="অনুসন্ধান মুছুন"
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X size={15} />
            </button>
          )}
        </div>
        <div
          role="tablist"
          aria-label="ক্যাটাগরি ফিল্টার"
          className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1"
        >
          {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={category === key}
              onClick={() => setCategory(key)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap border transition cursor-pointer ${
                category === key
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <ul
          ref={listRef}
          className="overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl flex-1 min-h-0"
        >
          {filtered.length === 0 ? (
            <li className="p-4 text-center text-xs text-slate-500">
              কোনো সার্ভিস মেলেনি।
            </li>
          ) : (
            filtered.map((entry) => {
              const active = entry.key === selectedKey;
              return (
                <li key={entry.key}>
                  <button
                    type="button"
                    data-key={entry.key}
                    onClick={() => setSelectedKey(entry.key)}
                    aria-pressed={active}
                    className={`w-full text-left px-3 py-2.5 transition cursor-pointer ${
                      active ? "bg-brand-50 border-l-2 border-brand-600" : "hover:bg-slate-50"
                    }`}
                  >
                    <span className="block text-xs font-semibold text-slate-900 leading-snug">
                      {entry.name}
                    </span>
                    <span className="block text-[10px] text-slate-500 tabular-nums mt-0.5">
                      {entry.offering}টি হাসপাতালে · {formatTaka(entry.minPrice)}
                      {entry.minPrice !== entry.maxPrice &&
                        ` – ${formatTaka(entry.maxPrice)}`}
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>

      {/* Ranked comparison */}
      <div className="card p-4 sm:p-5 space-y-3">
        {!selected ? (
          <p className="text-sm text-slate-500 text-center py-8">
            তালিকা থেকে একটি সার্ভিস বেছে নিন।
          </p>
        ) : (
          <>
            <div className="border-b border-slate-100 pb-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                একই সেবার হাসপাতাল-ভেদে মূল্য
              </p>
              <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                {selected.name}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {CATEGORY_LABELS[selected.category] ?? selected.category} ·{" "}
                {selected.unit} · {rows.length}টি হাসপাতালে পাওয়া যায়
              </p>
            </div>

            {rows.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-6">
                এই এলাকার কোনো হাসপাতাল এই সার্ভিসটি দেয়নি।
              </p>
            ) : (
              <ol className="divide-y divide-slate-100">
                {rows.map((row, index) => {
                  const tierMeta = TIER_META[row.hospital.tier as TierKey];
                  const isCheapest = cheapest !== null && row.price === cheapest;
                  return (
                    <li
                      key={row.hospital.id}
                      className={`py-2.5 flex flex-wrap items-center gap-3 ${
                        isCheapest ? "bg-emerald-50/60 -mx-2 px-2 rounded-xl" : ""
                      }`}
                    >
                      <span className="w-6 h-6 rounded-lg bg-slate-100 text-slate-500 grid place-items-center text-[10px] font-extrabold tabular-nums shrink-0">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <Link
                          to={`/?mode=manual&view=costs&dist=${encodeURIComponent(
                            row.hospital.dist
                          )}&tier=${row.hospital.tier}&hospId=${row.hospital.id}`}
                          className="text-xs sm:text-sm font-bold text-slate-900 hover:text-brand-800 inline-flex items-start gap-1 leading-snug"
                        >
                          <span>{row.hospital.name}</span>
                          <ChevronRight size={12} className="mt-1 shrink-0 text-slate-400" aria-hidden="true" />
                        </Link>
                        <span className="block text-[10px] text-slate-500 mt-0.5">
                          {row.hospital.dist} ·{" "}
                          {tierMeta?.shortLabel ?? row.hospital.type}
                          {isCheapest && (
                            <span className="ml-1.5 font-bold text-emerald-700">
                              · সবচেয়ে কম
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="flex items-baseline justify-end gap-1.5 text-sm sm:text-base font-extrabold text-brand-800 tabular-nums">
                          {formatTaka(row.price)}
                          {row.discountPercent ? (
                            <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-800 align-middle">
                              {row.discountPercent}% ছাড়
                            </span>
                          ) : null}
                        </p>
                        {row.extraVsCheapest > 0 && (
                          <p className="text-[10px] font-semibold text-rose-700 tabular-nums">
                            {formatTaka(row.extraVsCheapest)} বেশি
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}

            {rows.length > 1 && cheapest !== null && (
              <p className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200/70 rounded-xl px-3 py-2">
                <Building2 size={12} className="inline-block mr-1 text-slate-400" aria-hidden="true" />
                সবচেয়ে কম ও সবচেয়ে বেশি মূল্যের মধ্যে পার্থক্য{" "}
                <strong className="tabular-nums">
                  {formatTaka(
                    rows[rows.length - 1].price - cheapest
                  )}
                </strong>
                — একই অপারেশন সাশ্রয়ী হাসপাতালে করলে এই পরিমাণ বাঁচে।
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
