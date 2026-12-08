import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  Activity, AlertCircle, ArrowRight, BarChart3, Boxes, ChevronLeft, ChevronRight, Cpu, Database, HardDrive, LayoutDashboard, Leaf, LoaderCircle,
  LogIn, LogOut, RefreshCw, ScanLine, ShieldAlert, ShieldCheck, UserCog, Users, Wifi, WifiOff
} from "lucide-react";
import { getIdTokenResult, onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from "firebase/auth";
import { ModelsPage } from "./ModelsPage";
import { AdminsPage } from "./AdminsPage";
import { InsightsPanel } from "./InsightsPanel";
import {
  auth, checkHealth, CLASSES, CLASS_ORDER, classLabel, classTone, firebaseConfigured, fusionLabel, getAdminOverview,
  getAdminScansPage, getLiveModelInfo, memberLabel, membersLabel, PAGE_SIZE, percent, reviewFlags,
  APP_BUILD_TAG, APP_VERSION,
  type HealthStatus, type LiveModelInfo, type ScanCursor, type ScanRecord
} from "@eggplant/shared";

type AdminOverview = Awaited<ReturnType<typeof getAdminOverview>>;

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(!firebaseConfigured);
  const [adminAccess, setAdminAccess] = useState<"checking" | "allowed" | "denied">("checking");
  const [preview, setPreview] = useState(false);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [overviewBusy, setOverviewBusy] = useState(false);
  const [scans, setScans] = useState<ScanRecord[]>([]);
  const [cursor, setCursor] = useState<ScanCursor | null>(null);
  const [cursorHistory, setCursorHistory] = useState<ScanCursor[]>([]);
  const [pageBusy, setPageBusy] = useState(false);
  const [classFilter, setClassFilter] = useState("");
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signingIn, setSigningIn] = useState(false);
  const [health, setHealth] = useState<HealthStatus | null | "offline">(null);
  const [model, setModel] = useState<LiveModelInfo | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [view, setView] = useState<View>(viewFromHash);
  const [insightsKey, setInsightsKey] = useState(0);
  useEffect(() => {
    const onHash = () => setView(viewFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const go = (next: View) => { window.location.hash = next === "overview" ? "" : `#${next}`; setView(next); window.scrollTo(0, 0); };

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, nextUser => {
      setUser(nextUser); setReady(true);
      setAdminAccess(nextUser ? "checking" : "denied");
      setOverview(null); setScans([]); setCursor(null); setCursorHistory([]);
    });
  }, []);

  const loadService = useCallback(() => {
    setHealth(null);
    checkHealth()
      .then(async h => { setHealth(h); setModel(h.aiConfigured ? await getLiveModelInfo().catch(() => ({ configured: true, reachable: false })) : { configured: false }); })
      .catch(() => { setHealth("offline"); setModel(null); });
  }, []);
  useEffect(() => { loadService(); }, [loadService]);

  useEffect(() => {
    let active = true;
    if (!user) { setAdminAccess("denied"); return; }
    setAdminAccess("checking");
    getIdTokenResult(user, true)
      .then(token => { if (active) setAdminAccess(token.claims.admin === true ? "allowed" : "denied"); })
      .catch(() => { if (active) setAdminAccess("denied"); });
    return () => { active = false; };
  }, [user]);

  const loadOverview = useCallback(async () => {
    if (preview || !user || adminAccess !== "allowed") return;
    setOverviewBusy(true);
    try {
      const summary = await getAdminOverview();
      if (auth?.currentUser?.uid !== user.uid) return; // late response after account switch
      setOverview(summary); setLastUpdated(new Date());
    } catch (reason) {
      if (auth?.currentUser?.uid === user.uid) setError(reason instanceof Error ? reason.message : "Could not load totals.");
    } finally { setOverviewBusy(false); }
  }, [adminAccess, preview, user]);

  const loadPage = useCallback(async (pageCursor?: ScanCursor) => {
    if (preview || !user || adminAccess !== "allowed") return;
    setPageBusy(true); setError("");
    try {
      const page = await getAdminScansPage(pageCursor, classFilter || undefined);
      if (auth?.currentUser?.uid !== user.uid) return;
      setScans(page.scans); setCursor(page.nextCursor);
    } catch (reason) {
      if (auth?.currentUser?.uid !== user.uid) return;
      setError(reason instanceof Error ? reason.message : "Could not load scan records.");
      setScans([]); setCursor(null);
    } finally { setPageBusy(false); }
  }, [adminAccess, preview, user, classFilter]);

  useEffect(() => { if (adminAccess === "allowed" && user) void loadOverview(); }, [adminAccess, user, loadOverview]);
  useEffect(() => { if (adminAccess === "allowed" && user) { setCursorHistory([]); void loadPage(); } }, [adminAccess, user, loadPage]);

  async function login(event: FormEvent) {
    event.preventDefault();
    if (!auth) { setError("Firebase is not configured. Add the frontend environment variables first."); return; }
    setSigningIn(true); setError("");
    try { await signInWithEmailAndPassword(auth, email.trim(), password); setPassword(""); }
    catch { setError("Sign in failed. Check the email and password."); }
    finally { setSigningIn(false); }
  }
  async function logout() {
    if (!auth) return;
    try { await signOut(auth); setPreview(false); } catch { setError("Sign out failed. Please try again."); }
  }
  function refreshAll() { setCursorHistory([]); loadService(); void loadOverview(); void loadPage(); setInsightsKey(k => k + 1); }

  if (!ready) return <FullScreen><LoaderCircle className="spin" size={24}/> Checking administrator session…</FullScreen>;

  if (!user && !preview) return <div className="login-shell">
    <form onSubmit={login} className="login-card">
      <div className="brand-mark"><ShieldCheck size={27}/></div>
      <p className="eyebrow">EGGPLANTCARE AI · SECURE ACCESS</p>
      <h1>Admin console</h1>
      <p className="muted">Sign in with an account that has the administrator custom claim.</p>
      {!firebaseConfigured && <div className="preview-notice"><AlertCircle size={18}/> Firebase is not configured in <code>frontend/.env</code>. Only the preview is available.</div>}
      <label htmlFor="admin-email">Email address</label>
      <input id="admin-email" type="email" autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} placeholder="admin@example.com" required/>
      <label htmlFor="admin-password">Password</label>
      <input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} placeholder="Your password" required/>
      {error && <ErrorBanner message={error}/>}
      <button className="primary-btn login-submit" disabled={signingIn || !firebaseConfigured} type="submit"><LogIn size={17}/>{signingIn ? "Signing in…" : "Sign in securely"}</button>
      <div className="login-foot"><ShieldCheck size={15}/> Access is verified using Firebase Auth custom claims and Firestore Rules.</div>
      <button type="button" className="text-btn preview-link" onClick={() => { setPreview(true); setError(""); }}>Preview interface (no data)</button>
    </form>
  </div>;

  if (user && adminAccess === "checking" && !preview) return <FullScreen><LoaderCircle className="spin" size={24}/> Verifying admin permission…</FullScreen>;
  if (user && adminAccess === "denied" && !preview) return <div className="login-shell"><div className="login-card access-card">
    <div className="denied-mark"><ShieldAlert size={28}/></div><p className="eyebrow">ACCESS RESTRICTED</p><h1>Admin permission required</h1>
    <p className="muted">This account is signed in, but it does not have the <code>admin: true</code> custom claim. No admin data has been loaded.</p>
    <button className="primary-btn login-submit" onClick={() => void logout()}><LogOut size={17}/> Sign out</button>
  </div></div>;

  const h = health && health !== "offline" ? health : null;
  const apiOnline = health === null ? null : health !== "offline";
  const info = model?.info;
  const orderOk = !info?.classOrder?.length || info.classOrder.join(",") === CLASS_ORDER.join(",");
  const totalForShare = overview ? Math.max(1, overview.scans) : 1;
  const busy = overviewBusy || pageBusy;

  return <div className="admin-app">
    <header className="topbar">
      <div className="brand"><div className="brand-mark small"><Leaf size={22}/></div><div><strong>EggplantCare AI</strong><span>ADMINISTRATION</span></div></div>
      <nav className="admin-tabs" aria-label="Admin sections">
        <button className={view === "overview" ? "active" : ""} aria-current={view === "overview" ? "page" : undefined} onClick={() => go("overview")}><LayoutDashboard size={16}/><span>Overview</span></button>
        <button className={view === "models" ? "active" : ""} aria-current={view === "models" ? "page" : undefined} onClick={() => go("models")}><Boxes size={16}/><span>Models</span></button>
        <button className={view === "admins" ? "active" : ""} aria-current={view === "admins" ? "page" : undefined} onClick={() => go("admins")}><UserCog size={16}/><span>Admins</span></button>
      </nav>
      <div className="top-actions"><span className={`session-pill ${preview ? "preview-pill" : "live-pill"}`}><span className="status-dot"/>{preview ? "Preview mode" : "Verified admin"}</span><span className="account-email">{preview ? "No data" : user?.email}</span>{!preview && <button className="quiet-btn" onClick={() => void logout()}><LogOut size={16}/> Sign out</button>}{preview && <button className="quiet-btn" onClick={() => setPreview(false)}>Exit preview</button>}</div>
    </header>

    <main className="dashboard-wrap">
      {view === "admins" ? (preview
        ? <div className="preview-notice"><AlertCircle size={18}/> Preview mode: sign in as an administrator to manage admins.</div>
        : <AdminsPage/>) : view === "models" ? (preview
        ? <div className="preview-notice"><AlertCircle size={18}/> Preview mode: sign in as an administrator to manage models.</div>
        : <ModelsPage onChanged={() => { loadService(); }}/>) : <>
      {preview && <div className="preview-notice"><AlertCircle size={18}/> Preview mode: no account, user or scan data is shown. Service status below is live.</div>}
      {info?.dummy && <div className="error-banner"><AlertCircle size={18}/> A DUMMY test model bundle is connected. Every prediction it produces is meaningless — deploy the frozen thesis bundle before any demonstration.</div>}
      {h && !orderOk && <div className="error-banner"><AlertCircle size={18}/> The model's class order ({info?.classOrder?.join(", ")}) does not match the study order ({CLASS_ORDER.join(", ")}).</div>}

      <section className="page-heading"><div><p className="eyebrow">PLATFORM CONTROL CENTER</p><h1>Admin dashboard</h1><p className="muted">Usage totals, model status and the latest prediction records.</p></div>
        <div className="refresh-area"><button className="primary-btn" disabled={busy} onClick={refreshAll}><RefreshCw size={16} className={busy ? "spin" : ""}/>{busy ? "Refreshing…" : "Refresh"}</button>{lastUpdated && <span className="updated-label">Updated {lastUpdated.toLocaleTimeString()}</span>}</div>
      </section>

      {error && <ErrorBanner message={error}/>}

      <section className="metric-grid" aria-label="Platform metrics">
        <Metric icon={<Users/>} label="Registered users" value={preview ? "—" : formatNumber(overview?.users)} hint="User profile documents"/>
        <Metric icon={<ScanLine/>} label="Total scans" value={preview ? "—" : formatNumber(overview?.scans)} hint="Saved prediction records"/>
        <Metric icon={apiOnline ? <Wifi/> : <WifiOff/>} label="Backend API" value={apiOnline === null ? "Checking" : apiOnline ? "Online" : "Offline"} hint="Worker /api/health" status={apiOnline === null ? "neutral" : apiOnline ? "good" : "bad"}/>
        <Metric icon={<Activity/>} label="AI model" value={!h ? "—" : !h.aiConfigured ? "Not connected" : info?.dummy ? "Test model" : model?.reachable === false ? "Unreachable" : "Connected"} hint={model?.active ? `${model.active.name} v${model.active.version}`.slice(0, 40) : info?.bundleId ? `Bundle ${info.bundleId.slice(0, 28)}` : "Inference endpoint"} status={!h ? "neutral" : !h.aiConfigured || info?.dummy || model?.reachable === false ? "warn" : "good"}/>
        <Metric icon={<Database/>} label="Database writes" value={!h ? "—" : h.databaseConfigured ? "Configured" : "Not configured"} hint="Worker → Firestore credentials" status={!h ? "neutral" : h.databaseConfigured ? "good" : "bad"}/>
        <Metric icon={<HardDrive/>} label="Scan photos" value={!h ? "—" : h.imageStorage === "none" ? "Not stored" : h.storageConfigured ? "Firebase Storage" : "Not configured"} hint={h?.imageStorage === "none" ? "Direct upload · preview only" : "Worker → Storage bucket"} status={!h ? "neutral" : h.imageStorage === "none" || h.storageConfigured ? "good" : "bad"}/>
      </section>

      <InsightsPanel refreshKey={insightsKey} preview={preview}/>

      <section className="content-grid">
        <article className="panel breakdown-panel">
          <div className="panel-heading"><div><h2>Predictions by class</h2><p>Exact totals over all saved scans</p></div><span className="subtle-icon"><BarChart3 size={19}/></span></div>
          {preview ? <EmptyState icon={<Database/>} title="Live data hidden" text="Sign in as an administrator to see totals."/>
            : !overview && overviewBusy ? <LoadingState/>
            : !overview?.scans ? <EmptyState icon={<Database/>} title="No scans yet" text="Totals appear after the first saved scan."/>
            : <div className="breakdown-list">
              {CLASS_ORDER.map(id => {
                const n = overview.classCounts[id] ?? 0;
                const share = n / totalForShare;
                return <div className="breakdown-item" key={id}><div className="breakdown-meta"><span>{CLASSES[id].label}</span><strong>{formatNumber(n)} <small>({percent(share)})</small></strong></div><div className="progress-track"><div className={`progress-fill fill-${CLASSES[id].tone}`} style={{ width: `${share * 100}%` }}/></div></div>;
              })}
              {overview.otherScans > 0 && <p className="sample-note">{formatNumber(overview.otherScans)} older record(s) use a class outside the study taxonomy (legacy data).</p>}
            </div>}
          <p className="sample-note">Counts of model predictions from app usage. They are not confirmed diagnoses and not thesis evaluation results.</p>

          <div className="model-box">
            <h3><Cpu size={15}/> Active model</h3>
            {model?.active ? <dl>
              <div><dt>Model</dt><dd><strong>{model.active.name}</strong> · v{model.active.version}</dd></div>
              <div><dt>Backbones</dt><dd>{membersLabel(model.active.members)}</dd></div>
              <div><dt>Fusion / profile</dt><dd>{fusionLabel(model.active.fusionMethod)} · <code>{model.active.profile || "default"}</code></dd></div>
              <div><dt>Bundle</dt><dd><code>{info?.bundleId || "—"}</code>{info?.inputSize ? ` · ${info.inputSize}px ${info.resizeMode || ""}` : ""}</dd></div>
            </dl> : info ? <dl>
              <div><dt>Bundle (Worker default, not registered)</dt><dd><code>{info.bundleId || "—"}</code></dd></div>
              <div><dt>Fusion</dt><dd>{fusionLabel(info.fusionMethod)}</dd></div>
              <div><dt>Members</dt><dd>{(info.members || []).map(m => memberLabel(m.name || "")).join(", ") || "—"}</dd></div>
            </dl> : <p className="muted">{h?.aiConfigured ? "Model server did not return details." : "No model connected."}</p>}
            {!preview && <button className="text-btn manage-link" onClick={() => go("models")}>Manage models <ArrowRight size={13}/></button>}
          </div>
        </article>

        <article className="panel scans-panel">
          <div className="panel-heading scans-heading"><div><h2>Latest scan records</h2><p>Newest first · photos are not shown to admins</p></div><span className="record-count">{preview ? "—" : `${scans.length} loaded`}</span></div>
          <div className="table-tools">
            <label className="filter-box">Class
              <select value={classFilter} onChange={e => setClassFilter(e.target.value)} disabled={preview || pageBusy}>
                <option value="">All</option>
                {CLASS_ORDER.map(id => <option key={id} value={id}>{CLASSES[id].label}</option>)}
              </select>
            </label>
            <span className="table-caption">{PAGE_SIZE} records per page</span>
          </div>
          <div className="table-scroll"><table><thead><tr><th scope="col">Prediction</th><th scope="col">User ID</th><th scope="col">Probability</th><th scope="col">Notes</th><th scope="col">User feedback</th><th scope="col">Model</th><th scope="col">Date & time</th></tr></thead><tbody>
            {preview ? <tr><td colSpan={7}><EmptyState title="No preview data" text="Real records are never fabricated in preview mode."/></td></tr>
              : pageBusy && !scans.length ? <tr><td colSpan={7}><LoadingState/></td></tr>
              : scans.map(scan => <tr key={scan.id}>
                <td><span className={`class-pill tone-${classTone(scan.classId)}`}>{classLabel(scan.classId) || "Unclassified"}</span></td>
                <td><span className="uid-cell" title={scan.userId}>{scan.userId ? `${scan.userId.slice(0, 8)}…` : "—"}</span></td>
                <td><span className="confidence-pill">{percent(scan.confidence)}</span></td>
                <td className="notes-cell">{reviewFlags(scan).map(f => f.label).join(", ") || "—"}</td>
                <td><FeedbackCell scan={scan}/></td>
                <td className="model-cell" title={[scan.modelId, scan.model?.bundleId, scan.model?.profile].filter(Boolean).join(" · ")}>{scan.registryModel ? <>{scan.registryModel.name}<small>v{scan.registryModel.version}</small></> : scan.model?.bundleId ? `${scan.model.bundleId.slice(0, 18)}${scan.model.bundleId.length > 18 ? "…" : ""}` : "—"}</td>
                <td className="date-cell">{formatDate(scan.createdAt)}</td>
              </tr>)}
            {!preview && !pageBusy && scans.length === 0 && <tr><td colSpan={7}><EmptyState title="No scan records" text={classFilter ? "No scans with this prediction." : "New saved scans will appear here."}/></td></tr>}
          </tbody></table></div>
          {!preview && <div className="pagination"><span>Page {cursorHistory.length + 1}</span><div>
            <button className="page-btn" disabled={pageBusy || cursorHistory.length === 0} onClick={() => { const hist = cursorHistory.slice(0, -1); setCursorHistory(hist); void loadPage(hist[hist.length - 1]); }}><ChevronLeft size={16}/> Previous</button>
            <button className="page-btn" disabled={pageBusy || !cursor} onClick={() => { if (cursor) { setCursorHistory(hist => [...hist, cursor]); void loadPage(cursor); } }}>Next <ChevronRight size={16}/></button>
          </div></div>}
        </article>
      </section>

      <section className="security-panel"><div className="security-icon"><ShieldCheck size={22}/></div><div><h3>Security & research data separation</h3><p>Admin access requires the Firebase custom claim <code>admin: true</code>, enforced by Firestore Security Rules. Scan records are written only by the Worker after it validates the model output against the 3-class study contract. App uploads are not part of the thesis datasets; do not copy them into training, validation or the locked field test set without consent and a documented protocol amendment.</p></div></section>
      </>}
      <footer className="dashboard-footer" data-build={APP_BUILD_TAG}><span>EggplantCare AI · Admin console · v{APP_VERSION}</span><span>{apiOnline ? `Backend reachable${h?.release ? ` · API v${h.release}` : ""}` : apiOnline === false ? "Backend unreachable" : "Checking backend"}</span></footer>
    </main>
  </div>;
}

