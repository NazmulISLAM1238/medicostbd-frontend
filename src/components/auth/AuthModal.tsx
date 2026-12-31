import { useEffect, useState, FormEvent } from "react";
import { X, ShieldCheck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { DISTRICTS } from "@/lib/constants";
import { isValidBdPhone, normalizeBdPhone } from "@/lib/security";

type Mode = "login" | "register";

export default function AuthModal() {
  const {
    authOpen,
    closeAuth,
    login,
    register,
    resendRegistrationOtp,
    verifyRegistrationOtp,
  } = useAuth();
  const [mode, setMode] = useState<Mode>("login");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [otpRequested, setOtpRequested] = useState(false);
  const [pendingPhone, setPendingPhone] = useState("");

  useEffect(() => {
    if (!authOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeAuth();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [authOpen, closeAuth]);

  if (!authOpen) return null;

  const go = (m: Mode) => {
    setMode(m);
    setError("");
    setInfo("");
    setOtpRequested(false);
    setPendingPhone("");
  };

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setInfo("");
    const f = new FormData(e.currentTarget);
    const enteredPhone = otpRequested
      ? pendingPhone
      : String(f.get("phone") ?? "").trim();
    const ph = normalizeBdPhone(enteredPhone);
    const pw = String(f.get("password") ?? "");
    const otp = String(f.get("otp") ?? "").trim();

    if (
      (mode === "register" || otpRequested) &&
      !isValidBdPhone(ph)
    ) {
      setError("সঠিক 11 ডিজিটের মোবাইল নম্বর দিন (01XXXXXXXXX)।");
      return;
    }
    if (
      mode === "login" &&
      !isValidBdPhone(ph) &&
      !/^[A-Z0-9][A-Z0-9_-]{2,31}$/i.test(enteredPhone)
    ) {
      setError("সঠিক মোবাইল নম্বর দিন।");
      return;
    }
    if (otpRequested && !/^\d{6}$/.test(otp)) {
      setError("৬ সংখ্যার OTP দিন।");
      return;
    }
    if (!otpRequested && (!pw || (mode === "register" && pw.length < 8))) {
      setError(
        mode === "register"
          ? "পাসওয়ার্ড কমপক্ষে 8 অক্ষরের হতে হবে।"
          : "পাসওয়ার্ড দিন।"
      );
      return;
    }

    setBusy(true);
    try {
      if (mode === "login") {
        await login(isValidBdPhone(ph) ? ph : enteredPhone, pw);
      } else if (otpRequested) {
        await verifyRegistrationOtp(ph, otp);
      } else {
        await register({
          name: String(f.get("name") ?? "").trim(),
          phone: ph,
          district: String(f.get("district") ?? ""),
          password: pw,
        });
        setPendingPhone(ph);
        setOtpRequested(true);
        setInfo(`+88 ${ph} নম্বরে OTP পাঠানো হয়েছে।`);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "কিছু ভুল হয়েছে, অনুগ্রহ করে আবার চেষ্টা করুন।"
      );
    } finally {
      setBusy(false);
    }
  }

  async function onResendOtp() {
    setError("");
    setInfo("");
    setBusy(true);
    try {
      await resendRegistrationOtp(pendingPhone);
      setInfo(`+88 ${pendingPhone} নম্বরে নতুন OTP পাঠানো হয়েছে।`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "OTP পাঠানো যায়নি, অনুগ্রহ করে আবার চেষ্টা করুন।"
      );
    } finally {
      setBusy(false);
    }
  }

  const tab = (m: Mode, label: string) => (
    <button
      type="button"
      aria-pressed={mode === m}
      onClick={() => go(m)}
      className={`flex-1 py-2.5 rounded-lg text-sm font-bold transition cursor-pointer ${
        mode === m
          ? "bg-brand-600 text-white shadow-xs"
          : "text-slate-600 hover:bg-slate-200"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
      onClick={closeAuth}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        className="card w-full max-h-[92dvh] overflow-y-auto rounded-b-none p-5 pb-[env(safe-area-inset-bottom)] shadow-2xl sm:max-h-[92vh] sm:max-w-sm sm:rounded-b-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-4">
          <h2 id="auth-modal-title" className="text-lg font-bold text-slate-900">
            রোগীর প্রোফাইল ও অ্যাকাউন্ট
          </h2>
          <button
            type="button"
            onClick={closeAuth}
            aria-label="বন্ধ করুন"
            className="p-2.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex gap-1 p-1 bg-slate-100 rounded-xl mb-4">
          {tab("login", "লগইন")}
          {tab("register", "নতুন ইউজার")}
        </div>

        {info && (
          <p
            role="status"
            className="text-xs sm:text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5 mb-3"
          >
            {info}
          </p>
        )}

        <form
          key={`${mode}-${otpRequested ? "otp" : "details"}`}
          onSubmit={onSubmit}
          className="space-y-3"
          noValidate
        >
          {mode === "register" && !otpRequested && (
            <div>
              <label
                htmlFor="auth-name"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                আপনার পূর্ণ নাম
              </label>
              <input
                id="auth-name"
                name="name"
                required
                placeholder="আপনার নাম লিখুন"
                className="input"
                autoComplete="name"
              />
            </div>
          )}

          {(!otpRequested || mode === "login") && (
            <div>
              <label
                htmlFor="auth-phone"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                {mode === "login" ? "মোবাইল নম্বর" : "মোবাইল নম্বর"}
              </label>
              <input
                id="auth-phone"
                name="phone"
                type="tel"
                required
                placeholder={mode === "login" ? "মোবাইল নম্বর" : "01XXXXXXXXX"}
                className="input tabular-nums"
                autoComplete="tel"
              />
            </div>
          )}

          {mode === "register" && !otpRequested && (
            <div>
              <label
                htmlFor="auth-district"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                জেলা
              </label>
              <select
                id="auth-district"
                name="district"
                required
                defaultValue=""
                className="input"
              >
                <option value="" disabled>
                  জেলা নির্বাচন করুন
                </option>
                {DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          )}

          {mode === "register" && otpRequested && (
            <div>
              <label
                htmlFor="auth-otp"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                +88 {pendingPhone} নম্বরে পাঠানো ৬ সংখ্যার OTP
              </label>
              <input
                id="auth-otp"
                name="otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                autoFocus
                placeholder="৬ সংখ্যার কোড"
                className="input tabular-nums"
              />
            </div>
          )}

          {(!otpRequested || mode === "login") && (
            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                পাসওয়ার্ড
              </label>
              <input
                id="auth-password"
                name="password"
                type="password"
                required
                placeholder={mode === "register" ? "কমপক্ষে 8 অক্ষর" : undefined}
                className="input"
                autoComplete={
                  mode === "login" ? "current-password" : "new-password"
                }
              />
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2"
            >
              {error}
            </p>
          )}

          <button disabled={busy} type="submit" className="btn-primary w-full">
            {busy
              ? "অপেক্ষা করুন..."
              : mode === "login"
                ? "লগইন করুন"
                : otpRequested
                  ? "OTP যাচাই করে অ্যাকাউন্ট তৈরি করুন"
                  : "OTP পাঠিয়ে অ্যাকাউন্ট তৈরি করুন"}
          </button>

          {mode === "register" && otpRequested && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void onResendOtp()}
              className="w-full text-xs font-semibold text-brand-700 hover:underline py-1 cursor-pointer disabled:opacity-50"
            >
              আবার OTP পাঠান
            </button>
          )}

          <p className="text-[11px] text-slate-500 flex items-center justify-center gap-1 pt-1">
            <ShieldCheck size={13} className="text-brand-600 shrink-0" />
            <span>আপনার পাসওয়ার্ড অন্য কারও সাথে শেয়ার করবেন না</span>
          </p>

          {mode === "login" && (
            <button
              type="button"
              onClick={() =>
                setError(
                  "নিরাপদ SMS OTP সেবা যুক্ত না হওয়া পর্যন্ত পাসওয়ার্ড রিসেট বন্ধ আছে।"
                )
              }
              className="w-full text-xs font-semibold text-brand-700 hover:underline py-1 cursor-pointer"
            >
              পাসওয়ার্ড ভুলে গেছেন?
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
