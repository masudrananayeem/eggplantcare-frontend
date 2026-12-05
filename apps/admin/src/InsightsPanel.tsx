import { useEffect, useMemo, useState } from "react";
import { AlertCircle, BarChart3, LoaderCircle, MessageSquareText, Table2 } from "lucide-react";
import { CLASS_ORDER, CLASSES, getAdminInsights, percent, type AdminInsights, type DailyScans } from "@eggplant/shared";

const DAYS = 14;

/** Overview: scans per day (single series) and the user-feedback summary. */
export function InsightsPanel({ refreshKey, preview }: { refreshKey: number; preview: boolean }) {
  const [data, setData] = useState<AdminInsights | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (preview) return;
    let active = true;
    setBusy(true); setError("");
    getAdminInsights(DAYS)
      .then(d => { if (active) setData(d); })
      .catch(e => { if (active) setError(e instanceof Error ? e.message : "Could not load insights."); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [refreshKey, preview]);

  return <section className="insights-grid">
    <article className="panel chart-panel">
      <div className="panel-heading"><div><h2>Scans per day</h2><p>Last {DAYS} days{data ? ` · ${data.rangeTotal.toLocaleString()} scan(s)` : ""} · your time zone</p></div><span className="subtle-icon"><BarChart3 size={19}/></span></div>
      {preview ? <Empty title="Live data hidden" text="Sign in as an administrator to see activity."/>
        : error ? <div className="error-banner inline"><AlertCircle size={16}/><span>{error}</span></div>
        : !data ? <div className="loading-state"><LoaderCircle className="spin" size={20}/> Loading…</div>
        : <DailyChart days={data.days} busy={busy}/>}
      {data?.truncated && <p className="sample-note">Only the newest 3,000 scans in this period are counted.</p>}
    </article>
    <article className="panel feedback-panel">
      <div className="panel-heading"><div><h2>User feedback</h2><p>"Was this result right?" answers from users</p></div><span className="subtle-icon"><MessageSquareText size={19}/></span></div>
      {preview ? <Empty title="Live data hidden" text="Sign in as an administrator to see feedback."/>
        : !data ? (error ? <p className="muted">Not available.</p> : <div className="loading-state"><LoaderCircle className="spin" size={20}/> Loading…</div>)
        : <FeedbackSummary feedback={data.feedback}/>}
      <p className="sample-note">User-reported only: not verified labels, not a diagnosis check and not a thesis result.</p>
    </article>
  </section>;
}

function niceMax(value: number) {
  if (value <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(value));
  for (const step of [1, 2, 2.5, 5, 10]) if (step * pow >= value) return step * pow;
  return 10 * pow;
}
const dayLabel = (iso: string, opts: Intl.DateTimeFormatOptions) => new Date(`${iso}T12:00:00Z`).toLocaleDateString([], { timeZone: "UTC", ...opts });

function DailyChart({ days, busy }: { days: DailyScans[]; busy: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const max = useMemo(() => Math.max(0, ...days.map(d => d.total)), [days]);
  const top = niceMax(max);
  const peak = days.findIndex(d => d.total === max && max > 0);
  const last = days.length - 1;
  if (!max) return <Empty title="No scans in this period" text="Bars appear after users analyze leaves."/>;

  return <div className={`daily-chart ${busy ? "is-busy" : ""}`}>
    <div className="chart-toolbar"><button type="button" className="text-btn" onClick={() => setTable(t => !t)} aria-pressed={table}><Table2 size={13}/> {table ? "Show chart" : "Show table"}</button></div>
    {table ? <div className="table-scroll"><table className="chart-table">
      <thead><tr><th scope="col">Date</th><th scope="col">Scans</th>{CLASS_ORDER.map(c => <th key={c} scope="col">{CLASSES[c].label}</th>)}<th scope="col">Other</th></tr></thead>
      <tbody>{[...days].reverse().map(d => <tr key={d.date}><td>{dayLabel(d.date, { weekday: "short", day: "numeric", month: "short" })}</td><td><strong>{d.total}</strong></td>{CLASS_ORDER.map(c => <td key={c}>{d.byClass[c] || 0}</td>)}<td>{d.byClass.other || 0}</td></tr>)}</tbody>
    </table></div>
    : <div className="chart-body" role="img" aria-label={`Scans per day over the last ${days.length} days. Busiest day ${dayLabel(days[peak].date, { day: "numeric", month: "short" })} with ${max} scans. Use "Show table" for every value.`}>
      <div className="chart-axis" aria-hidden="true">{[top, top / 2, 0].map(v => <span key={v}>{Number.isInteger(v) ? v : v.toFixed(1)}</span>)}</div>
      <div className="chart-plot" onMouseLeave={() => setHover(null)}>
        <div className="chart-grid" aria-hidden="true"><i/><i/><i/></div>
        {days.map((d, i) => {
          const h = (d.total / top) * 100;
          const label = (i === peak || i === last) && d.total > 0;
          return <div key={d.date} className={`chart-col ${hover === i ? "active" : ""}`} tabIndex={0}
            onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
            aria-label={`${dayLabel(d.date, { weekday: "long", day: "numeric", month: "long" })}: ${d.total} scans`}>
            <div className="chart-bar-wrap">
              {label && <span className="chart-value" style={{ bottom: `calc(${h}% + 4px)` }}>{d.total}</span>}
              <div className="chart-bar" style={{ height: d.total ? `max(${h}%, 3px)` : "0" }}/>
            </div>
            <span className={`chart-x ${i % 2 === last % 2 ? "" : "chart-x-odd"}`}>{dayLabel(d.date, { day: "numeric", month: "short" })}</span>
            {hover === i && <div className={`chart-tip ${i > days.length - 4 ? "tip-left" : ""}`} role="tooltip">
              <strong>{dayLabel(d.date, { weekday: "short", day: "numeric", month: "short" })}</strong>
              <div className="tip-total">{d.total} scan{d.total === 1 ? "" : "s"}</div>
              {CLASS_ORDER.map(c => <div key={c} className="tip-row"><span>{CLASSES[c].label}</span><b>{d.byClass[c] || 0}</b></div>)}
              {(d.byClass.other || 0) > 0 && <div className="tip-row"><span>Other</span><b>{d.byClass.other}</b></div>}
            </div>}
          </div>;
        })}
      </div>
    </div>}
  </div>;
}

function FeedbackSummary({ feedback }: { feedback: AdminInsights["feedback"] }) {
  if (!feedback.total) return <Empty title="No feedback yet" text="Users can mark a result as right or wrong on the result screen."/>;
  const agree = feedback.correct / feedback.total;
  const actual = Object.entries(feedback.reportedActual).filter(([, n]) => n > 0);
  return <div className="feedback-summary">
    <div className="feedback-headline">
      <div><span className="big-number">{percent(agree)}</span><span className="muted-small">said "correct"</span></div>
      <div className="feedback-counts"><span className="fb-pill fb-good">{feedback.correct} correct</span><span className="fb-pill fb-bad">{feedback.wrong} wrong</span></div>
    </div>
    <div className="progress-track" aria-hidden="true"><div className="progress-fill" style={{ width: `${agree * 100}%` }}/></div>
    <table className="mini-table"><thead><tr><th scope="col">Predicted</th><th scope="col">Correct</th><th scope="col">Wrong</th></tr></thead>
      <tbody>{CLASS_ORDER.map(c => { const r = feedback.byPredicted[c] || { correct: 0, wrong: 0 }; return <tr key={c}><td>{CLASSES[c].label}</td><td>{r.correct}</td><td>{r.wrong}</td></tr>; })}</tbody>
    </table>
    {actual.length > 0 && <p className="muted-small">When wrong, users said it was: {actual.map(([c, n]) => `${c === "unsure" ? "Not sure" : CLASSES[c as keyof typeof CLASSES]?.label || c} (${n})`).join(", ")}</p>}
  </div>;
}

function Empty({ title, text }: { title: string; text: string }) {
  return <div className="empty-state"><strong>{title}</strong><span>{text}</span></div>;
}
