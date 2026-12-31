import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  X,
  Building2,
  Calculator,
  Phone,
  BedDouble,
  Users,
  Stethoscope,
  Activity,
  HeartPulse,
  Baby,
  MapPin,
  Navigation,
} from "lucide-react";
import {
  catalogService,
  CATALOG_UPDATED_EVENT,
} from "@/services/catalog.service";
import { DISTRICTS, TIER_META, DISCLAIMERS } from "@/lib/constants";
import {
  getAvailableDepartments,
  groupDoctorsByDepartment,
} from "@/lib/cart";
import { formatTaka } from "@/lib/utils";
import { serviceEffectivePrice } from "@/lib/estimate";
import { getHospitalLocationText, getHospitalMapUrl } from "@/lib/hospital";
import DoctorCard from "@/components/doctor/DoctorCard";
import MedicalDisclaimer from "@/components/common/MedicalDisclaimer";
import type { Doctor, Hospital, Tier, TierKey } from "@/types";

export type ExplorerSubView = "doctors" | "hospitals" | "costs";

const PLACEHOLDER: Record<ExplorerSubView, string> = {
  doctors: "ডাক্তার বা হাসপাতালের নাম খুঁজুন...",
  hospitals: "হাসপাতালের নাম খুঁজুন...",
  costs: "কেবিন, ICU, টেস্ট, অপারেশন খুঁজুন...",
};

const SERVICE_CAT_LABELS: Record<string, string> = {
  all: "সব সার্ভিস ও খরচ",
  "Bed & Cabin": "কেবিন ও বেড ভাড়া",
  "Critical Care (ICU/NICU/CCU)": "ICU / NICU / CCU",
  "Lab Test": "ল্যাব টেস্ট",
  Imaging: "ইমেজিং ও আল্ট্রাসনোগ্রাম",
  "Cardiac Test": "কার্ডিয়াক টেস্ট",
  "Surgery Package": "সার্জারি ও অপারেশন প্যাকেজ",
  "Emergency & Others": "জরুরি ও অন্যান্য সার্ভিস",
};

const ACCENT: Record<TierKey, string> = {
  gov: "border-emerald-200 bg-emerald-50/50",
  mid: "border-brand-200 bg-brand-50/50",
  prem: "border-indigo-200 bg-indigo-50/50",
};

interface Props {
  tier: TierKey;
  label: string;
  color: string;
  cost?: Tier;
  dept?: string;
  deptKey?: string;
  recommendedTests?: string[];
  district: string;
  upazila?: string;
  area?: string;
  /** Render the উপজেলা/এলাকা filter selects (manual finder). AI mode omits them. */
  showLocationFilters?: boolean;
  view: ExplorerSubView;
  hospId: number | null;
  selectedDept: string;
  serviceCat: string;
  compareAllCostHospitals: boolean;
  onUpdateParams: (
    patch: Record<string, string | number | boolean | null | undefined>
  ) => void;
  onDistrictChange: (nextDistrict: string) => void;
  onBook: (d: Doctor) => void;
}

/**
 * Shared hospital explorer used in both the manual finder and AI symptom
 * analysis: hospital category cost breakdown, hospital list, matching
 * department doctors, and the full hospital-specific test/service/operation
 * cost tables for one hospital tier in one district.
 */
