import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BedDouble, ArrowDownWideNarrow, Phone, ChevronRight } from "lucide-react";
import { TIER_META } from "@/lib/constants";
import { formatTaka } from "@/lib/utils";
import { getBedRates, type BedRates } from "@/lib/estimate";
import type { Hospital, TierKey } from "@/types";

type SortKey = keyof BedRates;

const COLUMNS: { key: SortKey; label: string; hint: string }[] = [
  { key: "ward", label: "ওয়ার্ড / বেড", hint: "সাধারণ বেড, প্রতিদিন" },
  { key: "cabin", label: "কেবিন", hint: "সিঙ্গেল এসি কেবিন, প্রতিদিন" },
  { key: "deluxeCabin", label: "ডিলাক্স / ভিআইপি", hint: "প্রতিদিন" },
  { key: "icu", label: "ICU", hint: "প্রতিদিন" },
  { key: "nicu", label: "NICU", hint: "নবজাতক, প্রতিদিন" },
  { key: "ccu", label: "CCU", hint: "কার্ডিয়াক, প্রতিদিন" },
  { key: "hdu", label: "HDU", hint: "হাই ডিপেন্ডেন্সি, প্রতিদিন" },
];

interface Props {
  hospitals: Hospital[];
}

/**
 * Side-by-side bed/critical-care day-rate comparison across every hospital in
 * scope. Rates come from each hospital's own published rate (structured fields
 * or, failing that, their listed daily services); hospitals with no data show
 * a dash — never an invented price.
 */
export default function BedIcuCompareTab({ hospitals }: Props) {
  const [sortKey, setSortKey] = useState<SortKey>("cabin");

  const rows = useMemo(
    () =>
      hospitals.map((hospital) => ({
        hospital,
        rates: getBedRates(hospital),
      })),
    [hospitals]
  );

  const best = useMemo(() => {
    const result = {} as Record<SortKey, number | null>;
    for (const column of COLUMNS) {
      const prices = rows
        .map((row) => row.rates[column.key])
        .filter((price): price is number => price !== null);
      result[column.key] = prices.length > 0 ? Math.min(...prices) : null;
    }
    return result;
  }, [rows]);

  const sorted = useMemo(
    () =>
      [...rows].sort((a, b) => {
        const aPrice = a.rates[sortKey];
        const bPrice = b.rates[sortKey];
        if (aPrice === null && bPrice === null) return 0;
        if (aPrice === null) return 1;
        if (bPrice === null) return -1;
        return aPrice - bPrice;
      }),
    [rows, sortKey]
  );

  const sortLabel = COLUMNS.find((column) => column.key === sortKey)?.label;

  if (hospitals.length === 0) {
    return (
      <p className="card p-8 text-center text-sm text-slate-500">
        এই জেলা/ক্যাটাগরিতে কোনো হাসপাতাল তালিকাভুক্ত নেই।
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="card p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs sm:text-sm text-slate-700 flex items-center gap-2">
          <BedDouble size={16} className="text-brand-600 shrink-0" aria-hidden="true" />
          <span>
            <strong>{hospitals.length}টি হাসপাতালের</strong> বেড/কেবিন ও ক্রিটিক্যাল
            কেয়ারের দৈনিক ভাড়া — সাশ্রয়ী হার সবুজ রঙে চিহ্নিত।
          </span>
        </p>
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
          <ArrowDownWideNarrow size={14} className="text-slate-400" aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">সর্ট:</span>
          <select
            value={sortKey}
            onChange={(event) => setSortKey(event.target.value as SortKey)}
            className="input !py-1.5 !text-xs !w-auto"
            aria-label="কোন হার অনুযায়ী সাজান"
          >
            {COLUMNS.map((column) => (
              <option key={column.key} value={column.key}>
                {column.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div
        role="region"
        aria-label="কেবিন ও ICU ভাড়ার তুলনামূলক তালিকা"
        tabIndex={0}
        className="card overflow-hidden focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm tabular-nums text-left">
            <thead className="bg-slate-100/90 text-[11px] sm:text-xs text-slate-600 border-b border-slate-200">
              <tr>
                <th className="p-3 font-bold min-w-[11rem]">হাসপাতাল</th>
                {COLUMNS.map((column) => (
                  <th
                    key={column.key}
                    className="p-3 font-bold text-right whitespace-nowrap min-w-[5.5rem]"
                    title={column.hint}
                  >
                    <button
                      type="button"
                      onClick={() => setSortKey(column.key)}
                      aria-pressed={sortKey === column.key}
                      className={`inline-flex items-center gap-1 cursor-pointer hover:text-brand-800 ${
                        sortKey === column.key ? "text-brand-800 underline underline-offset-2" : ""
                      }`}
                    >
                      {column.label}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sorted.map(({ hospital, rates }) => (
                <tr key={hospital.id} className="hover:bg-slate-50/80 transition">
                  <td className="p-3">
                    <Link
                      to={`/?mode=manual&view=costs&dist=${encodeURIComponent(
                        hospital.dist
                      )}&tier=${hospital.tier}&hospId=${hospital.id}`}
                      className="font-bold text-slate-900 hover:text-brand-800 leading-snug inline-flex items-start gap-1"
                    >
                      <span>{hospital.name}</span>
                      <ChevronRight size={12} className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />
                    </Link>
                    <span className="block text-[10px] text-slate-500 mt-0.5">
                      {hospital.dist} · {TIER_META[hospital.tier as TierKey]?.shortLabel ?? hospital.type}
                      {hospital.phone && (
                        <>
                          {" "}· <Phone size={9} className="inline-block" aria-hidden="true" /> {hospital.phone}
                        </>
                      )}
                    </span>
                  </td>
                  {COLUMNS.map((column) => {
                    const price = rates[column.key];
                    const isBest =
                      price !== null && best[column.key] !== null && price === best[column.key];
                    return (
                      <td
                        key={column.key}
                        className={`p-3 text-right whitespace-nowrap ${
                          isBest
                            ? "font-extrabold text-emerald-700 bg-emerald-50/60"
                            : price !== null
                            ? "font-semibold text-slate-800"
                            : "text-slate-400"
                        }`}
                      >
                        {price !== null ? formatTaka(price) : "—"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-[11px] text-slate-500 px-1">
        * সকল হার হাসপাতালভেদে দৈনিক ভাড়া। সবুজ ঘর = এই তালিকায় সবচেয়ে কম।
        &quot;—&quot; মানে সংশ্লিষ্ট হাসপাতাল এই সার্ভিসের মূল্য প্রকাশ করেনি।{" "}
        {sortLabel ? `বর্তমানে ${sortLabel} অনুযায়ী সাজানো।` : ""}
      </p>
    </div>
  );
}
