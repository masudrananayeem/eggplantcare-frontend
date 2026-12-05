import { useState } from "react";
import { CheckCircle2, LoaderCircle, MessageSquareText, ThumbsDown, ThumbsUp } from "lucide-react";
import { CLASS_ORDER, submitScanFeedback, type ScanFeedback } from "@eggplant/shared";
import { useI18n } from "../i18n";

/** "Was this result right?" — saved on the scan; user-reported, not a verified label. */
export function FeedbackBox({ scanId, predicted, initial, onSaved }: { scanId: string; predicted: string; initial?: ScanFeedback | null; onSaved?: (fb: ScanFeedback) => void }) {
  const { t, th, tError } = useI18n();
  const [saved, setSaved] = useState<ScanFeedback | null>(initial ?? null);
  const [mode, setMode] = useState<"ask" | "wrong" | "done">(initial ? "done" : "ask");
  const [actual, setActual] = useState<string>("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [justSaved, setJustSaved] = useState(false);
  const label = (id: string | null) => id === "unsure" ? t("fb.unsure") : id ? (th.classes as Record<string, { label: string }>)[id]?.label || id : "";

  async function send(verdict: "correct" | "wrong") {
    setBusy(true); setError("");
    try {
      const fb = await submitScanFeedback(scanId, { verdict, actualClass: verdict === "wrong" ? actual || null : null, note: verdict === "wrong" ? note : "" });
      setSaved(fb); setMode("done"); setJustSaved(true); onSaved?.(fb);
    } catch (e) { setError(tError(e, "fb.error")); }
    finally { setBusy(false); }
  }

  if (mode === "done" && saved) {
    return <section className="feedback-box no-print" aria-live="polite">
      <div className="flex flex-wrap items-center gap-3">
        <span className={`feedback-icon ${saved.verdict === "correct" ? "fb-good" : "fb-bad"}`}>{saved.verdict === "correct" ? <ThumbsUp size={16}/> : <ThumbsDown size={16}/>}</span>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-bold">{justSaved ? <span className="inline-flex items-center gap-1 text-leaf"><CheckCircle2 size={15}/> {t("fb.thanks")}</span> : saved.verdict === "correct" ? t("fb.savedCorrect") : t("fb.savedWrong")}</div>
          {justSaved && <div className="text-xs text-slate-500 mt-0.5">{saved.verdict === "correct" ? t("fb.savedCorrect") : t("fb.savedWrong")}</div>}
          {saved.verdict === "wrong" && saved.actualClass && <div className="text-xs text-slate-500 mt-0.5">{t("fb.savedActual", { label: label(saved.actualClass) })}</div>}
        </div>
        <button type="button" className="btn-secondary !py-1.5 !px-3 text-xs" onClick={() => { setMode("ask"); setJustSaved(false); }}>{t("fb.change")}</button>
      </div>
    </section>;
  }

  return <section className="feedback-box no-print" aria-labelledby={`fb-title-${scanId}`}>
    <div className="flex items-start gap-3">
      <span className="feedback-icon"><MessageSquareText size={16}/></span>
      <div className="flex-1 min-w-0">
        <h3 id={`fb-title-${scanId}`} className="text-sm font-bold">{t("fb.title")}</h3>
        <p className="text-xs text-slate-500 mt-0.5 leading-5">{t("fb.help")}</p>
        {mode === "ask" ? <div className="flex flex-wrap gap-2 mt-3">
          <button type="button" className="fb-btn fb-btn-good" disabled={busy} onClick={() => void send("correct")}>{busy ? <LoaderCircle size={15} className="animate-spin"/> : <ThumbsUp size={15}/>} {t("fb.correct")}</button>
          <button type="button" className="fb-btn fb-btn-bad" disabled={busy} onClick={() => setMode("wrong")}><ThumbsDown size={15}/> {t("fb.wrong")}</button>
          {saved && <button type="button" className="text-xs font-bold text-slate-400 px-2" onClick={() => setMode("done")}>{t("fb.cancel")}</button>}
        </div>
        : <div className="mt-3 space-y-3">
          <div>
            <div className="text-xs font-bold mb-2">{t("fb.actual")}</div>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("fb.actual")}>
              {[...CLASS_ORDER.filter(c => c !== predicted), "unsure"].map(c =>
                <button key={c} type="button" role="radio" aria-checked={actual === c} className={`fb-chip ${actual === c ? "selected" : ""}`} onClick={() => setActual(a => a === c ? "" : c)}>{label(c)}</button>)}
            </div>
          </div>
          <div>
            <label htmlFor={`fb-note-${scanId}`} className="block text-xs font-bold">{t("fb.note")}</label>
            <textarea id={`fb-note-${scanId}`} className="field mt-1.5 text-sm" rows={2} maxLength={300} value={note} onChange={e => setNote(e.target.value)} placeholder={t("fb.notePh")}/>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary !py-2 text-sm inline-flex items-center gap-2" disabled={busy} onClick={() => void send("wrong")}>{busy && <LoaderCircle size={15} className="animate-spin"/>}{busy ? t("fb.sending") : t("fb.send")}</button>
            <button type="button" className="btn-secondary !py-2 text-sm" disabled={busy} onClick={() => setMode(saved ? "done" : "ask")}>{t("fb.cancel")}</button>
          </div>
        </div>}
        {error && <p role="alert" className="text-xs text-rose-700 bg-rose-50 rounded-lg p-2 mt-3">{error}</p>}
      </div>
    </div>
  </section>;
}
