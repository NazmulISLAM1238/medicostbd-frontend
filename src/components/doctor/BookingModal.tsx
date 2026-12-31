import { useEffect } from "react";
import { X, Phone } from "lucide-react";
import { formatTaka } from "@/lib/utils";
import type { Doctor } from "@/types";

export default function BookingModal({
  doctor: d,
  onClose,
}: {
  doctor: Doctor;
  onClose: () => void;
}) {
  const serialPhones = Array.from(
    new Set((d.serialPhones ?? []).map((phone) => phone.trim()).filter(Boolean))
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-modal-title"
        className="card w-full max-h-[calc(100dvh-1.5rem)] max-w-sm space-y-5 overflow-y-auto p-5 shadow-xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 id="booking-modal-title" className="text-lg font-bold text-slate-900">
              সিরিয়াল যোগাযোগ
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="p-2.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <section>
          <h4 className="mb-2 text-sm font-semibold text-slate-700">যোগাযোগ নম্বর</h4>
          {serialPhones.length ? (
            <ul className="space-y-2">
              {serialPhones.map((phone) => (
                <li key={phone}>
                  <a
                    href={`tel:${phone.replace(/[^\d+]/g, "")}`}
                    className="flex items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-3.5 py-3 font-semibold text-brand-700 hover:bg-brand-100"
                  >
                    <Phone size={17} /> {phone}
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-xl bg-slate-50 px-3.5 py-3 text-sm text-slate-600">
              এই ডাক্তারের সিরিয়াল যোগাযোগ নম্বর এখনো যোগ করা হয়নি।
            </p>
          )}
        </section>

        <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-3">
          <span className="text-sm font-medium text-slate-700">ভিজিট ফি</span>
          <strong className="text-base tabular-nums text-slate-900">{formatTaka(d.fee)}</strong>
        </div>
      </div>
    </div>
  );
}
