import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { BookOpen, CircleHelp, History, Home, Languages, Menu, Microscope, Moon, PanelLeftClose, PanelLeftOpen, ScanLine, ShieldCheck, Sprout, Sun, UserRound, X } from "lucide-react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { APP_BUILD_TAG, APP_VERSION, auth, firebaseConfigured } from "@eggplant/shared";
import { AuthDialog } from "./components/AuthDialog";
import { serviceSummary, useService } from "./service";
import { useI18n, type MessageKey } from "./i18n";
import Dashboard from "./pages/Dashboard";

const Detect = lazy(() => import("./pages/Detect"));
const HistoryPage = lazy(() => import("./pages/History"));
const Library = lazy(() => import("./pages/Library"));
const HowItWorks = lazy(() => import("./pages/HowItWorks"));
const ModelPage = lazy(() => import("./pages/ModelPage"));
const ProfilePage = lazy(() => import("./pages/Profile"));
const NotFound = lazy(() => import("./pages/NotFound"));

const nav: { to: string; label: MessageKey; icon: typeof Home }[] = [
  { to: "/", label: "nav.overview", icon: Home },
  { to: "/detect", label: "nav.detect", icon: ScanLine },
  { to: "/history", label: "nav.history", icon: History },
  { to: "/library", label: "nav.library", icon: BookOpen },
  { to: "/how-it-works", label: "nav.how", icon: CircleHelp },
  { to: "/model", label: "nav.model", icon: Microscope },
  { to: "/profile", label: "nav.profile", icon: UserRound }
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!firebaseConfigured);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarExpanded, setSidebarExpanded] = useState(() => { try { return localStorage.getItem("eggplantcare.sidebar") !== "collapsed"; } catch { return true; } });
  const [authMode, setAuthMode] = useState<"signin" | "signup" | null>(null);
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  const service = useService();
  const { t, lang, setLang } = useI18n();
  const status = serviceSummary(service);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => { if (auth) return onAuthStateChanged(auth, u => { setUser(u); setAuthReady(true); }); }, []);
  useEffect(() => { try { localStorage.setItem("eggplantcare.sidebar", sidebarExpanded ? "expanded" : "collapsed"); } catch { /* storage unavailable */ } }, [sidebarExpanded]);
  useEffect(() => { setMobileOpen(false); window.scrollTo(0, 0); }, [location.pathname]);
  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next ? "#0e1712" : "#174b32");
    try { localStorage.setItem("eggplantcare.theme", next ? "dark" : "light"); } catch { /* storage unavailable */ }
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMobileOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const closeAuth = useCallback(() => setAuthMode(null), []);
  const openSignIn = useCallback(() => setAuthMode("signin"), []);

  const navItem = nav.find(n => n.to === location.pathname);
  const pageTitle = navItem ? t(navItem.label) : t("header.defaultTitle");
  useEffect(() => { document.title = `${pageTitle} · EggplantCare AI`; }, [pageTitle]);
  if (!authReady) return <div className="min-h-screen grid place-items-center text-forest">{t("loadingApp")}</div>;

  return <div className="min-h-screen">
    <a href="#main" className="skip-link">{t("skip")}</a>
    <aside className={`app-sidebar fixed z-40 inset-y-0 left-0 bg-white border-r border-[#e8eee9] px-3 py-5 flex flex-col transition-all duration-300 ${sidebarExpanded ? "w-[260px]" : "w-[84px]"} ${mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`} aria-label="Main navigation">
      <div className={`flex items-center gap-3 px-2 mb-8 min-h-[48px] ${sidebarExpanded ? "" : "justify-center"}`}>
        <div className="w-11 h-11 shrink-0 rounded-2xl bg-forest text-white grid place-items-center shadow-lg shadow-green-900/10"><Sprout size={24}/></div>
        {sidebarExpanded && <div className="min-w-0"><div className="font-display font-extrabold text-[17px] text-forest">EggplantCare</div><div className="text-[10px] tracking-[.18em] text-leaf font-bold">{t("brand.sub")}</div></div>}
        <button className="ml-auto hidden lg:grid place-items-center w-8 h-8 rounded-lg text-slate-400 hover:bg-mint hover:text-forest" onClick={() => setSidebarExpanded(v => !v)} aria-label={sidebarExpanded ? t("nav.collapse") : t("nav.expand")}>{sidebarExpanded ? <PanelLeftClose size={19}/> : <PanelLeftOpen size={19}/>}</button>
        <button aria-label={t("nav.close")} className="ml-auto lg:hidden text-slate-400" onClick={() => setMobileOpen(false)}><X/></button>
      </div>
      <nav className="space-y-1">{nav.map(n =>
        <NavLink key={n.to} to={n.to} end={n.to === "/"} title={!sidebarExpanded ? t(n.label) : undefined} className={({ isActive }) => `sidebar-link ${!sidebarExpanded ? "sidebar-collapsed" : ""} ${isActive ? "active" : ""}`}>
          <n.icon size={19}/>{sidebarExpanded && <span>{t(n.label)}</span>}
        </NavLink>)}
      </nav>
      <div className="mt-auto rounded-2xl bg-[#f0f7f1] p-3">
        <div className={`flex items-center gap-2 text-forest font-bold text-sm ${!sidebarExpanded ? "justify-center" : ""}`}><ShieldCheck size={18}/>{sidebarExpanded && t("proto.title")}</div>
        {sidebarExpanded && <p className="text-xs text-slate-500 leading-5 mt-2">{t("proto.text")}</p>}
      </div>
    </aside>
    {mobileOpen && <div className="fixed inset-0 bg-black/35 z-30 lg:hidden" onClick={() => setMobileOpen(false)}/>}

    <main id="main" className={`min-h-screen transition-[margin] duration-300 ${sidebarExpanded ? "lg:ml-[260px]" : "lg:ml-[84px]"}`}>
      <header className="app-header h-[76px] bg-white/90 backdrop-blur border-b border-[#e8eee9] sticky top-0 z-20 flex items-center justify-between px-4 md:px-8">
        <div className="flex items-center gap-3 min-w-0">
          <button aria-label={t("nav.open")} className="lg:hidden text-forest" onClick={() => setMobileOpen(true)}><Menu/></button>
          <div className="min-w-0"><div className="text-[11px] text-slate-400">EggplantCare AI <span className="mx-1">/</span> {t("header.workspace")}</div><div className="font-display font-bold text-lg leading-6 truncate">{pageTitle}</div></div>
        </div>
        <div className="flex items-center gap-2 md:gap-3">
          <button onClick={service.refresh} title={`${t("header.recheck")}${service.model?.active ? ` · ${service.model.active.name} v${service.model.active.version}` : ""}`} className={`hidden md:flex items-center gap-2 text-xs font-semibold status-${status.tone}`}><span className="status-led"/>{t(status.key)}</button>
          <button onClick={toggleTheme} aria-label={dark ? t("theme.toLight") : t("theme.toDark")} title={dark ? t("theme.toLight") : t("theme.toDark")} aria-pressed={dark} className="theme-btn">{dark ? <Sun size={17}/> : <Moon size={17}/>}</button>
          <button onClick={() => setLang(lang === "en" ? "bn" : "en")} aria-label={t("lang.switchLabel")} className="lang-btn"><Languages size={15}/><span className="hidden sm:inline">{t("lang.switch")}</span><span className="sm:hidden">{lang === "en" ? "বাং" : "EN"}</span></button>
          <button className="whitespace-nowrap text-xs sm:text-sm font-bold text-forest border border-[#dce9df] rounded-xl px-3 py-2 hover:bg-mint" onClick={async () => { if (user && auth) { await signOut(auth); navigate("/"); } else openSignIn(); }}>{user ? t("header.signOut") : t("header.signIn")}</button>
          <button onClick={() => navigate("/profile")} aria-label={t("header.profile")} className="w-10 h-10 rounded-full bg-mint text-forest grid place-items-center font-bold overflow-hidden">{user?.photoURL ? <img src={user.photoURL} alt="" className="w-full h-full object-cover"/> : user?.displayName?.[0]?.toUpperCase() || user?.email?.[0]?.toUpperCase() || "G"}</button>
        </div>
      </header>
      <div className="page-wrap max-w-[1500px] mx-auto p-4 md:p-8">
        <Suspense fallback={<div className="py-20 text-center text-sm text-slate-400">{t("loading")}</div>}>
          <Routes>
            <Route path="/" element={<Dashboard user={user} onSignIn={openSignIn}/>}/>
            <Route path="/detect" element={<Detect user={user} onSignIn={openSignIn}/>}/>
            <Route path="/history" element={<HistoryPage user={user}/>}/>
            <Route path="/library" element={<Library/>}/>
            <Route path="/how-it-works" element={<HowItWorks/>}/>
            <Route path="/model" element={<ModelPage/>}/>
            <Route path="/profile" element={<ProfilePage user={user} onSignIn={openSignIn}/>}/>
            <Route path="*" element={<NotFound/>}/>
          </Routes>
        </Suspense>
        <footer className="no-print text-xs text-slate-400 border-t border-slate-200 mt-12 pt-5 flex flex-wrap justify-between gap-2" data-build={APP_BUILD_TAG}>
          <span>{t("footer.left")} · v{APP_VERSION}</span>
          <span>{t("footer.right")}</span>
        </footer>
      </div>
    </main>
    {authMode && <AuthDialog mode={authMode} onModeChange={setAuthMode} onClose={closeAuth}/>}
  </div>;
}
