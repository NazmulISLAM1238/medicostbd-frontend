import { useEffect, useState } from "react";
import {
  catalogService,
  CATALOG_UPDATED_EVENT,
} from "@/services/catalog.service";
import type { Hospital, Symptom } from "@/types";

/**
 * Live, catalog-backed hospitals + knowledge base. Mirrors the pattern used
 * by TierExplorer: synchronous getters for the initial render, then a
 * CATALOG_UPDATED_EVENT subscription so admin edits appear without a reload.
 */
export function useCatalogData() {
  const [hospitals, setHospitals] = useState<Hospital[]>(() =>
    catalogService.getHospitals()
  );
  const [knowledgeBase, setKnowledgeBase] = useState<
    Record<string, Symptom>
  >(() => catalogService.getKnowledgeBase());

  useEffect(() => {
    const sync = () => {
      setHospitals(catalogService.getHospitals());
      setKnowledgeBase(catalogService.getKnowledgeBase());
    };
    window.addEventListener(CATALOG_UPDATED_EVENT, sync);
    return () => window.removeEventListener(CATALOG_UPDATED_EVENT, sync);
  }, []);

  return { hospitals, knowledgeBase };
}
