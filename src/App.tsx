import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { RefreshCw, Database } from "lucide-react";
import { AuthProvider } from "@/context/AuthContext";
import { catalogService } from "@/services/catalog.service";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import AuthModal from "@/components/auth/AuthModal";
import HomePage from "@/pages/HomePage";
import CostEstimatorPage from "@/pages/CostEstimatorPage";
import PharmacyPage from "@/pages/PharmacyPage";
import ProfilePage from "@/pages/ProfilePage";
import ReceiptPage from "@/pages/ReceiptPage";

export default function App() {
  const [catalogLoaded, setCatalogLoaded] = useState(() =>
    catalogService.isLoaded()
  );
  const [catalogError, setCatalogError] = useState(() =>
    catalogService.getLoadError()
  );

  useEffect(() => {
    let active = true;
    void catalogService.fetchFromDatabase().then(() => {
      if (!active) return;
      setCatalogLoaded(true);
      setCatalogError(catalogService.getLoadError());
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <BrowserRouter>
      <AuthProvider>
        <div className="min-h-screen min-w-0 flex flex-col bg-slate-50 text-slate-800">
          <Header />
          {!catalogLoaded ? (
            <main
              role="status"
              aria-live="polite"
              className="flex-grow grid place-items-center px-6 py-24"
            >
              <div className="flex flex-col items-center gap-3 text-center">
                <RefreshCw
                  size={28}
                  className="animate-spin text-brand-600"
                  aria-hidden="true"
                />
                <p className="text-sm font-semibold text-slate-600">
                  ডেটাবেস থেকে তথ্য লোড হচ্ছে…
                </p>
              </div>
            </main>
          ) : catalogError ? (
            <main className="flex-grow grid place-items-center px-6 py-24">
              <div className="card max-w-md p-8 text-center space-y-4">
                <Database size={32} className="mx-auto text-rose-500" aria-hidden="true" />
                <h1 className="text-lg font-bold text-slate-900">
                  ডেটাবেসের সাথে সংযোগ করা যায়নি
                </h1>
                <p role="alert" className="text-sm text-slate-600">
                  {catalogError}
                </p>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="btn-primary"
                >
                  আবার চেষ্টা করুন
                </button>
              </div>
            </main>
          ) : (
            <div className="min-w-0 flex-grow">
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/cost-estimator" element={<CostEstimatorPage />} />
                <Route path="/pharmacy" element={<PharmacyPage />} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/receipt/:id" element={<ReceiptPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </div>
          )}
          <Footer />
          <AuthModal />
        </div>
      </AuthProvider>
    </BrowserRouter>
  );
}
