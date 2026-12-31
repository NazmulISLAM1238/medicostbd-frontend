import { ShieldCheck } from "lucide-react";
import { PAYMENTS, DISCLAIMERS } from "@/lib/constants";
import { formatDateTime, formatTaka } from "@/lib/utils";
import type { Order } from "@/types";

/**
 * Official MediCostBD digital receipt — shared by the customer-facing
 * /receipt/:id page and the admin panel's printable receipt view.
 * Purely presentational; callers decide when a receipt may be shown.
 */
export default function ReceiptDocument({ order: o }: { order: Order }) {
  const row = (k: string, v: string) => (
    <div className="flex min-w-0 justify-between gap-3 text-sm sm:gap-4">
      <span className="shrink-0 text-slate-500 sm:shrink">{k}</span>
      <span className="min-w-0 break-words text-right font-semibold text-slate-800 sm:break-normal">
        {v}
      </span>
    </div>
  );

  return (
    <article className="card space-y-5 p-5 sm:p-8">
      <header className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2">
          <img src="/logo-mark.svg" alt="MediCostBD লোগো" className="h-9 w-9" width="36" height="36" />
          <div>
            <p className="text-xl font-bold leading-none">
              <span className="text-brand-700">MediCost</span>BD
            </p>
            <p className="mt-1 text-[10px] text-slate-500">অফিসিয়াল ডিজিটাল রিসিট</p>
          </div>
        </div>
        <div className="text-right text-xs tabular-nums text-slate-500">
          <p className="font-mono text-sm font-bold text-slate-900">
            #{o.id.slice(0, 8).toUpperCase()}
          </p>
          <p>{formatDateTime(o.paidAt ?? o.date)}</p>
        </div>
      </header>

      <div className="space-y-1.5">
        {row("গ্রাহক / রোগীর নাম", o.name)}
        {row("মোবাইল নম্বর", o.phone)}
        {row(
          "ডেলিভারি ঠিকানা",
          `${o.address}${o.district ? `, ${o.district}` : ""}`
        )}
      </div>

      <div
        role="region"
        aria-label="রিসিটের পণ্যের তালিকা"
        tabIndex={0}
        className="-mx-1 overflow-x-auto rounded-lg focus-visible:outline-2 focus-visible:outline-brand-600"
      >
        <table className="w-full min-w-[28rem] text-sm tabular-nums">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
              <th className="py-2 font-semibold">পণ্যের বিবরণ</th>
              <th className="font-semibold text-center">পরিমাণ</th>
              <th className="font-semibold text-right">মূল্য</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {o.items.map((i) => (
              <tr key={i.id}>
                <td className="py-2.5">
                  <span className="break-words font-semibold text-slate-900 sm:break-normal">
                    {i.name}
                  </span>
                  <span className="block text-[11px] text-slate-400">{i.unit}</span>
                </td>
                <td className="whitespace-nowrap text-center font-medium sm:whitespace-normal">
                  {i.qty}
                </td>
                <td className="whitespace-nowrap text-right font-semibold sm:whitespace-normal">
                  {formatTaka(i.price * i.qty)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-1.5 border-t border-slate-200 pt-4 tabular-nums">
        {row("পণ্যের মূল্য", formatTaka(o.subtotal))}
        {row("ডেলিভারি চার্জ", formatTaka(o.delivery))}
        <div className="flex justify-between border-t border-slate-100 pt-1.5 text-lg font-bold">
          <span>সর্বমোট পরিশোধিত</span>
          <span className="text-brand-700">{formatTaka(o.total)}</span>
        </div>
      </div>

      <div className="space-y-1.5 border-t border-slate-200 pt-4">
        {row("পেমেন্ট মেথড", PAYMENTS[o.payment]?.label ?? o.payment)}
        {row("পেমেন্ট স্ট্যাটাস", "PAID (পরিশোধিত ও ভেরিফাইড)")}
        {o.senderBank && row("প্রেরক চ্যানেল", o.senderBank)}
        {o.trxId && row("ট্রানজেকশন রেফারেন্স", o.trxId)}
        {o.paidAt && row("পরিশোধের সময়", formatDateTime(o.paidAt))}
        {/* TODO(launch): প্রতিষ্ঠানের আইনি তথ্য — RJSC/ট্রেড লাইসেন্স/BIN নম্বর — এখানে যোগ করুন */}
      </div>

      <div className="space-y-1 rounded-xl border border-slate-200/80 bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-600">
        <p className="flex items-center gap-1.5 font-semibold text-slate-700">
          <ShieldCheck size={14} className="shrink-0 text-brand-600" />
          <span>সতর্কতা ও নির্দেশনা:</span>
        </p>
        <p>{DISCLAIMERS.pharmacyRx}</p>
      </div>

      <p className="text-center text-[11px] text-slate-400">
        ধন্যবাদ! এটি সিস্টেম-জেনারেটেড ডিজিটাল রিসিট, কোনো স্বাক্ষরের প্রয়োজন নেই।
      </p>
    </article>
  );
}
