import { useState, useRef, useMemo, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  FileCheck2,
  Stethoscope,
} from "lucide-react";
import { DISTRICTS, DISCLAIMERS } from "@/lib/constants";
import { detectSymptomKey } from "@/lib/cart";
import { sanitizeText } from "@/lib/security";
import {
  catalogService,
  CATALOG_UPDATED_EVENT,
} from "@/services/catalog.service";
import TierExplorer, { type ExplorerSubView } from "@/components/hospital/TierExplorer";
import TierNav from "@/components/hospital/TierNav";
import BookingModal from "@/components/doctor/BookingModal";
import MedicalDisclaimer from "@/components/common/MedicalDisclaimer";
import { canNavigateBack } from "@/lib/nav";
import type { Doctor, Symptom, TierKey } from "@/types";

const TIERS = [
  ["gov", "সরকারি", "text-emerald-700"],
  ["mid", "প্রাইভেট", "text-brand-700"],
  ["prem", "কর্পোরেট", "text-indigo-700"],
] as const;

const VIEWS: [ExplorerSubView, string][] = [
  ["doctors", "ডাক্তার"],
  ["hospitals", "হাসপাতাল"],
  ["costs", "টেস্ট ও অপারেশন খরচ"],
];

export default function AiAnalyzer() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const [knowledgeBase, setKnowledgeBase] = useState<Record<string, Symptom>>(
    () => catalogService.getKnowledgeBase()
  );
  const [doctors, setDoctors] = useState<Doctor[]>(() =>
    catalogService.getDoctors()
  );
  const [key, setKey] = useState("chest");
  const [text, setText] = useState("");
  const [district, setDistrict] = useState("");
  const [error, setError] = useState("");
  const [customResult, setCustomResult] = useState<{
    s: Symptom;
    district: string;
  } | null>(null);
  const resultRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const sync = () => {
      setKnowledgeBase(catalogService.getKnowledgeBase());
      setDoctors(catalogService.getDoctors());
    };
    window.addEventListener(CATALOG_UPDATED_EVENT, sync);
    return () => window.removeEventListener(CATALOG_UPDATED_EVENT, sync);
  }, []);

  const isAiMode = searchParams.get("mode") !== "manual";
  const isAnalyzed = isAiMode && searchParams.get("analyzed") === "1";

  const rawTier = searchParams.get("tier");
  const tab: TierKey =
    isAiMode && (rawTier === "mid" || rawTier === "prem" || rawTier === "gov")
      ? rawTier
      : "gov";

  const rawView = searchParams.get("view");
  const view: ExplorerSubView =
    isAiMode &&
    (rawView === "hospitals" || rawView === "costs" || rawView === "doctors")
      ? rawView
      : "doctors";

  const selectedDept = isAiMode ? searchParams.get("dept") ?? "" : "";
  const serviceCat = isAiMode ? searchParams.get("scat") ?? "all" : "all";
  const compareAllCostHospitals =
    isAiMode && searchParams.get("compare") === "1";

  const rawHospId = isAiMode ? searchParams.get("hospId") : null;
  const hospId: number | null = rawHospId ? Number(rawHospId) : null;

  const result = useMemo(() => {
    if (!isAnalyzed) return null;
    const rawDist = searchParams.get("dist");
    const validParamDist =
      rawDist && (DISTRICTS as readonly string[]).includes(rawDist)
        ? rawDist
        : "";
    if (customResult) {
      return {
        s: customResult.s,
        district: validParamDist || customResult.district || DISTRICTS[0],
      };
    }
    const paramKey = searchParams.get("symptom") || key;
    const paramDist = validParamDist || district || DISTRICTS[0];
    const s = knowledgeBase[paramKey] ?? Object.values(knowledgeBase)[0] ?? null;
    return { s, district: paramDist };
  }, [isAnalyzed, customResult, searchParams, key, district, knowledgeBase]);

  const booking: Doctor | null = useMemo(() => {
    if (!isAiMode) return null;
    const bookId = searchParams.get("book");
    if (!bookId) return null;
    return doctors.find((d) => d.id === Number(bookId)) ?? null;
  }, [isAiMode, searchParams, doctors]);

  function updateAiParams(
    patch: Record<string, string | number | boolean | null | undefined>
  ) {
    const next = new URLSearchParams(searchParams);
    next.delete("mode");
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === undefined || v === "" || v === false) {
        next.delete(k);
      } else {
        next.set(k, String(v));
      }
    }
    setSearchParams(next);
  }

  function analyze() {
    const cleanText = sanitizeText(text, 500);
    if (!cleanText) {
      setError("অনুগ্রহ করে আপনার শারীরিক সমস্যাটি সংক্ষেপে লিখুন।");
      return;
    }
    if (!district) {
      setError("কোন জেলায় চিকিৎসা নিতে চান তা নির্বাচন করুন।");
      return;
    }
    setError("");
    const detectedKey = detectSymptomKey(cleanText, key);
    const s = knowledgeBase[detectedKey] ?? Object.values(knowledgeBase)[0] ?? null;
    setKey(detectedKey);
    setCustomResult({ s, district });

    updateAiParams({
      analyzed: "1",
      symptom: detectedKey,
      dist: district,
      tier: "gov",
      view: null,
      dept: null,
      hospId: null,
      scat: null,
      compare: null,
    });

    setTimeout(() => {
      resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  }

  function handleTierChange(nextTier: TierKey) {
    if (nextTier === tab) return;
    updateAiParams({
      tier: nextTier,
      hospId: null,
      compare: null,
    });
  }

  function handleResultDistrictChange(nextDist: string) {
    setDistrict(nextDist);
    if (customResult) {
      setCustomResult({ ...customResult, district: nextDist });
    }
    updateAiParams({
      dist: nextDist,
      hospId: null,
      compare: null,
    });
  }

  function handleOpenBooking(d: Doctor) {
    updateAiParams({ book: d.id });
  }

  function handleCloseBooking() {
    if (searchParams.get("book") && canNavigateBack()) {
      navigate(-1);
    } else {
      const next = new URLSearchParams(searchParams);
      next.delete("book");
      setSearchParams(next, { replace: true });
    }
  }

  return (
    <div className="space-y-6 sm:space-y-7">
      <section className="card p-5 sm:p-7 md:p-8 max-w-3xl mx-auto space-y-5">
        <div className="text-center space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 text-balance">
            আপনার শারীরিক লক্ষণ ও সমস্যা লিখুন
          </h1>
          <p className="text-slate-600 text-xs sm:text-sm max-w-xl mx-auto">
            লক্ষণ লিখুন — সম্ভাব্য সমস্যা, সঠিক বিভাগ, প্রয়োজনীয় টেস্ট ও হাসপাতালের আনুমানিক খরচ দেখুন।
          </p>
        </div>

        <MedicalDisclaimer
          variant="medical"
          title="গুরুত্বপূর্ণ সতর্কতা — এটি ডাক্তারের বিকল্প নয়"
          text={DISCLAIMERS.medicalPrimary}
        />

        <div>
          <p className="text-xs font-semibold text-slate-600 mb-2">
            অথবা একটি সাধারণ লক্ষণ বেছে নিন:
          </p>
          <div className="grid grid-cols-1 min-[480px]:grid-cols-3 gap-2">
            {Object.entries(knowledgeBase).slice(0, 3).map(([k, symptom]) => {
              const presetSymptomText = symptom.symptomText;
              const label =
                presetSymptomText.length > 46
                  ? presetSymptomText.slice(0, 46) + "…"
                  : presetSymptomText;
              const active = key === k && text === presetSymptomText;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setKey(k);
                    setText(presetSymptomText);
                    setError("");
                  }}
                  aria-pressed={active}
                  title={presetSymptomText}
                  className={`text-xs border py-2.5 px-3 rounded-xl font-semibold transition cursor-pointer text-left sm:text-center ${
                    active
                      ? "border-brand-600 bg-brand-50 text-brand-800"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-brand-50/60 hover:border-brand-300"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label
              htmlFor="symptom"
              className="block text-sm font-bold text-slate-800 mb-1.5"
            >
              আপনার সমস্যা বিস্তারিত লিখুন
            </label>
            <textarea
              id="symptom"
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="যেমন: গত 3 দিন ধরে বুকের বাম পাশে চাপ ব্যথা করছে এবং সিঁড়ি দিয়ে উঠলে শ্বাসকষ্ট হয়..."
              className="input"
            />
          </div>

          <div>
            <label
              htmlFor="district"
              className="block text-sm font-bold text-slate-800 mb-1.5"
            >
              কোন জেলায় ডাক্তার দেখাতে চান?
            </label>
            <select
              id="district"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="input"
            >
              <option value="" disabled>
                জেলা সিলেক্ট করুন...
              </option>
              {DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          {error && (
            <p
              role="alert"
              className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5 font-semibold"
            >
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={analyze}
            className="btn-primary w-full py-3"
          >
            বিশ্লেষণ করুন
          </button>
        </div>
      </section>

      {result && result.s && (
        <section
          ref={resultRef}
          className="space-y-4 sm:space-y-5 scroll-mt-20"
          aria-label="লক্ষণ বিশ্লেষণের ফলাফল"
        >
          <div className="card p-5 sm:p-6 max-w-3xl mx-auto space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 border-b border-slate-100 pb-3.5">
              <div>
                <p className="text-xs font-semibold text-brand-700">
                  প্রাথমিক লক্ষণ বিশ্লেষণ ফলাফল
                </p>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5">
                  {result.s.condition}
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2 self-start shrink-0">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-800 bg-brand-50 border border-brand-200 rounded-lg px-3 py-1.5">
                  <Stethoscope size={14} className="text-brand-600" />
                  {result.s.dept}
                </span>
              </div>
            </div>

            <p className="text-sm text-slate-700 leading-relaxed">
              {result.s.advice}
            </p>

            <div className="grid sm:grid-cols-2 gap-3.5 pt-1">
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-2">
                <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <FileCheck2 size={15} className="text-brand-600" />
                  সম্ভাব্য প্রয়োজনীয় পরীক্ষা (Tests):
                </p>
                <ul className="space-y-1 text-xs sm:text-sm text-slate-700">
                  {result.s.tests.map((t) => (
                    <li key={t} className="flex items-center gap-2">
                      <CheckCircle2
                        size={13}
                        className="text-brand-600 shrink-0"
                      />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {result.s.emergencySigns && result.s.emergencySigns.length > 0 && (
                <div className="rounded-xl bg-rose-50/70 border border-rose-200/90 p-3.5 space-y-2">
                  <p className="text-xs font-bold text-rose-900 flex items-center gap-1.5">
                    <AlertCircle size={15} className="text-rose-600" />
                    জরুরি বিপদচিহ্ন (তাৎক্ষণিক হাসপাতালে যান):
                  </p>
                  <ul className="space-y-1 text-xs text-rose-800">
                    {result.s.emergencySigns.map((sign) => (
                      <li key={sign} className="flex items-start gap-1.5">
                        <span aria-hidden="true">•</span>
                        <span>{sign}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <MedicalDisclaimer
              variant="emergency"
              text={DISCLAIMERS.emergencyAlert}
              compact
            />
          </div>

          <TierNav tier={tab} onChange={handleTierChange} />

          {/* Compact sub-navigation tablist (ডাক্তার | হাসপাতাল | টেস্ট, সার্ভিস ও অপারেশন খরচ) */}
          <div
            role="tablist"
            aria-label="তথ্যের ধরন"
            className="mx-auto grid max-w-lg grid-cols-2 gap-1 rounded-xl bg-slate-200/70 p-1 sm:flex"
          >
            {VIEWS.map(([k, label]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={view === k}
                onClick={() => {
                  if (k === view) return;
                  updateAiParams({
                    view: k === "doctors" ? null : k,
                  });
                }}
                className={`min-w-0 rounded-lg px-2 py-2 text-center text-xs font-bold leading-tight transition cursor-pointer sm:flex-1 sm:px-3 sm:text-sm sm:leading-normal sm:whitespace-nowrap ${
                  view === k
                    ? "bg-white text-brand-700 shadow-xs"
                    : "text-slate-600 hover:bg-white/60 hover:text-slate-900"
                } ${k === "costs" ? "col-span-2 sm:col-span-1" : ""}`}
              >
                {label}
              </button>
            ))}
          </div>

          {TIERS.filter(([t]) => t === tab).map(([t, label, color]) => (
            <TierExplorer
              key={t}
              tier={t}
              label={label}
              color={color}
              cost={result.s.costs[t]}
              dept={result.s.dept}
              deptKey={result.s.deptKey}
              recommendedTests={result.s.tests}
              district={result.district}
              view={view}
              hospId={hospId}
              selectedDept={selectedDept}
              serviceCat={serviceCat}
              compareAllCostHospitals={compareAllCostHospitals}
              onUpdateParams={updateAiParams}
              onDistrictChange={handleResultDistrictChange}
              onBook={handleOpenBooking}
            />
          ))}
        </section>
      )}

      {booking && (
        <BookingModal doctor={booking} onClose={handleCloseBooking} />
      )}
    </div>
  );
}
