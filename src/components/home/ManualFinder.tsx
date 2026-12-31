import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { DISTRICTS, TIER_META } from "@/lib/constants";
import {
  catalogService,
  CATALOG_UPDATED_EVENT,
} from "@/services/catalog.service";
import TierNav from "@/components/hospital/TierNav";
import TierExplorer, {
  type ExplorerSubView,
} from "@/components/hospital/TierExplorer";
import BookingModal from "@/components/doctor/BookingModal";
import { canNavigateBack } from "@/lib/nav";
import type { Doctor, TierKey } from "@/types";

const VIEWS: [ExplorerSubView, string][] = [
  ["doctors", "ডাক্তার"],
  ["hospitals", "হাসপাতাল"],
  ["costs", "টেস্ট ও অপারেশন খরচ"],
];

/**
 * "নিজে খুঁজুন" (manual find) mode: browse hospitals, doctors and costs by
 * tier/district/upazila/area without the AI symptom flow. Clinical content
 * is rendered by the shared TierExplorer.
 */
export default function ManualFinder() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const [allDoctors, setAllDoctors] = useState<Doctor[]>(() =>
    catalogService.getDoctors()
  );

  // Sync with Browser Database whenever backend updates catalog data
  useEffect(() => {
    const sync = () => setAllDoctors(catalogService.getDoctors());
    window.addEventListener(CATALOG_UPDATED_EVENT, sync);
    return () => window.removeEventListener(CATALOG_UPDATED_EVENT, sync);
  }, []);

  const isManual = searchParams.get("mode") === "manual";

  const rawTier = searchParams.get("tier");
  const tier: TierKey =
    isManual && (rawTier === "mid" || rawTier === "prem" || rawTier === "gov")
      ? rawTier
      : "gov";

  const rawView = searchParams.get("view");
  const view: ExplorerSubView =
    isManual &&
    (rawView === "hospitals" || rawView === "costs" || rawView === "doctors")
      ? rawView
      : "doctors";

  const rawDist = searchParams.get("dist");
  const district: string =
    isManual && rawDist && (DISTRICTS as readonly string[]).includes(rawDist)
      ? rawDist
      : DISTRICTS[0];

  const upazila = isManual ? searchParams.get("upazila") ?? "" : "";
  const area = isManual ? searchParams.get("area") ?? "" : "";
  const dept = isManual ? searchParams.get("dept") ?? "" : "";
  const serviceCat = isManual ? searchParams.get("scat") ?? "all" : "all";
  const compareAllCostHospitals =
    isManual && searchParams.get("compare") === "1";

  const rawHospId = isManual ? searchParams.get("hospId") : null;
  const hospId: number | null = rawHospId ? Number(rawHospId) : null;

  const rawBookId = isManual ? searchParams.get("book") : null;
  const booking: Doctor | null = useMemo(
    () =>
      rawBookId
        ? allDoctors.find((d) => d.id === Number(rawBookId)) ?? null
        : null,
    [rawBookId, allDoctors]
  );

  function updateParams(
    patch: Record<string, string | number | boolean | null | undefined>
  ) {
    const next = new URLSearchParams(searchParams);
    next.set("mode", "manual");
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === undefined || v === "" || v === false) {
        next.delete(k);
      } else {
        next.set(k, String(v));
      }
    }
    setSearchParams(next);
  }

  function handleDistrictChange(nextDistrict: string) {
    updateParams({
      dist: nextDistrict === DISTRICTS[0] ? null : nextDistrict,
      upazila: null,
      area: null,
      hospId: null,
      dept: null,
      compare: null,
    });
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

  const meta = TIER_META[tier];

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Compact hospital category selector (smaller than full line) */}
      <TierNav
        tier={tier}
        onChange={(t) => {
          if (t === tier) return;
          updateParams({
            tier: t === "gov" ? null : t,
            hospId: null,
            dept: null,
            compare: null,
          });
        }}
      />

      {/* Compact sub-navigation tablist */}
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
              updateParams({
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

      <TierExplorer
        tier={tier}
        label={meta.label}
        color={meta.badgeText}
        district={district}
        upazila={upazila}
        area={area}
        showLocationFilters
        view={view}
        hospId={hospId}
        selectedDept={dept}
        serviceCat={serviceCat}
        compareAllCostHospitals={compareAllCostHospitals}
        onUpdateParams={updateParams}
        onDistrictChange={handleDistrictChange}
        onBook={(d) => updateParams({ book: d.id })}
      />

      {booking && (
        <BookingModal doctor={booking} onClose={handleCloseBooking} />
      )}
    </div>
  );
}
