import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Copy, ExternalLink, History, KeyRound, LoaderCircle, RefreshCw, ShieldCheck, UserMinus, UserPlus } from "lucide-react";
import { adminGrantAdmin, adminListAdmins, adminRevokeAdmin, ApiRequestError, type AdminAccount, type AdminList } from "@eggplant/shared";

type Toast = { tone: "good" | "bad"; text: string } | null;
const ACTION_LABEL: Record<string, string> = { "admin.grant": "Made admin", "admin.revoke": "Removed admin" };

/** Admins tab: who can open this console, add one by email, remove one. */
export function AdminsPage() {
  const [data, setData] = useState<AdminList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ text: string; permission: boolean; details?: Record<string, string> } | null>(null);
  const [copied, setCopied] = useState(false);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast>(null);
  const [confirm, setConfirm] = useState<AdminAccount | null>(null);

  const say = (t: Toast) => { setToast(t); window.setTimeout(() => setToast(null), 7000); };
  const problem = (e: unknown, fallback: string) => {
    const permission = e instanceof ApiRequestError && e.code === "AUTH_ADMIN_PERMISSION";
    return { text: e instanceof Error ? e.message : fallback, permission, details: e instanceof ApiRequestError ? e.details : undefined };
  };

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try { setData(await adminListAdmins()); }
    catch (e) { setError(problem(e, "Could not load the admin list.")); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function add(event: FormEvent) {
    event.preventDefault();
    const value = email.trim();
    if (!value) return;
    setBusy("add");
    try {
      const r = await adminGrantAdmin(value);
      say({ tone: "good", text: r.alreadyAdmin ? `${r.admin.email} is already an admin.` : `${r.admin.email} is now an admin. They must sign out and sign in again to open the console.` });
      setEmail("");
      await load();
    } catch (e) {
      const p = problem(e, "Could not add this admin.");
      if (p.permission) setError(p); else say({ tone: "bad", text: p.text });
    } finally { setBusy(null); }
  }

  async function remove(account: AdminAccount) {
    setBusy(account.uid);
    try {
      await adminRevokeAdmin(account.uid);
      say({ tone: "good", text: `${account.email} is no longer an admin. Their current session is ended within the hour.` });
      setConfirm(null);
      await load();
    } catch (e) {
      const p = problem(e, "Could not remove this admin.");
      setConfirm(null);
      if (p.permission) setError(p); else say({ tone: "bad", text: p.text });
    } finally { setBusy(null); }
  }

  return <div className="admins-page">
    <section className="page-heading">
      <div><p className="eyebrow">ACCESS CONTROL</p><h1>Admins</h1><p className="muted">People who can open this console. Admin access is the Firebase custom claim <code>admin: true</code>.</p></div>
      <div className="heading-actions"><button className="quiet-btn" disabled={loading} onClick={() => void load()}><RefreshCw size={15} className={loading ? "spin" : ""}/> Refresh</button></div>
    </section>

    {toast && <div className={toast.tone === "good" ? "success-banner" : "error-banner"} role="status">{toast.tone === "good" ? <CheckCircle2 size={18}/> : <AlertCircle size={18}/>}<span>{toast.text}</span></div>}
    {error && (error.permission
      ? <div className="permission-help" role="alert">
          <div className="permission-icon"><KeyRound size={20}/></div>
          <div>
            <h3>One-time setup: let the API manage admins</h3>
            <p>The Worker's service account needs one more Google Cloud role. Everything else keeps working without it.</p>
            <ol>
              <li>Open <a href={error.details?.iamUrl || "https://console.cloud.google.com/iam-admin/iam"} target="_blank" rel="noreferrer">Google Cloud console → IAM <ExternalLink size={12}/></a>{error.details?.projectId ? <> (project <code>{error.details.projectId}</code>)</> : " (project of your Firebase app)"}.</li>
              <li>Find {error.details?.serviceAccount
                ? <><code>{error.details.serviceAccount}</code> <button type="button" className="copy-chip" onClick={() => { void navigator.clipboard?.writeText(error.details!.serviceAccount).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 2000); }); }}><Copy size={12}/>{copied ? "Copied" : "Copy"}</button></>
                : <code>eggplantcare-worker@…iam.gserviceaccount.com</code>} → pencil icon (Edit).</li>
              <li><strong>Add another role</strong> → <code>Firebase Authentication Admin</code> → <strong>Save</strong>.</li>
              <li>Wait about a minute, then press <strong>Try again</strong>. On the laptop, <code>python laptop.py check-admins</code> checks it too.</li>
            </ol>
            <button className="primary-btn small" onClick={() => void load()}><RefreshCw size={14}/> Try again</button>
          </div>
        </div>
      : <div className="error-banner" role="alert"><AlertCircle size={18}/><span>{error.text}</span></div>)}

    <section className="admins-grid">
      <article className="panel">
        <div className="panel-heading"><div><h2>Add an admin</h2><p>The person must sign up in the web app first (same email).</p></div><span className="subtle-icon"><UserPlus size={18}/></span></div>
        <form className="add-admin-form" onSubmit={add}>
          <label className="form-field" htmlFor="new-admin-email">Email address
            <input id="new-admin-email" type="email" autoComplete="off" placeholder="name@example.com" value={email} onChange={e => setEmail(e.target.value)} required disabled={busy === "add"}/>
          </label>
          <button className="primary-btn" type="submit" disabled={busy === "add" || !email.trim()}>{busy === "add" ? <LoaderCircle size={15} className="spin"/> : <UserPlus size={15}/>} Make admin</button>
        </form>
        <ul className="admin-steps">
          <li>They sign up on the web app with this email.</li>
          <li>You add the email here.</li>
          <li>They sign out and sign in again, then open this console.</li>
        </ul>
      </article>

      <article className="panel">
        <div className="panel-heading"><div><h2>Current admins</h2><p>{data ? `${data.admins.length} account(s)` : "—"}</p></div><span className="subtle-icon"><ShieldCheck size={18}/></span></div>
        {loading && !data ? <div className="loading-state"><LoaderCircle className="spin" size={20}/> Loading…</div>
          : !data ? <div className="empty-state"><strong>Admin list not available</strong><span>See the message above.</span></div>
          : <ul className="admin-list">{data.admins.map(a => <li key={a.uid}>
            <div className="admin-avatar" aria-hidden="true">{(a.displayName || a.email || "?").slice(0, 1).toUpperCase()}</div>
            <div className="min0">
              <div className="admin-name">{a.email || a.uid}{a.uid === data.me && <span className="you-pill">You</span>}{a.disabled && <span className="version-pill">Disabled</span>}</div>
              <div className="event-meta">{a.displayName ? `${a.displayName} · ` : ""}Last sign-in {formatDate(a.lastSignInAt)}</div>
            </div>
            {a.uid !== data.me && <button className="danger-btn" disabled={busy !== null} onClick={() => setConfirm(a)}><UserMinus size={14}/> Remove</button>}
          </li>)}</ul>}
      </article>
    </section>

    <article className="panel admin-events">
      <div className="panel-heading"><div><h2>Change history</h2><p>Who added or removed admins</p></div><span className="subtle-icon"><History size={18}/></span></div>
      {data?.events.length ? <ul className="event-list">{data.events.map(e => <li key={e.id}>
        <div><strong>{ACTION_LABEL[e.action] || e.action}</strong> {e.targetEmail}<div className="event-meta">{formatDate(e.at)} · by {e.by}</div></div>
      </li>)}</ul> : <p className="muted">No changes recorded yet. The first admin was set with the command-line script.</p>}
    </article>

    {confirm && <div className="modal-backdrop" onClick={() => busy === null && setConfirm(null)}>
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="remove-admin-title" onClick={e => e.stopPropagation()}>
        <div className="modal-head"><h2 id="remove-admin-title">Remove admin?</h2></div>
        <p className="muted"><strong>{confirm.email}</strong> will lose access to this console. Their current session ends within the hour. You can add them again later.</p>
        <div className="modal-actions">
          <button className="quiet-btn" disabled={busy !== null} onClick={() => setConfirm(null)}>Cancel</button>
          <button className="danger-btn" disabled={busy !== null} onClick={() => void remove(confirm)}>{busy === confirm.uid ? <LoaderCircle size={14} className="spin"/> : <UserMinus size={14}/>} Remove admin</button>
        </div>
      </div>
    </div>}
  </div>;
}

function formatDate(value?: string | null) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "never";
}
