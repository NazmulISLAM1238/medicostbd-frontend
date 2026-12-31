import { Clock, MapPin } from "lucide-react";
import { catalogService } from "@/services/catalog.service";
import { DEPT_LABELS } from "@/lib/constants";
import { formatTaka } from "@/lib/utils";
import type { Doctor } from "@/types";

interface Props {
  doctor: Doctor;
  onBook: (d: Doctor) => void;
  hideHosp?: boolean;
  compact?: boolean;
}

export default function DoctorCard({
  doctor: d,
  onBook,
  hideHosp,
  compact,
}: Props) {
  const isGov =
    catalogService.getHospitalById(d.hospId)?.tier === "gov";

  return (
    <article
      className={`card w-full min-w-0 p-4 sm:p-5 flex flex-col justify-between gap-3 hover:border-brand-500 transition ${
        compact ? "" : "sm:flex-row sm:items-center sm:justify-between sm:gap-4"
      }`}
    >
      <div className="space-y-1 min-w-0">
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-brand-700 font-semibold">
          <span>{DEPT_LABELS[d.dept] ?? d.dept}</span>
          {d.bmdcReg && (
            <>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="text-slate-500 font-normal tabular-nums">
                BM&DC: {d.bmdcReg}
              </span>
            </>
          )}
        </div>
        <h4 className="font-bold text-base text-slate-900 leading-snug">
          {d.name}
        </h4>
        <p className="text-xs text-slate-600">{d.deg}</p>
        {!hideHosp && (
          <p className="text-xs font-medium text-slate-700 flex items-center gap-1 pt-0.5">
            <MapPin size={13} className="text-slate-400 shrink-0" />
            <span className="truncate">
              {d.hosp} ({d.dist})
            </span>
          </p>
        )}
        <p className="text-xs font-semibold text-brand-800 flex items-center gap-1 pt-0.5 tabular-nums">
          <Clock size={13} className="text-brand-600 shrink-0" />
          <span>{d.time}</span>
        </p>
      </div>

      <div
        className={`flex items-center justify-between gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 ${
          compact ? "" : "sm:flex-col sm:items-end"
        }`}
      >
        <div className={compact ? "" : "sm:text-right"}>
          <p className="text-[11px] text-slate-400">
            {isGov ? "বহির্বিভাগ টিকিট ফি" : "চেম্বার ভিজিট ফি"}
          </p>
          <p className="text-base sm:text-lg font-bold text-slate-900 tabular-nums">
            {formatTaka(d.fee)}
          </p>
        </div>
        {!isGov && (
          <button
            type="button"
            onClick={() => onBook(d)}
            className="btn-primary !py-2 !px-3.5 text-xs whitespace-nowrap"
          >
            সিরিয়াল দিন
          </button>
        )}
      </div>
    </article>
  );
}
