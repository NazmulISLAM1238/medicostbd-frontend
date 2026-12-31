import { AlertTriangle, ShieldCheck, Info, PhoneCall } from "lucide-react";

type Variant = "medical" | "emergency" | "pharmacy" | "payment" | "cost" | "privacy";

interface Props {
  variant?: Variant;
  title?: string;
  text: string;
  compact?: boolean;
}

const STYLES: Record<
  Variant,
  { box: string; iconColor: string; defaultTitle: string; Icon: typeof AlertTriangle }
> = {
  medical: {
    box: "bg-amber-50/90 border-amber-200 text-amber-900",
    iconColor: "text-amber-600",
    defaultTitle: "চিকিৎসা সংক্রান্ত সতর্কতা (এটি ডাক্তারের বিকল্প নয়)",
    Icon: AlertTriangle,
  },
  emergency: {
    box: "bg-rose-50/90 border-rose-200 text-rose-900",
    iconColor: "text-rose-600",
    defaultTitle: "জরুরি স্বাস্থ্য সতর্কতা",
    Icon: PhoneCall,
  },
  pharmacy: {
    box: "bg-amber-50/80 border-amber-200/90 text-amber-900",
    iconColor: "text-amber-600",
    defaultTitle: "ওষুধ ও প্রেসক্রিপশন সতর্কতা",
    Icon: AlertTriangle,
  },
  payment: {
    box: "bg-teal-50/80 border-teal-200 text-teal-900",
    iconColor: "text-brand-600",
    defaultTitle: "নিরাপদ পেমেন্ট ও গোপনীয়তা সুরক্ষা",
    Icon: ShieldCheck,
  },
  cost: {
    box: "bg-slate-100/90 border-slate-200 text-slate-700",
    iconColor: "text-slate-500",
    defaultTitle: "আনুমানিক খরচের সতর্কতা",
    Icon: Info,
  },
  privacy: {
    box: "bg-slate-100/90 border-slate-200 text-slate-700",
    iconColor: "text-brand-600",
    defaultTitle: "তথ্য সুরক্ষা ও ব্যবহারিক সতর্কতা",
    Icon: ShieldCheck,
  },
};

export default function MedicalDisclaimer({
  variant = "medical",
  title,
  text,
  compact = false,
}: Props) {
  const cfg = STYLES[variant];
  const Icon = cfg.Icon;

  return (
    <div
      role="note"
      aria-label={title ?? cfg.defaultTitle}
      className={`rounded-xl border ${cfg.box} ${
        compact ? "px-3.5 py-2.5 text-xs" : "p-3.5 sm:p-4 text-xs sm:text-sm"
      } flex items-start gap-2.5 leading-relaxed`}
    >
      <Icon
        size={compact ? 15 : 18}
        className={`${cfg.iconColor} shrink-0 mt-0.5`}
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        {!compact && (
          <p className="font-bold mb-0.5">{title ?? cfg.defaultTitle}</p>
        )}
        <p className={compact ? "font-medium" : "opacity-95"}>{text}</p>
      </div>
    </div>
  );
}
