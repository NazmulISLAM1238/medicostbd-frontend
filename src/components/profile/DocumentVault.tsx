import { useEffect, useState, FormEvent } from "react";
import { FileText, Trash2, Eye, Download, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { documentsService, StoredDoc } from "@/services/documents.service";
import { DISCLAIMERS } from "@/lib/constants";
import { formatDate } from "@/lib/utils";
import MedicalDisclaimer from "@/components/common/MedicalDisclaimer";
import type { DocKind } from "@/types";

const KINDS: Record<DocKind, string> = {
  report: "রিপোর্ট",
  prescription: "প্রেসক্রিপশন",
};

export default function DocumentVault() {
  const { user } = useAuth();
  const [docs, setDocs] = useState<StoredDoc[]>([]);
  const [filter, setFilter] = useState<DocKind | "all">("all");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<{
    doc: StoredDoc;
    url: string;
  } | null>(null);
  const [previewLoadingId, setPreviewLoadingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const load = async () => {
    if (!user) {
      setDocs([]);
      return;
    }
    try {
      setDocs(await documentsService.list());
    } catch {
      setError("ডকুমেন্ট তালিকা ডেটাবেস থেকে লোড করা যায়নি।");
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    return () => {
      if (previewDoc?.url) {
        URL.revokeObjectURL(previewDoc.url);
      }
    };
  }, [previewDoc]);

  async function onAdd(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const file = f.get("file") as File;

    if (!file || !file.size) {
      setError("অনুগ্রহ করে একটি ফাইল নির্বাচন করুন।");
      return;
    }

    setBusy(true);
    setError("");
    try {
      await documentsService.add(
        {
          kind: f.get("kind") as DocKind,
          title: String(f.get("title") ?? "").trim(),
          date: String(f.get("date") ?? ""),
          doctor: String(f.get("doctor") ?? "").trim() || undefined,
          note: String(f.get("note") ?? "").trim() || undefined,
        },
        file
      );
      form.reset();
      await load();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "ডকুমেন্ট সেভ করা যায়নি। আবার চেষ্টা করুন।"
      );
    } finally {
      setBusy(false);
    }
  }

  async function openPreview(d: StoredDoc) {
    if (previewDoc?.url) {
      URL.revokeObjectURL(previewDoc.url);
    }
    setPreviewLoadingId(d.id);
    setError("");
    try {
      const blob = await documentsService.fetchFileBlob(d.id);
      const url = URL.createObjectURL(blob);
      setPreviewDoc({ doc: d, url });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "ডকুমেন্টটি লোড করা যায়নি। আবার চেষ্টা করুন।"
      );
    } finally {
      setPreviewLoadingId(null);
    }
  }

  function closePreview() {
    if (previewDoc?.url) {
      URL.revokeObjectURL(previewDoc.url);
    }
    setPreviewDoc(null);
  }

  async function handleRemove(id: string) {
    await documentsService.remove(id);
    setConfirmDeleteId(null);
    await load();
  }

  const shown =
    filter === "all" ? docs : docs.filter((d) => d.kind === filter);

  return (
    <div className="space-y-6">
      <form onSubmit={onAdd} className="card p-5 sm:p-6 grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <h2 className="font-bold text-slate-900">
            নতুন মেডিকেল রিপোর্ট বা প্রেসক্রিপশন সংরক্ষণ করুন
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            JPG, PNG, WebP বা PDF ফাইল আপলোড করা যাবে। সর্বোচ্চ 5 MB; আপলোডের
            আগে ফাইলের নিরাপত্তা যাচাই করা হয়।
          </p>
        </div>

        <select name="kind" aria-label="ডকুমেন্টের ধরন" className="input">
          {(Object.keys(KINDS) as DocKind[]).map((k) => (
            <option key={k} value={k}>
              {KINDS[k]}
            </option>
          ))}
        </select>

        <input
          name="title"
          required
          placeholder="শিরোনাম (যেমন: CBC ব্লাড রিপোর্ট)"
          className="input"
        />

        <input
          name="date"
          type="date"
          required
          defaultValue={new Date().toISOString().slice(0, 10)}
          aria-label="তারিখ"
          className="input"
        />

        <input
          name="doctor"
          placeholder="ডাক্তার বা হাসপাতালের নাম (ঐচ্ছিক)"
          className="input"
        />

        <textarea
          name="note"
          rows={2}
          placeholder="অতিরিক্ত নোট (ঐচ্ছিক)"
          className="input sm:col-span-2"
        />

        <input
          name="file"
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          required
          aria-label="ফাইল আপলোড"
          className="input sm:col-span-2 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:text-brand-700 file:font-semibold file:px-3 file:py-1 file:cursor-pointer"
        />

        {error && (
          <p
            role="alert"
            className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2 sm:col-span-2"
          >
            {error}
          </p>
        )}

        <button disabled={busy} type="submit" className="btn-primary sm:col-span-2">
          {busy ? "যাচাই ও সংরক্ষণ হচ্ছে..." : "সংরক্ষণ করুন"}
        </button>

        <div className="sm:col-span-2">
          <MedicalDisclaimer
            variant="privacy"
            text={DISCLAIMERS.vaultPrivacy}
            compact
          />
        </div>
      </form>

      <div className="space-y-3">
        <div className="flex gap-1.5 p-1 bg-slate-200/70 rounded-xl max-w-xs">
          {(["all", "report", "prescription"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              aria-pressed={filter === k}
              className={`flex-1 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                filter === k
                  ? "bg-white text-brand-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {k === "all" ? "সব" : KINDS[k]}
            </button>
          ))}
        </div>

        {shown.length === 0 ? (
          <p className="card p-10 text-center text-sm text-slate-500">
            এখনো কোনো রিপোর্ট বা প্রেসক্রিপশন সংরক্ষণ করা হয়নি।
          </p>
        ) : (
          <ul className="space-y-3">
            {shown.map((d) => (
              <li
                key={d.id}
                className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <FileText
                    size={20}
                    className="text-brand-600 mt-0.5 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900">
                      {d.title}{" "}
                      <span className="ml-1.5 text-xs font-semibold text-brand-700">
                        · {KINDS[d.kind]}
                      </span>
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {formatDate(d.date)}
                      {d.doctor && ` · ${d.doctor}`} · {d.fileName} (
                      {Math.max(1, Math.round(d.size / 1024)).toLocaleString(
                        "en-US"
                      )}{" "}
                      KB)
                    </p>
                    {d.note && (
                      <p className="text-xs sm:text-sm text-slate-600 mt-1">
                        {d.note}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => void openPreview(d)}
                    disabled={previewLoadingId === d.id}
                    className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 border border-brand-200 bg-brand-50 hover:bg-brand-100 rounded-lg px-3 py-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Eye size={14} />
                    {previewLoadingId === d.id ? "লোড হচ্ছে…" : "দেখুন"}
                  </button>

                  {confirmDeleteId === d.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleRemove(d.id)}
                        className="text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg px-2.5 py-1.5 cursor-pointer"
                      >
                        নিশ্চিত মুছুন
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg px-2 py-1.5 cursor-pointer"
                      >
                        না
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(d.id)}
                      aria-label={`${d.title} মুছুন`}
                      className="p-2.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Safe In-App Document Preview Modal (avoids window.open popup blocking) */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={closePreview}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={previewDoc.doc.title}
            className="card flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden shadow-2xl sm:max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-bold text-slate-900 truncate">
                  {previewDoc.doc.title}
                </h3>
                <p className="text-xs text-slate-500">
                  {KINDS[previewDoc.doc.kind]} · {formatDate(previewDoc.doc.date)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={previewDoc.url}
                  download={previewDoc.doc.fileName}
                  className="btn-secondary !py-1.5 !px-3 text-xs"
                >
                  <Download size={14} />
                  ডাউনলোড
                </a>
                <button
                  type="button"
                  onClick={closePreview}
                  aria-label="প্রিভিউ বন্ধ করুন"
                  className="p-2.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-slate-100 p-4 sm:min-h-[300px]">
              {previewDoc.doc.mime.startsWith("image/") ? (
                <img
                  src={previewDoc.url}
                  alt={previewDoc.doc.title}
                  className="max-h-[70dvh] max-w-full rounded-lg object-contain shadow-xs sm:max-h-[70vh]"
                />
              ) : (
                <iframe
                  src={previewDoc.url}
                  title={previewDoc.doc.title}
                  className="h-[70dvh] w-full rounded-lg border border-slate-200 bg-white sm:h-[70vh]"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
