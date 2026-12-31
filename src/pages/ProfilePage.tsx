import { useSearchParams } from "react-router-dom";
import { UserCheck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import ProfileCard from "@/components/profile/ProfileCard";
import DeleteProfileCard from "@/components/profile/DeleteProfileCard";
import OrderHistory from "@/components/profile/OrderHistory";
import DocumentVault from "@/components/profile/DocumentVault";

const TABS = [
  ["orders", "অর্ডার ও সিরিয়াল ইতিহাস"],
  ["docs", "রিপোর্ট ও প্রেসক্রিপশন ভল্ট"],
] as const;

export default function ProfilePage() {
  const { user, ready, openAuth } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab: (typeof TABS)[number][0] =
    searchParams.get("tab") === "docs" ? "docs" : "orders";

  function handleTabChange(nextTab: (typeof TABS)[number][0]) {
    if (nextTab === tab) return;
    if (nextTab === "docs") {
      setSearchParams({ tab: "docs" });
    } else {
      setSearchParams({});
    }
  }

  if (!ready) return null;

  if (!user) {
    return (
      <main className="max-w-lg mx-auto px-4 py-10 sm:py-14 space-y-5">
        <div className="card p-8 space-y-4 text-center">
          <div className="w-12 h-12 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center mx-auto">
            <UserCheck size={24} />
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            রোগীর প্রোফাইল ও মেডিকেল ভল্ট
          </h1>
          <p className="text-sm text-slate-600">
            আপনার স্বাস্থ্য তথ্য, ওষুধের অর্ডার ইতিহাস, ডাক্তার সিরিয়াল এবং
            মেডিকেল রিপোর্ট দেখতে বা সংরক্ষণ করতে লগইন করুন।
          </p>
          <button type="button" onClick={openAuth} className="btn-primary">
            লগইন / নতুন অ্যাকাউন্ট
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-6xl mx-auto px-3 sm:px-4 py-6 sm:py-8 space-y-6">
      <ProfileCard />
      <DeleteProfileCard />

      <div
        role="tablist"
        aria-label="প্রোফাইল বিভাগ"
        className="grid max-w-md grid-cols-2 gap-1 rounded-xl bg-slate-200/70 p-1 sm:flex"
      >
        {TABS.map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => handleTabChange(k)}
            className={`min-w-0 rounded-lg px-2 py-2.5 text-center text-xs font-bold leading-tight transition cursor-pointer sm:flex-1 sm:px-3 sm:text-sm sm:leading-normal sm:whitespace-nowrap ${
              tab === k
                ? "bg-brand-600 text-white shadow-xs"
                : "text-slate-600 hover:bg-white/60 hover:text-slate-900"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "orders" ? <OrderHistory /> : <DocumentVault />}
    </main>
  );
}
