import { useRef, useState, ChangeEvent, FormEvent } from "react";
import { Camera, Pencil, LogOut } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { DISTRICTS, DISCLAIMERS } from "@/lib/constants";
import { toAvatar } from "@/lib/image";
import { formatDate } from "@/lib/utils";
import MedicalDisclaimer from "@/components/common/MedicalDisclaimer";
import type { MedInfo } from "@/types";

const BLOOD = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const GENDER = ["পুরুষ", "মহিলা", "অন্যান্য"];

const TEXT_FIELDS: {
  name: keyof MedInfo;
  label: string;
  type?: string;
  placeholder?: string;
}[] = [
  { name: "age", label: "বয়স (বছর)", type: "number", placeholder: "যেমন: 32" },
  {
    name: "height",
    label: "উচ্চতা (সেমি)",
    type: "number",
    placeholder: "যেমন: 168",
  },
  {
    name: "weight",
    label: "ওজন (কেজি)",
    type: "number",
    placeholder: "যেমন: 65",
  },
  {
    name: "allergies",
    label: "ওষুধ বা খাবারে অ্যালার্জি",
    placeholder: "যেমন: পেনিসিলিন, চিংড়ি",
  },
  {
    name: "conditions",
    label: "দীর্ঘমেয়াদি রোগ",
    placeholder: "যেমন: ডায়াবেটিস, উচ্চ রক্তচাপ",
  },
  {
    name: "emergency",
    label: "জরুরি যোগাযোগ নম্বর",
    type: "tel",
    placeholder: "01XXXXXXXXX",
  },
];

const lbl = "block text-xs font-semibold text-slate-600 mb-1";

