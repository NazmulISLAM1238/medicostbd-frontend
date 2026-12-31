import { ShieldAlert, PhoneCall, Siren, Mail, MapPin } from "lucide-react";
import { Link } from "react-router-dom";

/*
 * TODO(launch) — এখানে আপনার প্রতিষ্ঠানের আসল তথ্য বসান:
 *   1. SOCIAL_LINKS — আপনার ফেসবুক/ইউটিউব/লিংকডইন/ইনস্টাগ্রাম পেজ
 *   2. COMPANY      — ট্রেড লাইসেন্স/RJSC/BIN নম্বর, অফিস ঠিকানা, ইমেইল
 *   3. CONTACT_MAIL — অফিসিয়াল সাপোর্ট ইমেইল (support@medicostbd.com)
 *   4. footer logo  — /logo.svg ইতিমধ্যেই ব্যবহার হচ্ছে
 * এই তথ্যগুলো বাংলা একাডেমি/প্রতিষ্ঠান নিবন্ধনের সাথে মিলিয়ে দিন।
 */
const SOCIAL_LINKS: { label: string; href: string; src: string }[] = [
  // TODO(launch): href-গুলো আপনার আসল পেজ দিয়ে বদলান
  { label: "Facebook", href: "https://www.facebook.com/medicostbd", src: "/brands/facebook.svg" },
  { label: "YouTube", href: "https://www.youtube.com/@medicostbd", src: "/brands/youtube.svg" },
  { label: "LinkedIn", href: "https://www.linkedin.com/company/medicostbd", src: "/brands/linkedin.svg" },
];

const CONTACT_MAIL = "support@medicostbd.com"; // TODO(launch): আসল সাপোর্ট ইমেইল
const OFFICE_ADDRESS = "ঢাকা, বাংলাদেশ"; // TODO(launch): অফিসের পূর্ণ ঠিকানা

const PLATFORM_LINKS = [
  { to: "/cost-estimator", label: "খরচ তুলনা ও ক্যালকুলেটর" },
  { to: "/pharmacy", label: "অনলাইন ফার্মেসি" },
  { to: "/profile", label: "প্রোফাইল ও অর্ডার ইতিহাস" },
  { to: "/", label: "AI লক্ষণ বিশ্লেষক" },
];

const ACCEPTED_PAYMENT_LOGOS = [
  { src: "/brands/sslcommerz.png", alt: "SSLCommerz" },
  { src: "/brands/sonali.png", alt: "Sonali Payment Gateway" },
  { src: "/brands/bkash.svg", alt: "bKash" },
  { src: "/brands/nagad.svg", alt: "Nagad" },
  { src: "/brands/rocket.svg", alt: "Rocket" },
  { src: "/brands/upay.svg", alt: "upay" },
  { src: "/brands/visa.svg", alt: "Visa" },
  { src: "/brands/mastercard.svg", alt: "Mastercard" },
  { src: "/brands/cod.svg", alt: "Cash on Delivery" },
];