export default function TierExplorer({
  tier,
  label,
  color,
  cost,
  dept,
  deptKey,
  recommendedTests,
  district,
  upazila = "",
  area = "",
  showLocationFilters = false,
  view,
  hospId,
  selectedDept,
  serviceCat,
  compareAllCostHospitals,
  onUpdateParams,
  onDistrictChange,
  onBook,
}: Props) {
  const [allHospitals, setAllHospitals] = useState<Hospital[]>(() =>
    catalogService.getHospitals()
  );
  const [allDoctors, setAllDoctors] = useState<Doctor[]>(() =>
    catalogService.getDoctors()
  );
  const [q, setQ] = useState("");

  // Sync with Browser Database whenever backend updates catalog data
  useEffect(() => {
    const sync = () => {
      setAllHospitals(catalogService.getHospitals());
      setAllDoctors(catalogService.getDoctors());
    };
    window.addEventListener(CATALOG_UPDATED_EVENT, sync);
    return () => window.removeEventListener(CATALOG_UPDATED_EVENT, sync);
  }, []);

  const meta = TIER_META[tier];
  const s = q.trim().toLowerCase();

  const hospitalsInDistrict = useMemo(
    () => allHospitals.filter((hospital) => hospital.dist === district),
    [allHospitals, district]
  );
  const upazilaOptions = useMemo(
    () =>
      Array.from(
        new Set(
          hospitalsInDistrict.flatMap((hospital) =>
            [hospital.location?.upazila, hospital.location?.thana].filter(
              (value): value is string => Boolean(value?.trim())
            )
          )
        )
      ).sort((a, b) => a.localeCompare(b, "bn")),
    [hospitalsInDistrict]
  );
  const areaOptions = useMemo(
    () =>
      Array.from(
        new Set(
          hospitalsInDistrict
            .filter(
              (hospital) =>
                !upazila ||
                hospital.location?.upazila === upazila ||
                hospital.location?.thana === upazila
            )
            .map((hospital) => hospital.location?.area || hospital.addr)
            .filter((value): value is string => Boolean(value?.trim()))
        )
      ).sort((a, b) => a.localeCompare(b, "bn")),
    [hospitalsInDistrict, upazila]
  );

  const hospitals = useMemo(
    () =>
      allHospitals.filter(
        (hospital) =>
          hospital.tier === tier &&
          hospital.dist === district &&
          (!upazila ||
            hospital.location?.upazila === upazila ||
            hospital.location?.thana === upazila) &&
          (!area || (hospital.location?.area || hospital.addr) === area)
      ),
    [allHospitals, tier, district, upazila, area]
  );

  // All hospitals in the selected district (used if the current tier has 1 hospital in that district so the user can still compare all hospitals in that single district)
  const districtHospitals = useMemo(
    () =>
      allHospitals.filter(
        (hospital) =>
          hospital.dist === district &&
          (!upazila ||
            hospital.location?.upazila === upazila ||
            hospital.location?.thana === upazila) &&
          (!area || (hospital.location?.area || hospital.addr) === area)
      ),
    [allHospitals, district, upazila, area]
  );

  const compareHospitals = useMemo(
    () => (hospitals.length > 1 ? hospitals : districtHospitals),
    [hospitals, districtHospitals]
  );

  const selectedHospital = useMemo(
    () =>
      hospId
        ? hospitals.find((h) => h.id === hospId)
        : undefined,
    [hospitals, hospId]
  );

  // In "costs" view, default to selectedHospital or the first hospital in the filtered list
  const activeCostHospital = useMemo(() => {
    if (compareAllCostHospitals) return undefined;
    if (
      selectedHospital &&
      selectedHospital.tier === tier &&
      selectedHospital.dist === district
    ) {
      return selectedHospital;
    }
    return hospitals[0];
  }, [compareAllCostHospitals, selectedHospital, tier, district, hospitals]);

  // Doctors matching tier, district, selected hospital, and search query (before department tab filter)
  const doctorsBeforeDept = useMemo(() => {
    const ids = new Set(hospitals.map((h) => h.id));
    return allDoctors.filter(
      (d) =>
        ids.has(d.hospId) &&
        (!hospId || d.hospId === hospId) &&
        (!s ||
          d.name.toLowerCase().includes(s) ||
          d.hosp.toLowerCase().includes(s))
    );
  }, [allDoctors, hospitals, hospId, s]);

  // Dynamic available departments for the navbar (supports backend hospital.departments input + live doctor list)
  const availableDepts = useMemo(
    () => getAvailableDepartments(selectedHospital, doctorsBeforeDept),
    [selectedHospital, doctorsBeforeDept]
  );

  // If user explicitly picked a dept filter tab (or "all"), respect it; otherwise default to symptom's deptKey if present
  const effectiveDept =
    selectedDept === "all"
      ? ""
      : selectedDept || deptKey || "";

  const doctors = useMemo(
    () =>
      effectiveDept
        ? doctorsBeforeDept.filter((d) => d.dept === effectiveDept)
        : doctorsBeforeDept,
    [doctorsBeforeDept, effectiveDept]
  );

  const departmentGroups = useMemo(
    () =>
      groupDoctorsByDepartment(
        doctors,
        availableDepts.map((d) => d.key)
      ),
    [doctors, availableDepts]
  );

  const shownHospitals = useMemo(
    () =>
      hospitals.filter((hospital) => {
        const searchableText = [
          hospital.name,
          hospital.dist,
          hospital.addr,
          getHospitalLocationText(hospital),
        ]
          .join(" ")
          .toLowerCase();
        return !s || searchableText.includes(s);
      }),
    [hospitals, s]
  );

  const hospitalServices = useMemo(() => {
    const raw = activeCostHospital?.services ?? [];
    return raw.filter(
      (srv) =>
        (serviceCat === "all" || srv.category === serviceCat) &&
        (!s ||
          srv.name.toLowerCase().includes(s) ||
          srv.category.toLowerCase().includes(s) ||
          (SERVICE_CAT_LABELS[srv.category] ?? "").toLowerCase().includes(s))
    );
  }, [activeCostHospital, serviceCat, s]);

  const empty = (text: string) => (
    <p className="card p-8 text-center text-sm text-slate-500 max-w-xl mx-auto">
      {text}
    </p>
  );

  return (
    <section className="space-y-4 sm:space-y-5" aria-label={`${label} হাসপাতাল`}>
      {/* Compact category cost summary box when symptom analysis result is active */}
      {cost && (
        <div
          className={`max-w-2xl mx-auto rounded-2xl border ${ACCENT[tier]} px-4 py-3.5 sm:p-4 space-y-2.5`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-slate-500">
                লক্ষণ অনুযায়ী নির্বাচিত ক্যাটাগরি
              </p>
              <h3 className="text-base sm:text-lg font-bold text-slate-900">
                {label} হাসপাতাল ({district})
                {dept ? ` · ${dept}` : ""}
              </h3>
            </div>
            <div className="sm:text-right">
              <p className="text-[11px] text-slate-500">
                আনুমানিক প্রাথমিক খরচ (ভিজিট + টেস্ট)
              </p>
              <p
                className={`text-xl sm:text-2xl font-bold tabular-nums ${color}`}
              >
                {cost.total}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 pt-2 border-t border-slate-200/70 tabular-nums">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span>
                ডাক্তার ভিজিট ফি: <strong>{cost.doc}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                প্রাথমিক টেস্টসমূহ: <strong>{cost.test}</strong>
              </span>
            </div>

            {view !== "costs" && (
              <button
                type="button"
                onClick={() =>
                  onUpdateParams({
                    view: "costs",
                    compare: null,
                  })
                }
                className="text-xs font-bold text-brand-700 bg-white border border-brand-300 hover:bg-brand-50 px-3 py-1.5 rounded-xl transition cursor-pointer"
              >
                হাসপাতাল ভেদে টেস্ট, কেবিন ও অপারেশন খরচ দেখুন
              </button>
            )}
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div
        className={`grid grid-cols-1 gap-2.5 sm:gap-3 ${
          showLocationFilters
            ? "sm:grid-cols-2 lg:grid-cols-4"
            : "sm:grid-cols-3"
        }`}
      >
        <select
          value={district}
          onChange={(e) => onDistrictChange(e.target.value)}
          aria-label="জেলা ফিল্টার"
          className="input"
        >
          {DISTRICTS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        {showLocationFilters && (
          <>
            <select
              value={upazila}
              onChange={(event) =>
                onUpdateParams({
                  upazila: event.target.value,
                  area: null,
                  hospId: null,
                })
              }
              aria-label="উপজেলা বা থানা ফিল্টার"
              className="input"
            >
              <option value="">সব উপজেলা / থানা</option>
              {upazilaOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>

            <select
              value={area}
              onChange={(event) =>
                onUpdateParams({ area: event.target.value, hospId: null })
              }
              aria-label="এলাকা ফিল্টার"
              className="input"
            >
              <option value="">সব এলাকা</option>
              {areaOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </>
        )}

        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={PLACEHOLDER[view]}
          aria-label="খুঁজুন"
          className={`input ${showLocationFilters ? "" : "sm:col-span-2"}`}
        />
      </div>

      {/* VIEW 1: DOCTORS */}
      {view === "doctors" && (
        <div className="space-y-4">
          {selectedHospital && (
            <div className="card p-4 bg-brand-50/50 border-brand-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Building2 size={17} className="text-brand-700 shrink-0" />
                  <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                    {selectedHospital.name}
                  </h3>
                </div>
                <p className="text-xs text-slate-600 tabular-nums">
                  {selectedHospital.dist} ·{" "}
                  {getHospitalLocationText(selectedHospital)} · কেবিন:{" "}
                  <strong>{formatTaka(selectedHospital.cabin)}</strong>/দিন
                  {selectedHospital.icu && (
                    <>
                      {" "}
                      · ICU: <strong>{formatTaka(selectedHospital.icu)}</strong>
                      /দিন
                    </>
                  )}
                  {selectedHospital.nicu && (
                    <>
                      {" "}
                      · NICU:{" "}
                      <strong>{formatTaka(selectedHospital.nicu)}</strong>/দিন
                    </>
                  )}
                  {selectedHospital.phone &&
                    ` · ফোন: ${selectedHospital.phone}`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateParams({
                      compare: null,
                      view: "costs",
                    })
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-700 bg-white border border-brand-300 rounded-xl px-3 py-1.5 hover:bg-brand-50 cursor-pointer"
                >
                  <span>সার্ভিস ও টেস্ট খরচ</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateParams({
                      hospId: null,
                    })
                  }
                  aria-label="হাসপাতাল ফিল্টার সরান"
                  className="inline-flex items-center gap-1 text-xs font-bold text-brand-800 bg-white border border-brand-200 rounded-xl px-2.5 py-1.5 hover:bg-brand-100 cursor-pointer"
                >
                  <span>সব হাসপাতাল</span>
                  <X size={13} />
                </button>
              </div>
            </div>
          )}

          {availableDepts.length > 0 && (
            <nav
              aria-label="হাসপাতালের এভেইলেবল ডিপার্টমেন্টসমূহ"
              className="card p-2 sm:p-2.5 bg-white flex items-center gap-1.5 overflow-x-auto"
            >
              <button
                type="button"
                onClick={() => onUpdateParams({ dept: "all" })}
                aria-pressed={effectiveDept === ""}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                  effectiveDept === ""
                    ? "bg-brand-600 text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <span>সব বিভাগ</span>
                <span
                  className={`text-[11px] px-1.5 py-0.2 rounded-md tabular-nums ${
                    effectiveDept === ""
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {doctorsBeforeDept.length}
                </span>
              </button>

              {availableDepts.map((dItem) => {
                const active = effectiveDept === dItem.key;
                return (
                  <button
                    key={dItem.key}
                    type="button"
                    onClick={() => onUpdateParams({ dept: dItem.key })}
                    aria-pressed={active}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                      active
                        ? "bg-brand-600 text-white shadow-xs"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <Stethoscope size={13} className="shrink-0" />
                    <span>{dItem.label}</span>
                    <span
                      className={`text-[11px] px-1.5 py-0.2 rounded-md tabular-nums ${
                        active
                          ? "bg-white/20 text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {dItem.count}
                    </span>
                  </button>
                );
              })}
            </nav>
          )}

          {departmentGroups.length === 0 ? (
            empty(
              "এই বিভাগে বা ক্যাটাগরিতে কোনো ডাক্তার পাওয়া যায়নি। অনুগ্রহ করে অন্য বিভাগ বা জেলা নির্বাচন করে দেখুন।"
            )
          ) : (
            <div className="space-y-6">
              {departmentGroups.map((group) => (
                <section
                  key={group.key}
                  aria-label={group.label}
                  className="space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                      <span className="w-7 h-7 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center shrink-0">
                        <Stethoscope size={15} />
                      </span>
                      <span>{group.label}</span>
                    </h3>
                    <span className="text-xs font-semibold text-brand-700 bg-brand-50 border border-brand-200/80 px-2.5 py-0.5 rounded-lg tabular-nums">
                      {group.doctors.length} জন বিশেষজ্ঞ ডাক্তার
                    </span>
                  </div>

                  <div className="grid md:grid-cols-2 gap-3.5 sm:gap-4">
                    {group.doctors.map((d) => (
                      <DoctorCard
                        key={d.id}
                        doctor={d}
                        onBook={onBook}
                        hideHosp={Boolean(selectedHospital)}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: HOSPITALS */}
      {view === "hospitals" &&
        (shownHospitals.length === 0 ? (
          empty("এই ক্যাটাগরিতে কোনো হাসপাতাল তালিকাভুক্ত নেই।")
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {shownHospitals.map((h) => {
              const hospDocs = allDoctors.filter((d) => d.hospId === h.id);
              const hospDepts = getAvailableDepartments(h, hospDocs);
              return (
                <article
                  key={h.id}
                  className="card p-4 flex flex-col justify-between gap-3 hover:border-brand-400 transition"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold text-sm sm:text-base text-slate-900 leading-snug">
                        {h.name}
                      </h3>
                      <Building2
                        size={16}
                        className="text-brand-600 shrink-0 mt-0.5"
                      />
                    </div>
                    <p className="text-xs text-slate-500">
                      <MapPin size={13} className="inline-block mr-1 align-[-2px]" />
                      {h.dist} · {getHospitalLocationText(h)}
                    </p>
                    <a
                      href={getHospitalMapUrl(h)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-900"
                    >
                      <Navigation size={13} />
                      মানচিত্রে দেখুন / দিকনির্দেশনা
                    </a>
                    {hospDepts.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {hospDepts.map((dep) => (
                          <span
                            key={dep.key}
                            className="text-[10px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md"
                          >
                            {dep.label}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2.5 pt-2 border-t border-slate-100">
                    {/* Hospital-specific Cabin, ICU, NICU rates from Browser DB */}
                    <div className="grid grid-cols-2 gap-1.5 text-xs text-slate-600 tabular-nums bg-slate-50 rounded-xl p-2.5 border border-slate-200/70">
                      <span className="inline-flex items-center gap-1">
                        <BedDouble size={13} className="text-brand-600 shrink-0" />
                        <span>
                          কেবিন: <strong>{formatTaka(h.cabin)}</strong>
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Activity size={13} className="text-rose-600 shrink-0" />
                        <span>
                          ICU: <strong>{formatTaka(h.icu ?? 0)}</strong>
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Baby size={13} className="text-indigo-600 shrink-0" />
                        <span>
                          NICU: <strong>{formatTaka(h.nicu ?? 0)}</strong>
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users size={13} className="text-slate-500 shrink-0" />
                        <span>
                          ডাক্তার: <strong>{hospDocs.length}</strong> জন
                        </span>
                      </span>
                    </div>

                    {h.phone && (
                      <p className="text-xs text-slate-600 flex items-center gap-1 tabular-nums">
                        <Phone size={12} className="text-brand-600" />
                        <span>হটলাইন / সিরিয়াল:</span>
                        <strong>{h.phone}</strong>
                      </p>
                    )}

                    <div className="flex flex-col gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateParams({
                            hospId: h.id,
                            view: null,
                          })
                        }
                        className="w-full text-xs font-bold text-brand-700 border border-brand-300 bg-brand-50/40 hover:bg-brand-50 rounded-xl px-3 py-2 transition cursor-pointer"
                      >
                        এই হাসপাতালের ডাক্তার দেখুন
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onUpdateParams({
                            hospId: h.id,
                            compare: null,
                            view: "costs",
                          })
                        }
                        className="w-full text-xs font-semibold text-slate-700 border border-slate-200 bg-white hover:bg-slate-50 rounded-xl px-3 py-1.5 transition cursor-pointer"
                      >
                        কেবিন, ICU, টেস্ট ও অপারেশন খরচ দেখুন
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ))}

      {/* VIEW 3: COSTS (HOSPITAL-BY-HOSPITAL SERVICES, CABIN, ICU, NICU & TEST/OPERATION PRICING) */}
      {view === "costs" && (
        <div className="space-y-4">
          {recommendedTests && recommendedTests.length > 0 && (
            <div className="card p-3.5 sm:p-4 bg-brand-50/60 border-brand-200 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-slate-700 space-y-1">
                <p className="font-bold text-brand-900">
                  লক্ষণ বিশ্লেষণ অনুযায়ী সম্ভাব্য প্রয়োজনীয় পরীক্ষাসমূহ:
                </p>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {recommendedTests.map((tName) => (
                    <button
                      key={tName}
                      type="button"
                      onClick={() => setQ(tName)}
                      className="text-[11px] font-semibold bg-white text-brand-800 border border-brand-200 hover:border-brand-400 px-2.5 py-1 rounded-lg transition cursor-pointer"
                    >
                      {tName}
                    </button>
                  ))}
                  {q && (
                    <button
                      type="button"
                      onClick={() => setQ("")}
                      className="text-[11px] font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-lg transition cursor-pointer"
                    >
                      সব খরচ দেখুন
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {hospitals.length > 0 && (
            <div className="card p-3 sm:p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Building2 size={14} className="text-brand-600" />
                  <span>
                    হাসপাতাল নির্বাচন করুন (হাসপাতাল ভেদে আলাদা সার্ভিস, কেবিন,
                    ICU ও টেস্ট খরচ):
                  </span>
                </p>
                <Link
                  to={`/cost-estimator?dist=${encodeURIComponent(
                    district
                  )}&tier=${tier}`}
                  className="inline-flex items-center gap-1.5 text-[11px] font-bold text-brand-800 bg-brand-50 border border-brand-200 hover:bg-brand-100 rounded-lg px-2.5 py-1.5 transition whitespace-nowrap"
                >
                  <Calculator size={12} aria-hidden="true" />
                  ক্যালকুলেটর ও বাজেট ফিল্টার
                </Link>
              </div>

              <nav
                aria-label="হাসপাতাল ভিত্তিক খরচ নির্বাচন"
                className="flex flex-wrap items-center gap-1.5"
              >
                {hospitals.map((h) => {
                  const isActive =
                    !compareAllCostHospitals && activeCostHospital?.id === h.id;
                  return (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() =>
                        onUpdateParams({
                          compare: null,
                          hospId: h.id,
                        })
                      }
                      aria-pressed={isActive}
                      className={`max-w-full whitespace-normal break-words text-left px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer border ${
                        isActive
                          ? "bg-brand-600 text-white border-brand-600 shadow-xs"
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {h.name} ({h.dist})
                    </button>
                  );
                })}

                {compareHospitals.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onUpdateParams({ compare: "1" })}
                    aria-pressed={compareAllCostHospitals}
                    className={`max-w-full whitespace-normal break-words text-left px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer border ${
                      compareAllCostHospitals
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                        : "bg-indigo-50/70 text-indigo-700 border-indigo-200 hover:bg-indigo-100"
                    }`}
                  >
                    {district} জেলার সব হাসপাতালের তুলনা ({compareHospitals.length}টি)
                  </button>
                )}
              </nav>
            </div>
          )}

          {!compareAllCostHospitals && activeCostHospital && (
            <div className="space-y-4">
              <div className="card p-4 sm:p-5 space-y-4 bg-gradient-to-br from-white to-slate-50">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/80 pb-3">
                  <div>
                    <span className="text-[11px] font-bold text-brand-700 uppercase">
                      {activeCostHospital.type} · {activeCostHospital.dist}
                    </span>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900">
                      {activeCostHospital.name} — সকল সার্ভিস ও খরচের তালিকা
                    </h3>
                    <p className="text-xs text-slate-500">
                      ঠিকানা: {activeCostHospital.addr}
                      {activeCostHospital.phone &&
                        ` · হটলাইন: ${activeCostHospital.phone}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateParams({
                        hospId: activeCostHospital.id,
                        view: null,
                      })
                    }
                    className="btn-primary !py-2 !px-3.5 text-xs shrink-0 self-start sm:self-center"
                  >
                    এই হাসপাতালের ডাক্তার দেখুন
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 tabular-nums">
                  <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-1">
                    <p className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                      <BedDouble size={13} className="text-brand-600" />
                      <span>এসি সিঙ্গেল কেবিন</span>
                    </p>
                    <p className="text-base sm:text-lg font-bold text-slate-900">
                      {formatTaka(activeCostHospital.cabin)}
                      <span className="text-[11px] font-normal text-slate-500">
                        /দিন
                      </span>
                    </p>
                  </div>

                  <div className="rounded-xl bg-white border border-rose-200/80 p-3 space-y-1">
                    <p className="text-[11px] font-semibold text-rose-700 flex items-center gap-1">
                      <Activity size={13} className="text-rose-600" />
                      <span>ICU (আইসিইউ)</span>
                    </p>
                    <p className="text-base sm:text-lg font-bold text-rose-700">
                      {formatTaka(activeCostHospital.icu ?? 0)}
                      <span className="text-[11px] font-normal text-slate-500">
                        /দিন
                      </span>
                    </p>
                  </div>

                  <div className="rounded-xl bg-white border border-indigo-200/80 p-3 space-y-1">
                    <p className="text-[11px] font-semibold text-indigo-700 flex items-center gap-1">
                      <Baby size={13} className="text-indigo-600" />
                      <span>NICU (এনআইসিইউ)</span>
                    </p>
                    <p className="text-base sm:text-lg font-bold text-indigo-700">
                      {formatTaka(activeCostHospital.nicu ?? 0)}
                      <span className="text-[11px] font-normal text-slate-500">
                        /দিন
                      </span>
                    </p>
                  </div>

                  <div className="rounded-xl bg-white border border-teal-200/80 p-3 space-y-1">
                    <p className="text-[11px] font-semibold text-teal-700 flex items-center gap-1">
                      <HeartPulse size={13} className="text-teal-600" />
                      <span>CCU (সিসিইউ)</span>
                    </p>
                    <p className="text-base sm:text-lg font-bold text-teal-700">
                      {formatTaka(activeCostHospital.ccu ?? 0)}
                      <span className="text-[11px] font-normal text-slate-500">
                        /দিন
                      </span>
                    </p>
                  </div>
                </div>
              </div>

              <div
                role="tablist"
                aria-label="সার্ভিসের ধরন ফিল্টার"
                className="flex items-center gap-1.5 overflow-x-auto pb-1"
              >
                {Object.entries(SERVICE_CAT_LABELS).map(([catKey, catLabel]) => (
                  <button
                    key={catKey}
                    type="button"
                    role="tab"
                    aria-selected={serviceCat === catKey}
                    onClick={() =>
                      onUpdateParams({
                        scat: catKey === "all" ? null : catKey,
                      })
                    }
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer border ${
                      serviceCat === catKey
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {catLabel}
                  </button>
                ))}
              </div>

              {hospitalServices.length === 0 ? (
                empty("এই ক্যাটাগরিতে কোনো সার্ভিস বা টেস্ট পাওয়া যায়নি।")
              ) : (
                <div className="card overflow-hidden">
                  <div
                    role="region"
                    aria-label="হাসপাতালের সার্ভিস ও টেস্ট খরচের তালিকা"
                    tabIndex={0}
                    className="overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600"
                  >
                    <table className="w-full text-sm text-left">
                      <thead className="bg-slate-100/90 text-xs text-slate-600 border-b border-slate-200">
                        <tr>
                          <th className="p-3.5 sm:p-4 font-bold">
                            সার্ভিস / টেস্ট / অপারেশনের নাম
                          </th>
                          <th className="p-3.5 sm:p-4 font-bold">বিভাগ / ধরন</th>
                          <th className="p-3.5 sm:p-4 font-bold">হিসাবের একক</th>
                          <th className="p-3.5 sm:p-4 font-bold text-right whitespace-nowrap">
                            {activeCostHospital.name}-এ মূল্য
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {hospitalServices.map((srv) => (
                          <tr
                            key={srv.id}
                            className="hover:bg-slate-50/80 transition"
                          >
                            <td className="p-3.5 sm:p-4 font-semibold text-slate-900">
                              {srv.name}
                            </td>
                            <td className="p-3.5 sm:p-4 text-xs text-slate-500 whitespace-nowrap">
                              {SERVICE_CAT_LABELS[srv.category] ?? srv.category}
                            </td>
                            <td className="p-3.5 sm:p-4 text-xs text-slate-500 whitespace-nowrap">
                              {srv.unit}
                            </td>
                            <td className="p-3.5 sm:p-4 text-right whitespace-nowrap tabular-nums">
                              {srv.discountPercent && srv.discountPercent > 0 ? (
                                <span className="inline-flex flex-col items-end gap-0.5">
                                  <span className="font-bold text-brand-700">{formatTaka(serviceEffectivePrice(srv))}</span>
                                  <span className="text-[10px] font-semibold text-slate-400"><s>{formatTaka(srv.price)}</s> · <span className="text-emerald-700">{srv.discountPercent}% ছাড়</span></span>
                                </span>
                              ) : (
                                <span className="font-bold text-brand-700">{formatTaka(srv.price)}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {compareAllCostHospitals && compareHospitals.length > 0 && (
            <div className="card overflow-hidden">
              <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-slate-900">
                    {district} জেলার{" "}
                    {hospitals.length > 1
                      ? `${meta.label} সমূহের`
                      : "সব হাসপাতালের"}{" "}
                    সার্ভিস, কেবিন, ICU ও টেস্ট খরচের তুলনামূলক তালিকা
                  </h3>
                  <span className="text-xs text-slate-500">
                    {district} জেলা · মোট {compareHospitals.length}টি হাসপাতাল
                  </span>
                </div>
              </div>
              <div
                role="region"
                aria-label="হাসপাতাল খরচের তুলনামূলক তালিকা"
                tabIndex={0}
                className="overflow-x-auto rounded-lg focus-visible:outline-2 focus-visible:outline-brand-600"
              >
                <table className="w-full text-sm text-left tabular-nums">
                  <thead className="bg-slate-100/90 text-xs text-slate-700 border-b border-slate-200">
                    <tr>
                      <th className="p-3.5 font-bold min-w-[13rem]">
                        সার্ভিস / টেস্ট / অপারেশন
                      </th>
                      {compareHospitals.map((h) => (
                        <th
                          key={h.id}
                          className="p-3.5 font-bold text-right min-w-[9rem]"
                        >
                          {h.name}
                          <span className="block text-[10px] font-normal text-slate-500">
                            {h.type} · {h.dist}
                          </span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(compareHospitals[0]?.services ?? [])
                      .filter(
                        (srv) =>
                          !s ||
                          srv.name.toLowerCase().includes(s) ||
                          srv.category.toLowerCase().includes(s)
                      )
                      .map((baseSrv, idx) => (
                        <tr
                          key={baseSrv.id}
                          className="hover:bg-slate-50/80 transition"
                        >
                          <td className="p-3.5 font-semibold text-slate-900">
                            {baseSrv.name}
                            <span className="block text-[11px] font-normal text-slate-400">
                              {SERVICE_CAT_LABELS[baseSrv.category] ??
                                baseSrv.category}{" "}
                              · {baseSrv.unit}
                            </span>
                          </td>
                          {compareHospitals.map((h) => {
                            const matched =
                              h.services?.find(
                                (x) => x.name === baseSrv.name
                              ) ?? h.services?.[idx];
                            return (
                              <td
                                key={h.id}
                                className="p-3.5 text-right font-bold text-brand-700 whitespace-nowrap tabular-nums"
                              >
                                {matched ? (
                                  <span className="inline-flex flex-col items-end gap-0.5">
                                    <span>{formatTaka(serviceEffectivePrice(matched))}</span>
                                    {matched.discountPercent && matched.discountPercent > 0 ? (
                                      <span className="text-[10px] font-semibold text-slate-400"><s>{formatTaka(matched.price)}</s> · <span className="text-emerald-700">{matched.discountPercent}% ছাড়</span></span>
                                    ) : null}
                                  </span>
                                ) : (
                                  "—"
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {hospitals.length === 0 &&
            empty("এই জেলায় বা ক্যাটাগরিতে কোনো হাসপাতাল তালিকাভুক্ত নেই।")}
        </div>
      )}

      <MedicalDisclaimer variant="cost" text={DISCLAIMERS.costEstimate} compact />
    </section>
  );
}
