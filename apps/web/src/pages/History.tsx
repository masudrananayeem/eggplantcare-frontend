import { useEffect, useRef, useState } from "react";
import { Clock3, Download, Eye, Trash2, X } from "lucide-react";
import type { User } from "firebase/auth";
import {
  auth, CLASS_ORDER, deleteMyScan, downloadCsv, getMyScansPage, getScanImageUrl, PAGE_SIZE, probabilityRows, reviewFlags,
  type ScanCursor, type ScanFeedback, type ScanRecord
} from "@eggplant/shared";
import { ClassBadge, Empty, PageHeading, useFlagText } from "../components/ui";
import { ScanResultPanel } from "../components/ScanResultPanel";
import { useI18n } from "../i18n";

export default function HistoryPage({ user }: { user: User | null }) {
  const [scans, setScans] = useState<ScanRecord[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [loading, setLoading] = useState(Boolean(user));
  const [cursor, setCursor] = useState<ScanCursor | null>(null);
  const [cursorHistory, setCursorHistory] = useState<ScanCursor[]>([]);
  const [selected, setSelected] = useState<ScanRecord | null>(null);
  const { t, pct, date, th } = useI18n();
  const flagText = useFlagText();

  async function load(pageCursor: ScanCursor | undefined, uid: string, isActive: () => boolean = () => true) {
    setLoading(true); setError("");
    try {
      const page = await getMyScansPage(pageCursor, classFilter || undefined);
      if (!isActive() || auth?.currentUser?.uid !== uid) return;
      setScans(page.scans); setCursor(page.nextCursor);
    } catch (e) {
      if (isActive()) setError(e instanceof Error ? e.message : t("hist.loadError"));
    } finally { if (isActive()) setLoading(false); }
  }

  useEffect(() => {
    let active = true;
    setScans([]); setCursor(null); setCursorHistory([]);
    if (!user) { setLoading(false); setError(""); return; }
    void load(undefined, user.uid, () => active);
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid, classFilter]);

  function exportCsv() {
    downloadCsv("eggplantcare-scan-history.csv", [
      ["scan_id", "created_at", "predicted_class", "fused_probability", ...CLASS_ORDER.map(id => `p_${id}`), "flags", "model_id", "model_name", "model_version", "model_bundle", "bundle_profile", "fusion", "image_sha256"],
      ...scans.map(s => [
        s.id, s.createdAt, s.classId, s.confidence.toFixed(4),
        ...probabilityRows(s).map(r => r.probability === null ? "" : r.probability.toFixed(4)),
        reviewFlags(s).map(f => f.id).join(";"), s.modelId || "", s.registryModel?.name || "", s.registryModel?.version || "",
        s.model?.bundleId || "", s.model?.profile || "", s.fusionMethod || "", s.imageSha256 || ""
      ])
    ]);
  }

  function onDeleted(id: string) {
    setSelected(null);
    setScans(list => list.filter(s => s.id !== id));
    setNotice(t("hist.deleted"));
    window.setTimeout(() => setNotice(""), 4000);
  }

  return <div className="space-y-6">
    <PageHeading title={t("hist.title")} text={t("hist.lead")}>
      <button onClick={exportCsv} disabled={!scans.length} className="btn-secondary flex items-center gap-2"><Download size={16}/> {t("hist.export")}</button>
    </PageHeading>
    {notice && <div role="status" className="rounded-xl bg-mint text-forest p-3 text-sm font-semibold">{notice}</div>}
    {!user && <div className="panel p-6 text-center"><h2 className="font-bold">{t("hist.signIn")}</h2><p className="text-sm text-slate-500 mt-2">{t("hist.private")}</p></div>}
    {user && <div className="panel p-5">
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <label className="text-sm font-semibold" htmlFor="class-filter">{t("hist.filter")}</label>
        <select id="class-filter" className="field max-w-[260px]" value={classFilter} onChange={e => setClassFilter(e.target.value)} disabled={loading}>
          <option value="">{t("hist.all")}</option>
          {CLASS_ORDER.map(id => <option key={id} value={id}>{th.classes[id].label}</option>)}
        </select>
      </div>
      {loading ? <p className="text-sm text-slate-400 py-8 text-center">{t("hist.loading")}</p>
        : error ? <div className="text-sm text-amber-700 bg-amber-50 p-3 rounded-xl">{error}</div>
        : scans.length ? <>
          {/* Cards on phones, table on larger screens */}
          <ul className="sm:hidden space-y-3">{scans.map(s => <li key={s.id}>
            <button className="w-full text-left rounded-xl border border-slate-100 p-3 flex items-center gap-3" onClick={() => setSelected(s)}>
              <div className="flex-1 min-w-0"><ClassBadge classId={s.classId}/><FeedbackTag scan={s}/><div className="text-xs text-slate-400 mt-1.5">{date(s.createdAt)}</div>
                {reviewFlags(s).length > 0 && <div className="text-[11px] text-amber-700 mt-1">{reviewFlags(s).map(f => flagText(f).label).join(", ")}</div>}</div>
              <div className="font-bold text-forest">{pct(s.confidence)}</div>
            </button>
          </li>)}</ul>
          <div className="hidden sm:block overflow-x-auto"><table className="w-full text-sm">
            <thead className="text-left text-xs text-slate-400"><tr><th className="p-3">{t("hist.col.pred")}</th><th className="p-3">{t("hist.col.prob")}</th><th className="p-3">{t("hist.col.notes")}</th><th className="p-3">{t("hist.col.date")}</th><th className="p-3"><span className="sr-only">{t("hist.details")}</span></th></tr></thead>
            <tbody>{scans.map(s => <tr className="border-t border-slate-100" key={s.id}>
              <td className="p-3"><ClassBadge classId={s.classId}/><FeedbackTag scan={s}/></td>
              <td className="p-3 font-semibold">{pct(s.confidence)}</td>
              <td className="p-3 text-xs text-slate-500">{reviewFlags(s).map(f => flagText(f).label).join(", ") || "—"}</td>
              <td className="p-3 text-slate-500 whitespace-nowrap">{date(s.createdAt)}{s.registryModel && <div className="text-[11px] text-slate-400">{s.registryModel.name}</div>}</td>
              <td className="p-3 text-right"><button className="btn-secondary !py-1.5 !px-3 text-xs inline-flex items-center gap-1" onClick={() => setSelected(s)}><Eye size={14}/> {t("hist.details")}</button></td>
            </tr>)}</tbody>
          </table></div>
        </>
        : <Empty icon={<Clock3/>} title={classFilter ? t("hist.noneFiltered") : t("hist.none")} text={classFilter ? t("hist.noneFilteredText") : t("hist.noneText")}/>}
      {!error && (cursorHistory.length > 0 || cursor) && <div className="flex justify-between items-center mt-4 text-sm gap-2">
        <button className="btn-secondary" disabled={loading || !cursorHistory.length} onClick={() => {
          const next = cursorHistory.slice(0, -1); setCursorHistory(next); void load(next[next.length - 1], user.uid);
        }}>{t("hist.prev")}</button>
        <span className="text-slate-400 text-center">{t("hist.page", { n: cursorHistory.length + 1, size: PAGE_SIZE })}</span>
        <button className="btn-secondary" disabled={loading || !cursor} onClick={() => {
          if (cursor) { setCursorHistory(h => [...h, cursor]); void load(cursor, user.uid); }
        }}>{t("hist.next")}</button>
      </div>}
    </div>}
    {selected && <ScanDetail scan={selected} onClose={() => setSelected(null)} onDeleted={onDeleted} onFeedback={fb => {
      setScans(list => list.map(s => s.id === selected.id ? { ...s, feedback: fb } : s));
      setSelected(cur => cur ? { ...cur, feedback: fb } : cur);
    }}/>}
  </div>;
}

function ScanDetail({ scan, onClose, onDeleted, onFeedback }: { scan: ScanRecord; onClose: () => void; onDeleted: (id: string) => void; onFeedback: (fb: ScanFeedback) => void }) {
  const [imageUrl, setImageUrl] = useState<string>();
  const [imageError, setImageError] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const closeRef = useRef<HTMLButtonElement>(null);
  const { t, tError, date } = useI18n();

  useEffect(() => {
    let active = true;
    closeRef.current?.focus();
    if (scan.imagePath) getScanImageUrl(scan.imagePath).then(u => { if (active) setImageUrl(u); }).catch(() => { if (active) setImageError(true); });
    else if (scan.thumbnail) setImageUrl(scan.thumbnail);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { active = false; window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [scan, onClose]);

  async function remove() {
    if (!window.confirm(t("hist.deleteConfirm"))) return;
    setDeleting(true); setError("");
    try { await deleteMyScan(scan.id); onDeleted(scan.id); }
    catch (e) { setError(tError(e, "detect.failed")); setDeleting(false); }
  }

  return <div className="dialog-backdrop fixed inset-0 z-50 bg-[#102319]/60 backdrop-blur-sm grid place-items-center p-3 overflow-y-auto" onClick={onClose}>
    <div role="dialog" aria-modal="true" aria-label={t("hist.detailTitle")} className="dialog-card bg-white rounded-3xl shadow-2xl w-full max-w-4xl p-6 md:p-8 my-auto" onClick={e => e.stopPropagation()}>
      <div className="flex items-center justify-between mb-5 no-print">
        <div><div className="font-extrabold text-lg">{t("hist.detailTitle")}</div><div className="text-xs text-slate-400">{date(scan.createdAt)} · ID {scan.id.slice(0, 12)}…</div></div>
        <button ref={closeRef} aria-label={t("close")} onClick={onClose} className="text-slate-400 hover:text-slate-700"><X/></button>
      </div>
      {imageError && <p className="text-xs text-slate-400 mb-3">{t("hist.imageError")}</p>}
      <ScanResultPanel scan={scan} imageUrl={imageUrl} compact inDialog onFeedback={onFeedback}/>
      {scan.imageSha256 && <p className="text-[11px] text-slate-400 mt-4 break-all">Image SHA-256: <code>{scan.imageSha256}</code></p>}
      {error && <p role="alert" className="mt-3 text-sm text-rose-700 bg-rose-50 rounded-xl p-3">{error}</p>}
      <div className="flex justify-end mt-5 no-print">
        <button onClick={() => void remove()} disabled={deleting} className="btn-danger inline-flex items-center gap-2 text-sm"><Trash2 size={15}/>{deleting ? t("hist.deleting") : t("hist.delete")}</button>
      </div>
    </div>
  </div>;
}

function FeedbackTag({ scan }: { scan: ScanRecord }) {
  const { t } = useI18n();
  if (!scan.feedback) return null;
  const good = scan.feedback.verdict === "correct";
  return <span className={`fb-tag ${good ? "fb-good" : "fb-bad"}`}>{good ? t("fb.badgeCorrect") : t("fb.badgeWrong")}</span>;
}
