import { Link, useLocation } from "react-router-dom";
import { Pill, UserRound, Calculator, PhoneCall, Siren } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/hooks/useCart";

export default function Header() {
  const { user, ready, openAuth } = useAuth();
  const cart = useCart();
  const location = useLocation();

  const isPharmacy = location.pathname.startsWith("/pharmacy");
  const isProfile = location.pathname.startsWith("/profile");
  const isCostEstimator = location.pathname.startsWith("/cost-estimator");

  return (
    <header className="print:hidden bg-white/95 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-40">
      {/* Utility strip — top bar with hotline (professional sites-এ standard) */}
      <div className="hidden md:block bg-slate-900 text-slate-300 text-[11px] leading-none">
        <div className="max-w-6xl mx-auto px-4 h-8 flex items-center justify-between gap-4">
          <span className="font-medium tracking-wide">MediCostBD — বাংলাদেশের হাসপাতাল, ডাক্তার সিরিয়াল ও অনলাইন ফার্মেসি</span>
          <span className="flex items-center gap-4">
            <span className="flex items-center gap-1.5"><PhoneCall size={11} className="text-brand-400" /> স্বাস্থ্য বাতায়ন <strong className="text-brand-300 tabular-nums">16263</strong></span>
            <span className="flex items-center gap-1.5"><Siren size={11} className="text-rose-400" /> জরুরি সেবা <strong className="text-rose-300 tabular-nums">999</strong></span>
          </span>
        </div>
      </div>
      <div className="max-w-6xl mx-auto px-3 sm:px-4 h-16 flex justify-between items-center gap-2 sm:gap-3">
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <Link to="/" aria-label="MediCostBD — হোমপেজ" className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <img
              src="/logo-mark.svg"
              alt="MediCostBD লোগো"
              width="40"
              height="40"
              className="w-9 h-9 sm:w-10 sm:h-10 drop-shadow-sm"
            />
            <div className="hidden min-[400px]:block">
              <div className="font-bold text-lg sm:text-xl tracking-tight leading-none">
                <span className="text-brand-700">MediCost</span>BD
              </div>
              <span className="hidden sm:block text-[11px] text-slate-500 mt-0.5 font-medium">
                স্বাস্থ্যসেবা ও খরচের সহজ হিসাব
              </span>
            </div>
          </Link>
        </div>

        <nav
          aria-label="প্রধান মেনু"
          className="flex items-center gap-0.5 min-[480px]:gap-1 sm:gap-3"
        >
          <Link
            to="/cost-estimator"
            aria-label="খরচ তুলনা ও ক্যালকুলেটর"
            className={`flex items-center gap-1.5 px-2 sm:px-3.5 py-2 min-h-[44px] rounded-xl text-xs sm:text-sm font-bold transition whitespace-nowrap ${
              isCostEstimator
                ? "bg-brand-50 text-brand-700 border border-brand-200"
                : "text-slate-700 hover:text-brand-700 hover:bg-slate-100"
            }`}
          >
            <Calculator size={16} className="text-brand-600 shrink-0" />
            <span className="hidden min-[480px]:inline">খরচ তুলনা</span>
          </Link>
          {ready &&
            (user ? (
              <Link
                to="/profile"
                className={`flex items-center gap-2 text-xs sm:text-sm font-bold px-3 sm:px-3.5 py-2 min-h-[44px] rounded-xl border transition whitespace-nowrap ${
                  isProfile
                    ? "bg-brand-600 text-white border-brand-600"
                    : "text-brand-700 bg-brand-50 hover:bg-brand-100 border-brand-200"
                }`}
              >
                {user.photo ? (
                  <img
                    src={user.photo}
                    alt={user.name}
                    referrerPolicy="no-referrer"
                    className="w-5 h-5 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <UserRound size={15} className="shrink-0" />
                )}
                <span title={user.name} className="max-w-[5rem] sm:max-w-[7rem] truncate">
                  {user.name}
                </span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={openAuth}
                className="text-xs sm:text-sm font-bold text-brand-700 bg-brand-50 hover:bg-brand-100 px-2.5 sm:px-3.5 py-2 min-h-[44px] rounded-xl border border-brand-200 transition whitespace-nowrap cursor-pointer inline-flex items-center"
              >
                লগইন
              </button>
            ))}

          <Link
            to="/pharmacy"
            aria-label={`ফার্মেসি${cart.count > 0 ? `, কার্টে ${cart.count}টি ওষুধ` : ""}`}
            className={`relative flex items-center gap-1.5 px-2 sm:px-3.5 py-2 min-h-[44px] rounded-xl text-xs sm:text-sm font-bold transition whitespace-nowrap ${
              isPharmacy
                ? "bg-brand-50 text-brand-700 border border-brand-200"
                : "text-slate-700 hover:text-brand-700 hover:bg-slate-100"
            }`}
          >
            <Pill size={16} className="text-brand-600 shrink-0" />
            <span className="hidden min-[400px]:inline">ফার্মেসি</span>
            {cart.count > 0 && (
              <span
                aria-label={`কার্টে ${cart.count}টি ওষুধ`}
                className="ml-0.5 bg-brand-600 text-white text-[11px] font-bold px-1.5 py-0.2 rounded-md tabular-nums"
              >
                {cart.count}
              </span>
            )}
          </Link>

        </nav>
      </div>
    </header>
  );
}