type View = "overview" | "models" | "admins";
function viewFromHash(): View {
  const h = window.location.hash;
  return h === "#models" ? "models" : h === "#admins" ? "admins" : "overview";
}

function FeedbackCell({ scan }: { scan: ScanRecord }) {
  const fb = scan.feedback;
  if (!fb) return <span className="fb-none">—</span>;
  if (fb.verdict === "correct") return <span className="fb-pill fb-good" title={fb.note || undefined}>Correct</span>;
  const actual = fb.actualClass === "unsure" ? "not sure" : fb.actualClass ? classLabel(fb.actualClass) : "";
  return <span className="fb-pill fb-bad" title={fb.note || undefined}>Wrong{actual ? ` → ${actual}` : ""}</span>;
}

function Metric({ icon, label, value, hint, status = "neutral" }: { icon: ReactNode; label: string; value: string; hint: string; status?: "neutral" | "good" | "bad" | "warn" }) {
  return <article className="metric-card"><div className="metric-top"><span>{label}</span><span className="metric-icon">{icon}</span></div><div className="metric-value">{value}</div><div className={`metric-hint ${status}`}><span className="tiny-dot"/>{hint}</div></article>;
}
function ErrorBanner({ message }: { message: string }) { return <div className="error-banner" role="alert"><AlertCircle size={18}/><span>{message}</span></div>; }
function EmptyState({ icon, title, text }: { icon?: ReactNode; title: string; text: string }) { return <div className="empty-state">{icon && <span className="empty-icon">{icon}</span>}<strong>{title}</strong><span>{text}</span></div>; }
function LoadingState() { return <div className="loading-state"><LoaderCircle className="spin" size={20}/> Loading…</div>; }
function FullScreen({ children }: { children: ReactNode }) { return <div className="fullscreen-state">{children}</div>; }
function formatNumber(value?: number) { return value === undefined ? "—" : new Intl.NumberFormat().format(value); }
function formatDate(value?: string) { const date = value ? new Date(value) : null; return date && !Number.isNaN(date.getTime()) ? date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "—"; }