export default function Footer() {
  return (
    <footer className="print:hidden bg-slate-900 text-slate-300 mt-14 border-t border-slate-800 text-xs">
      <div className="max-w-6xl mx-auto px-4 pt-10 pb-6 space-y-8">
        {/* Emergency / helpline strip */}
        <div className="bg-slate-800/90 border border-slate-700 rounded-xl p-3.5 sm:p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <ShieldAlert
              size={18}
              className="text-amber-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p className="text-slate-200 leading-relaxed">
              <strong className="text-amber-300">চিকিৎসা সতর্কতা:</strong>{" "}
              MediCostBD-এর কোনো তথ্য, খরচের হিসাব বা এআই বিশ্লেষণ রেজিস্টার্ড
              চিকিৎসকের (BM&DC নিবন্ধিত ডাক্তার) পরামর্শ বা রোগ নির্ণয়ের বিকল্প
              নয়। যেকোনো ওষুধ সেবনের পূর্বে অবশ্যই ডাক্তারের পরামর্শ নিন।
            </p>
          </div>
          <div className="flex w-full flex-wrap items-center justify-center gap-2 self-stretch rounded-lg border border-slate-700 bg-slate-900/90 px-3 py-2 sm:w-auto sm:shrink-0 sm:flex-nowrap sm:justify-start sm:self-center sm:gap-3">
            <PhoneCall size={15} className="text-brand-400 shrink-0" />
            <span className="text-center sm:text-left sm:whitespace-nowrap">
              স্বাস্থ্য বাতায়ন:{" "}
              <strong className="text-brand-400 tabular-nums">16263</strong> •
              জরুরি সেবা:{" "}
              <strong className="text-rose-400 tabular-nums">999</strong>
            </span>
          </div>
        </div>

        {/* Main footer grid */}
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-12">
          {/* Brand + social */}
          <div className="lg:col-span-4 space-y-3">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <img src="/logo-footer.svg" alt="MediCostBD" className="h-11 w-auto" width="160" height="32" />
            </Link>
            <p className="text-slate-400 leading-relaxed">
              বাংলাদেশের হাসপাতাল, ডাক্তার সিরিয়াল, স্বাস্থ্য পরীক্ষার
              আনুমানিক খরচ, এআই লক্ষণ বিশ্লেষণ ও অনলাইন ফার্মেসি — সব এক জায়গায়।
            </p>
            <div className="flex items-center gap-2 pt-1">
              {SOCIAL_LINKS.map(({ label, href, src }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`MediCostBD — ${label}`}
                  className="w-9 h-9 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center transition hover:bg-brand-700 hover:border-brand-600"
                >
                  <img src={src} alt="" aria-hidden="true" className="h-4 w-4 brightness-0 invert" />
                </a>
              ))}
            </div>
          </div>

          {/* Platform links */}
          <nav className="lg:col-span-2 space-y-2" aria-label="প্ল্যাটফর্ম">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">প্ল্যাটফর্ম</h2>
            <ul className="space-y-1.5">
              {PLATFORM_LINKS.map(({ to, label }) => (
                <li key={to + label}>
                  <Link to={to} className="text-slate-400 hover:text-white transition">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Contact */}
          <div className="lg:col-span-3 space-y-2">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">যোগাযোগ</h2>
            <ul className="space-y-1.5 text-slate-400">
              <li className="flex items-center gap-2">
                <Siren size={13} className="text-rose-400 shrink-0" />
                জরুরি হটলাইন: <a className="text-slate-200 font-semibold hover:text-white" href="tel:999">999</a>
              </li>
              <li className="flex items-center gap-2">
                <PhoneCall size={13} className="text-brand-400 shrink-0" />
                স্বাস্থ্য বাতায়ন: <a className="text-slate-200 font-semibold hover:text-white" href="tel:16263">16263</a>
              </li>
              <li className="flex items-center gap-2">
                <Mail size={13} className="text-brand-400 shrink-0" />
                <a className="hover:text-white transition" href={`mailto:${CONTACT_MAIL}`}>{CONTACT_MAIL}</a>
              </li>
              <li className="flex items-start gap-2">
                <MapPin size={13} className="text-brand-400 shrink-0 mt-0.5" />
                <span>{OFFICE_ADDRESS}</span>
              </li>
            </ul>
          </div>

          {/* Accepted payments with logos */}
          <div className="lg:col-span-3 space-y-2">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">গ্রহণযোগ্য পেমেন্ট</h2>
            <div className="flex flex-wrap items-center gap-2">
              {ACCEPTED_PAYMENT_LOGOS.map(({ src, alt }) => (
                <span
                  key={src}
                  className="rounded-md bg-white border border-slate-200 p-1"
                  title={alt}
                >
                  <img src={src} alt={alt} loading="lazy" className="h-6 w-auto rounded-[3px]" width="28" height="28" />
                </span>
              ))}
            </div>
            <p className="text-[10px] text-slate-500 leading-relaxed">
              সকল অনলাইন পেমেন্ট SSL এনক্রিপ্টেড; কার্ড/PIN/OTP কখনো MediCostBD-তে সংরক্ষিত হয় না।
            </p>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-slate-400 pt-4 border-t border-slate-800">
          <p>
            © {new Date().getFullYear()}{" "}
            <strong className="text-white">MediCostBD</strong> — সর্বস্বত্ব
            সংরক্ষিত।
          </p>
          {/*
            TODO(launch): নিচে প্রতিষ্ঠানের আইনি তথ্য বসান, যেমন:
            RJSC রেজিস্ট্রেশন নম্বর • ট্রেড লাইসেন্স • BIN: ০০০০০০০০০-০০০০
            এবং শর্তাবলী / গোপনীয়তা পেজের লিংক (বানাতে চাইলে পৃষ্ঠা যোগ করুন)।
          */}
          <p className="text-[11px] text-slate-500 text-center sm:text-right">
            নিরাপদ এনক্রিপ্টেড পেমেন্ট গেটওয়ে • গোপনীয়তা ও ডেটা সুরক্ষা নীতিমালা
          </p>
        </div>
      </div>
    </footer>
  );
}
