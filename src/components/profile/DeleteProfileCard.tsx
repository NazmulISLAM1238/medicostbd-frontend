import { useState } from "react";
import { Trash2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { authService } from "@/services/auth.service";

export default function DeleteProfileCard() {
  const { user, logout } = useAuth();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!user) return null;

  async function onDelete() {
    setBusy(true);
    setError("");
    try {
      // The backend also deletes the user's medical vault documents in the same operation.
      await authService.deleteAccount();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "প্রোফাইল মুছে ফেলা যায়নি। আবার চেষ্টা করুন।"
      );
      setBusy(false);
      return;
    }

    setBusy(false);
    logout();
  }

  return (
    <section className="card border-rose-200 p-5 sm:p-6 space-y-3">
      <div>
        <h2 className="font-bold text-slate-900">প্রোফাইল মুছে ফেলুন</h2>
        <p className="mt-1 text-sm text-slate-600">
          আপনার অ্যাকাউন্ট, স্বাস্থ্য প্রোফাইল এবং ডেটাবেসে সংরক্ষিত সব
          মেডিকেল রিপোর্ট ও প্রেসক্রিপশন স্থায়ীভাবে মুছে যাবে। আগের অর্ডার ও
          সিরিয়ালের রেকর্ড সংরক্ষিত থাকতে পারে।
        </p>
      </div>

      {error && (
        <p role="alert" className="text-sm font-semibold text-rose-700">
          {error}
        </p>
      )}

      {confirming ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="w-full text-sm font-semibold text-rose-800">
            এই কাজটি স্থায়ীভাবে করা হবে। আপনি কি নিশ্চিত?
          </p>
          <button
            type="button"
            onClick={() => void onDelete()}
            disabled={busy}
            className="btn-danger"
          >
            <Trash2 size={15} />
            {busy ? "মুছে ফেলা হচ্ছে…" : "হ্যাঁ, প্রোফাইল মুছুন"}
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            disabled={busy}
            className="btn-secondary"
          >
            বাতিল
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="btn-secondary !py-2 text-rose-700 hover:bg-rose-50 border-rose-200"
        >
          <Trash2 size={15} />
          প্রোফাইল মুছুন
        </button>
      )}
    </section>
  );
}
