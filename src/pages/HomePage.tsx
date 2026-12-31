import { useSearchParams } from "react-router-dom";
import { Search, Sparkles } from "lucide-react";
import AiAnalyzer from "@/components/home/AiAnalyzer";
import ManualFinder from "@/components/home/ManualFinder";

const MODES = [
  ["ai", "AI লক্ষণ বিশ্লেষণ", "লক্ষণ লিখে উপযোগী তথ্য দেখুন", Sparkles],
  ["manual", "নিজে খুঁজুন", "ডাক্তার, হাসপাতাল ও খরচ ব্রাউজ করুন", Search],
] as const;

export default function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const mode: "ai" | "manual" =
    searchParams.get("mode") === "manual" ? "manual" : "ai";

  function handleModeChange(nextMode: "ai" | "manual") {
    if (nextMode === mode) return;
    if (nextMode === "manual") {
      setSearchParams({ mode: "manual" });
    } else {
      setSearchParams({});
    }
  }

  return (
    <main className="max-w-6xl mx-auto px-3 sm:px-4 py-6 sm:py-8 space-y-5">

      <div
        role="tablist"
        aria-label="সেবার ধরন নির্বাচন"
        className="mx-auto grid max-w-2xl grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-slate-100/80 p-1.5 shadow-xs sm:gap-2 sm:p-2"
      >
        {MODES.map(([k, label, description, Icon]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={mode === k}
            onClick={() => handleModeChange(k)}
            className={`group flex min-h-14 min-w-0 items-center gap-2 rounded-xl border px-2.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 sm:min-h-[4.5rem] sm:gap-3 sm:px-4 ${
              mode === k
                ? "border-brand-200 bg-white text-brand-800 shadow-sm"
                : "border-transparent bg-transparent text-slate-600 hover:border-slate-200 hover:bg-white/70 hover:text-slate-900"
            }`}
          >
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors sm:h-10 sm:w-10 ${
                mode === k
                  ? "bg-brand-600 text-white"
                  : "bg-white text-slate-500 group-hover:text-brand-700"
              }`}
            >
              <Icon size={18} aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-bold leading-snug sm:text-sm">
                {label}
              </span>
              <span className="mt-0.5 hidden text-xs leading-snug text-slate-500 sm:block">
                {description}
              </span>
            </span>
          </button>
        ))}
      </div>

      {/* Keep both mounted so symptom analysis state persists when switching tabs */}
      <div hidden={mode !== "ai"}>
        <AiAnalyzer />
      </div>
      <div hidden={mode !== "manual"}>
        <ManualFinder />
      </div>
    </main>
  );
}