export default function ProfileCard() {
  const { user, updateProfile, logout } = useAuth();
  const [editing, setEditing] = useState(false);
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!user) return null;

  const setup = !user.setupDone;
  const form = setup || editing;
  const i = user.info;

  async function onPhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErr("শুধুমাত্র ছবির ফাইল আপলোড করা যাবে।");
      return;
    }
    try {
      await updateProfile({ photo: await toAvatar(file) });
      setErr("");
    } catch {
      setErr("ছবি আপলোড করা যায়নি। অন্য একটি ছবি দিয়ে চেষ্টা করুন।");
    }
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr("");
    const f = new FormData(e.currentTarget);
    const name = String(f.get("name") ?? "").trim();
    if (!name || name.length < 2) {
      setErr("আপনার পূর্ণ নাম লিখুন।");
      return;
    }
    const info: MedInfo = {};
    (
      ["bloodGroup", "gender", ...TEXT_FIELDS.map((x) => x.name)] as (keyof MedInfo)[]
    ).forEach((k) => {
      info[k] = String(f.get(k) ?? "").trim();
    });
    setSaving(true);
    try {
      await updateProfile({
        name,
        district: String(f.get("district") ?? user?.district ?? ""),
        setupDone: true,
        info,
      });
      setEditing(false);
    } catch {
      setErr("প্রোফাইল সেভ করা যায়নি। আবার চেষ্টা করুন।");
    } finally {
      setSaving(false);
    }
  }

  const view: [string, string | undefined][] = [
    ["ব্লাড গ্রুপ", i.bloodGroup],
    ["লিঙ্গ", i.gender],
    ["বয়স", i.age && `${i.age} বছর`],
    ["উচ্চতা", i.height && `${i.height} সেমি`],
    ["ওজন", i.weight && `${i.weight} কেজি`],
    ["অ্যালার্জি", i.allergies],
    ["দীর্ঘমেয়াদি রোগ", i.conditions],
    ["জরুরি যোগাযোগ", i.emergency],
  ];

  return (
    <section className="card p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row gap-4 sm:items-center">
        <div className="relative w-20 h-20 sm:w-24 sm:h-24 shrink-0">
          {user.photo ? (
            <img
              src={user.photo}
              alt={user.name}
              referrerPolicy="no-referrer"
              className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover border border-slate-200"
            />
          ) : (
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-brand-600 text-white flex items-center justify-center text-3xl font-bold">
              {user.name.charAt(0)}
            </div>
          )}
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            aria-label="প্রোফাইল ছবি পরিবর্তন করুন"
            className="absolute -bottom-1.5 -right-1.5 w-10 h-10 rounded-full bg-white border border-slate-300 shadow-xs flex items-center justify-center text-brand-700 hover:bg-brand-50 cursor-pointer"
          >
            <Camera size={15} />
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={onPhoto}
            className="hidden"
          />
        </div>

        <div className="flex-1 min-w-0">
          {setup ? (
            <>
              <h1 className="text-xl font-bold text-slate-900">
                আপনার স্বাস্থ্য প্রোফাইল সম্পূর্ণ করুন
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                আপনার ব্লাড গ্রুপ, অ্যালার্জি ও জরুরি তথ্য সংরক্ষণ করে রাখুন, যা
                পরবর্তীতে যেকোনো সময় এডিট করতে পারবেন।
              </p>
            </>
          ) : (
            <>
              <h1 title={user.name} className="text-xl font-bold text-slate-900 truncate">
                {user.name}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5 tabular-nums">
                {user.phone} · {user.district} · সদস্য:{" "}
                {formatDate(user.createdAt)}
              </p>
              {i.bloodGroup && (
                <p className="mt-1.5 text-xs font-bold text-rose-700">
                  ব্লাড গ্রুপ: {i.bloodGroup}
                </p>
              )}
            </>
          )}
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          {!form && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="btn-secondary !py-1.5 !px-3 text-xs"
            >
              <Pencil size={13} />
              এডিট
            </button>
          )}
          <button
            type="button"
            onClick={logout}
            className="btn-secondary !py-1.5 !px-3 text-xs text-rose-700 hover:bg-rose-50 border-rose-200"
          >
            <LogOut size={13} />
            লগআউট
          </button>
        </div>
      </div>

      {err && (
        <p role="alert" className="text-xs font-semibold text-rose-700">
          {err}
        </p>
      )}

      {form ? (
        <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-3 pt-2">
          <div>
            <label htmlFor="prof-name" className={lbl}>
              নাম
            </label>
            <input
              id="prof-name"
              name="name"
              required
              defaultValue={user.name}
              className="input"
            />
          </div>
          <div>
            <label htmlFor="prof-district" className={lbl}>
              জেলা
            </label>
            <select
              id="prof-district"
              name="district"
              defaultValue={user.district}
              className="input"
            >
              {DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="prof-bloodGroup" className={lbl}>
              ব্লাড গ্রুপ
            </label>
            <select
              id="prof-bloodGroup"
              name="bloodGroup"
              defaultValue={i.bloodGroup ?? ""}
              className="input"
            >
              <option value="">নির্বাচন করুন</option>
              {BLOOD.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="prof-gender" className={lbl}>
              লিঙ্গ
            </label>
            <select
              id="prof-gender"
              name="gender"
              defaultValue={i.gender ?? ""}
              className="input"
            >
              <option value="">নির্বাচন করুন</option>
              {GENDER.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          {TEXT_FIELDS.map((x) => (
            <div key={x.name}>
              <label htmlFor={`prof-${x.name}`} className={lbl}>
                {x.label}
              </label>
              <input
                id={`prof-${x.name}`}
                name={x.name}
                type={x.type ?? "text"}
                placeholder={x.placeholder}
                defaultValue={i[x.name] ?? ""}
                className="input"
              />
            </div>
          ))}
          <div className="sm:col-span-3 flex gap-2 pt-2">
            <button type="submit" disabled={saving} className="btn-primary disabled:opacity-60">
              {saving ? "সেভ হচ্ছে…" : "প্রোফাইল সেভ করুন"}
            </button>
            {!setup && (
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="btn-secondary"
              >
                বাতিল
              </button>
            )}
          </div>
        </form>
      ) : (
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
          {view.map(([k, v]) => (
            <div
              key={k}
              className="rounded-xl bg-slate-50 border border-slate-100 px-3.5 py-2.5"
            >
              <dt className="text-[11px] text-slate-500">{k}</dt>
              <dd title={v || "—"} className="text-sm font-semibold text-slate-800 mt-0.5 truncate">
                {v || "—"}
              </dd>
            </div>
          ))}
        </dl>
      )}

      <MedicalDisclaimer variant="privacy" text={DISCLAIMERS.vaultPrivacy} compact />
    </section>
  );
}
