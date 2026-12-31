import { apiClient } from "@/lib/api-client";
import { setServiceZones } from "@/lib/constants";
import type {
  CostItem,
  DB,
  Doctor,
  Hospital,
  HospitalServiceRate,
  Medicine,
  Symptom,
} from "@/types";

export const CATALOG_UPDATED_EVENT = "mc_catalog_updated";

const LEGACY_MEDICAL_DEVICE_CATEGORY = "মেডিকেল ডিভাইস";
const GENERIC_MEDICAL_ITEM_CATEGORY = "মেডিক্যাল জেনেরিক আইটেম";

function normalizeMedicineCategories(medicines: Medicine[]): Medicine[] {
  return medicines.map((medicine) => {
    const category =
      medicine.category === LEGACY_MEDICAL_DEVICE_CATEGORY
        ? GENERIC_MEDICAL_ITEM_CATEGORY
        : medicine.category;
    return category !== medicine.category || medicine.rx
      ? { ...medicine, category, rx: false }
      : medicine;
  });
}

/**
 * Catalog state. The backend database (MySQL / MongoDB via /api/catalog) is the
 * single source of truth — nothing here is seeded from embedded browser data and
 * nothing is persisted to browser storage. `loaded` becomes true once the first
 * fetch settles (success or failure) so the app can gate on it.
 */
interface CatalogState {
  hospitals: Hospital[];
  doctors: Doctor[];
  medicines: Medicine[];
  knowledgeBase: Record<string, Symptom>;
  costs: CostItem[];
  loaded: boolean;
  error: string | null;
}

const state: CatalogState = {
  hospitals: [],
  doctors: [],
  medicines: [],
  knowledgeBase: {},
  costs: [],
  loaded: false,
  error: null,
};

function notifyCatalogUpdated(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(CATALOG_UPDATED_EVENT));
  }
}

function applyCatalog(payload: Partial<DB> | undefined): void {
  if (Array.isArray(payload?.hospitals)) state.hospitals = payload.hospitals;
  if (Array.isArray(payload?.doctors)) state.doctors = payload.doctors;
  if (Array.isArray(payload?.medicines)) {
    state.medicines = normalizeMedicineCategories(payload.medicines);
  }
  if (payload?.knowledgeBase && Object.keys(payload.knowledgeBase).length > 0) {
    state.knowledgeBase = payload.knowledgeBase;
  }
  if (Array.isArray(payload?.costs)) state.costs = payload.costs;
  setServiceZones(payload?.deliveryZones);
  state.loaded = true;
  state.error = null;
  notifyCatalogUpdated();
}

/**
 * Read-only accessors for the catalog plus the single write-through sync from
 * the backend. All getters are synchronous and return data that was previously
 * loaded with fetchFromDatabase(); until then they return empty collections.
 */
export const catalogService = {
  isLoaded(): boolean {
    return state.loaded;
  },

  getLoadError(): string | null {
    return state.error;
  },

  getHospitals(): Hospital[] {
    return state.hospitals;
  },

  getDoctors(): Doctor[] {
    return state.doctors;
  },

  getMedicines(): Medicine[] {
    return state.medicines;
  },

  getKnowledgeBase(): Record<string, Symptom> {
    return state.knowledgeBase;
  },

  getCosts(): CostItem[] {
    return state.costs;
  },

  getHospitalById(id: number): Hospital | undefined {
    return state.hospitals.find((h) => h.id === id);
  },

  getHospitalServices(hospitalId: number): HospitalServiceRate[] {
    return this.getHospitalById(hospitalId)?.services ?? [];
  },

  /**
   * Applies a hospital record received from the backend (e.g. after an admin
   * update) to the in-memory catalog. Hospital writes go through the admin
   * panel, which calls the backend's authenticated /admin/* endpoints.
   */
  upsertHospitalFromBackend(incoming: Hospital): Hospital[] {
    const exists = state.hospitals.some((h) => h.id === incoming.id);
    state.hospitals = exists
      ? state.hospitals.map((h) =>
          h.id === incoming.id ? { ...h, ...incoming } : h
        )
      : [...state.hospitals, incoming];
    notifyCatalogUpdated();
    return state.hospitals;
  },

  /**
   * Replaces the hospital list in the in-memory catalog from a backend response.
   */
  syncCatalogFromBackend(hospitals: Hospital[]): void {
    if (!Array.isArray(hospitals) || hospitals.length === 0) return;
    state.hospitals = hospitals;
    notifyCatalogUpdated();
  },

  /**
   * Loads the full catalog (hospitals, doctors, medicines, symptom knowledge
   * base, cost tables) from the backend database into memory and notifies
   * listeners. On failure the error is recorded so callers can render a retry
   * state; collections stay empty rather than falling back to stale data.
   */
  async fetchFromDatabase(): Promise<DB> {
    try {
      const res = await apiClient.request<{
        success: boolean;
        data?: Partial<DB>;
      }>("/catalog");
      if (!res?.data) {
        throw new Error("ক্যাটালগ ডেটাবেস থেকে লোড করা যায়নি।");
      }
      applyCatalog(res.data);
    } catch (err) {
      state.loaded = true;
      state.error =
        err instanceof Error
          ? err.message
          : "ক্যাটালগ ডেটাবেস থেকে লোড করা যায়নি।";
      notifyCatalogUpdated();
    }
    return {
      hospitals: this.getHospitals(),
      doctors: this.getDoctors(),
      medicines: this.getMedicines(),
      knowledgeBase: this.getKnowledgeBase(),
      costs: this.getCosts(),
    };
  },
};
