import { useState } from "react";
import { CheckCircle2, Cpu, Printer, ShieldAlert } from "lucide-react";
import { argmaxClass, CLASS_ORDER, fusionLabel, memberLabel, probabilityRows, reviewFlags, type ClassId, type Explanation, type ScanFeedback, type ScanResult } from "@eggplant/shared";
import { useI18n } from "../i18n";
import { ClassBadge, FlagChips, Notice, ProbabilityBar } from "./ui";
import { ExplanationControls, LeafImage } from "./ExplanationView";
import { FeedbackBox } from "./FeedbackBox";

/** Prints only the dialog (if the panel is inside one) or the page. */
export function printResult(inDialog: boolean) {
  if (inDialog) document.body.dataset.print = "dialog";
  const clear = () => { delete document.body.dataset.print; window.removeEventListener("afterprint", clear); };
  window.addEventListener("afterprint", clear);
  window.print();
}

/** Full, honest presentation of one ensemble prediction. */
export function ScanResultPanel({ scan, imageUrl, sourceFile, compact = false, inDialog = false, onFeedback }: { scan: ScanResult; imageUrl?: string; sourceFile?: File | null; compact?: boolean; inDialog?: boolean; onFeedback?: (fb: ScanFeedback) => void }) {
  const { t, pct, date, th } = useI18n();
  const flags = reviewFlags(scan);
  const rows = probabilityRows(scan);
  const info = (th.classes as Record<string, (typeof th.classes)[ClassId]>)[scan.classId];
  const members = scan.members || [];
  const [explanation, setExplanation] = useState<Explanation | null>(null);
  const [showMap, setShowMap] = useState(true);
  const fusion = scan.fusionMethod ? fusionLabel(scan.fusionMethod) : t("result.notReported");

  return <div className={`print-area ${compact ? "space-y-5" : "panel p-6 space-y-6"}`}>
    <div className="print-only">
      <div className="text-lg font-extrabold">{t("result.reportTitle")}</div>
      <div className="text-xs">{date(scan.createdAt)} · {t("result.reportNote")}</div>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3">
      {!compact ? <div className="flex items-center gap-2 text-leaf font-bold"><CheckCircle2/> {t("result.done")}</div> : <span/>}
      <button type="button" className="btn-secondary no-print inline-flex items-center gap-2 text-sm" onClick={() => printResult(inDialog)}><Printer size={16}/>{t("result.print")}</button>
    </div>

    <div className={`grid gap-5 ${imageUrl ? "md:grid-cols-[260px_1fr]" : ""}`}>
      {imageUrl && <div className="space-y-3">
        <LeafImage src={imageUrl} alt={t("result.image")} explanation={explanation} showMap={showMap}/>
        {scan.id && <ExplanationControls scanId={scan.id} sourceFile={scan.imagePath ? null : sourceFile} canExplain={Boolean(scan.imagePath || sourceFile)} targetLabel={(th.classes as Record<string, { label: string }>)[explanation?.targetClass || scan.classId]?.label || scan.classId}
          explanation={explanation} showMap={showMap} onExplanation={e => { setExplanation(e); setShowMap(true); }} onToggle={() => setShowMap(v => !v)}/>}
      </div>}
      <div className="space-y-4 min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs text-slate-400 uppercase tracking-wider">{t("result.prediction")}</div>
            <div className="mt-2"><ClassBadge classId={scan.classId} size="lg"/></div>
            {info && <p className="text-sm text-slate-500 mt-3 max-w-xl leading-6">{info.summary}</p>}
          </div>
          <div className="rounded-2xl bg-mint px-5 py-4 text-center min-w-[130px]">
            <div className="text-3xl font-extrabold text-forest">{pct(scan.confidence)}</div>
            <div className="text-xs text-leaf font-bold">{t("result.fused")}</div>
          </div>
        </div>
        <FlagChips flags={flags} detailed/>
      </div>
    </div>

    <div className="grid lg:grid-cols-2 gap-6">
      <section>
        <h3 className="text-sm font-bold mb-3">{t("result.perClass")}</h3>
        <div className="space-y-3">{rows.map(r => <ProbabilityBar key={r.classId} label={th.classes[r.classId].label} value={r.probability} highlight={r.classId === scan.classId}/>)}</div>
        <p className="text-[11px] text-slate-400 mt-3 leading-5">{t("result.uncal")}</p>
      </section>

      <section>
        <h3 className="text-sm font-bold mb-3 flex items-center gap-2"><Cpu size={16}/> {t("result.backbones")}</h3>
        {members.length ? <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="text-slate-400"><tr><th className="text-left p-2">{t("result.model")}</th>{CLASS_ORDER.map(id => <th key={id} className="text-right p-2">{th.classes[id].label}</th>)}</tr></thead>
            <tbody>{members.map(m => {
              const vote = argmaxClass(m.probabilities);
              return <tr key={m.name} className="border-t border-slate-100">
                <td className="p-2 font-semibold whitespace-nowrap">{memberLabel(m.name)}</td>
                {CLASS_ORDER.map(id => <td key={id} className={`p-2 text-right tabular-nums ${vote === id ? "font-extrabold text-forest" : "text-slate-500"}`}>{pct(m.probabilities[id], 1)}</td>)}
              </tr>;
            })}</tbody>
          </table>
          <p className="text-[11px] text-slate-400 mt-2">{members.length > 1 ? t("result.bold", { fusion }) : t("result.single")}</p>
        </div> : <p className="text-sm text-slate-400">{t("result.noMembers")}</p>}
      </section>
    </div>

    {(scan.model || scan.registryModel) && <div className="text-[11px] text-slate-400 border-t border-slate-100 pt-3 flex flex-wrap gap-x-4 gap-y-1">
      {scan.registryModel && <span>{t("result.registry")}: <strong className="text-slate-600">{scan.registryModel.name}</strong> v{scan.registryModel.version}</span>}
      {scan.model && <span>{t("result.bundle")}: <code className="text-slate-500">{scan.model.bundleId}{scan.model.profile ? ` / ${scan.model.profile}` : ""}</code></span>}
      {scan.model?.regime && <span>{t("result.regime")}: {scan.model.regime}</span>}
      {scan.model?.checkpointPolicy && <span>{t("result.checkpoint")}: {scan.model.checkpointPolicy}</span>}
      {scan.model?.seed !== undefined && scan.model?.seed !== null && <span>{t("result.seed")}: {scan.model.seed}</span>}
      {scan.model?.inputSize && <span>{t("result.input")}: {scan.model.inputSize}px</span>}
      {typeof scan.inferenceMs === "number" && <span>{t("result.time")}: {scan.inferenceMs} ms</span>}
    </div>}

    {scan.id && <FeedbackBox key={scan.id} scanId={scan.id} predicted={scan.classId} initial={scan.feedback} onSaved={onFeedback}/>}

    <Notice tone="warn">
      <strong className="inline-flex items-center gap-1"><ShieldAlert size={15}/> {t("result.closedTitle")}</strong> {t("result.closedText")}
    </Notice>
  </div>;
}
