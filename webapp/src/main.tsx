import "./styles.css";
import React from "react";
import ReactDOM from "react-dom/client";
import { useTheme } from "./useTheme";
import { SiteFooter } from "./app/components/SiteFooter";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  useLocation,
  Navigate,
} from "react-router-dom";

import { AeoAnalyzer } from "./app/aeo/AeoAnalyzer";
import { HowToRankInChatgpt } from "./app/pages/seo/HowToRankInChatgpt";
import { HowToGetMentionedInChatgpt } from "./app/pages/seo/HowToGetMentionedInChatgpt";
import { LlmSeo } from "./app/pages/seo/LlmSeo";
import { OptimizeWebsiteForAi } from "./app/pages/seo/OptimizeWebsiteForAi";
import { AiSearchOptimization } from "./app/pages/seo/AiSearchOptimization";
import { ChatgptIndexing } from "./app/pages/seo/ChatgptIndexing";
import { HowToAppearInAiAnswers } from "./app/pages/seo/HowToAppearInAiAnswers";
import { AiSeoConsultant } from "./app/pages/seo/AiSeoConsultant";
import { AiSeoCompany } from "./app/pages/seo/AiSeoCompany";
import { AiSeoAgency } from "./app/pages/seo/AiSeoAgency";
import { AiVisibilityTracking } from "./app/pages/seo/AiVisibilityTracking";
import { GenerativeEngineOptimizationGuide } from "./app/pages/seo/GenerativeEngineOptimizationGuide";
import { AiSeoServices } from "./app/pages/seo/AiSeoServices";
import { AiCitationOptimizationGuide } from "./app/pages/seo/AiCitationOptimizationGuide";
import { AnswerEngineOptimizationGuide } from "./app/pages/seo/AnswerEngineOptimizationGuide";
import { AiSeoVsTraditionalSeoGuide } from "./app/pages/seo/AiSeoVsTraditionalSeoGuide";
import { CompetitiveIntelligenceReport } from "./app/pages/seo/CompetitiveIntelligenceReport";
import { AiCompetitorAnalysisTool } from "./app/pages/seo/AiCompetitorAnalysisTool";
import { Privacy } from "./app/pages/Privacy";
import { Methodology } from "./app/pages/Methodology";
import { DashBro } from "./app/pages/DashBro";

/* ================= tiny route components ================= */

function ContactRedirect() {
  React.useEffect(() => { window.location.href = "mailto:support@aipush.app"; }, []);
  return <p style={{textAlign:"center",padding:"4rem",color:"var(--text-primary)"}}>Redirecting to <a href="mailto:support@aipush.app">support@aipush.app</a>...</p>;
}

/* ================= shell ================= */

function Shell({ children }: { children: React.ReactNode }) {
  const { theme, toggle } = useTheme();
  const location = useLocation();
  const isLoginPage = location.pathname === "/login";
  const isMinimalShell = isLoginPage;

  return (
    <div className="app-root">
      <a href="#main-content" className="skip-nav">Skip to content</a>
      {/* Unified site standard: fixed floating theme toggle top-right (same as the
          homepage) — no header bar/wordmark, consistent across all pages. */}
      {!isMinimalShell && (
        <button
          type="button"
          onClick={toggle}
          aria-label="Toggle light or dark theme"
          data-testid="shell-theme-toggle"
          title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          style={{
            position: "fixed", top: 16, right: 16, zIndex: 40,
            display: "grid", placeItems: "center", width: 40, height: 40,
            borderRadius: 999, cursor: "pointer",
            background: theme === "dark" ? "#1e1e2e" : "#ffffff",
            border: `1px solid ${theme === "dark" ? "#313244" : "#ccd0da"}`,
            color: theme === "dark" ? "#a6adc8" : "#6c6f85",
            boxShadow: "0 1px 3px rgba(0,0,0,.12)",
          }}
        >
          {theme === "dark" ? (
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2" /><path d="M12 2v2.5M12 19.5V22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M2 12h2.5M19.5 12H22M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" /></svg>
          ) : (
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>
          )}
        </button>
      )}

      <div className="app-content" id="main-content">{children}</div>

      {!isMinimalShell && <SiteFooter />}
    </div>
  );
}

const DASHBRO_PATH = import.meta.env.VITE_DASHBRO_PATH || "";

function RequireAdminAuth({ children }: { children: React.ReactElement }) {
  const [state, setState] = React.useState<"loading" | "ok" | "denied">("loading");
  React.useEffect(() => {
    if (!DASHBRO_PATH) { setState("denied"); return; }
    fetch(`/api/${DASHBRO_PATH}/ping`, { credentials: "include" })
      .then((r) => setState(r.ok ? "ok" : "denied"))
      .catch(() => setState("denied"));
  }, []);
  if (state === "loading") return null;
  if (state === "denied") { window.location.assign("/login"); return null; }
  return children;
}

const FleetLive = React.lazy(() => import("./app/pages/fleet-live/FleetLive").then((m) => ({ default: m.FleetLive })));

function AppRoutes() {
  return (
    <Routes>
      {DASHBRO_PATH && (
        <Route path={`/${DASHBRO_PATH}`} element={<RequireAdminAuth><DashBro /></RequireAdminAuth>} />
      )}
      {/* AEO Analyzer — standalone, NO site header/footer (own chrome only) */}
      <Route path="/" element={<AeoAnalyzer />} />
      <Route path="/analyzer" element={<AeoAnalyzer />} />
      {/* Fleet Live — standalone (stream frame has no site chrome), public, linked from the shell footer */}
      <Route path="/fleet-live" element={<React.Suspense fallback={null}><FleetLive /></React.Suspense>} />
      <Route path="*" element={<ShellRoutes />} />
    </Routes>
  );
}

function ScrollToHash() {
  const location = useLocation();
  const scrollTo = React.useCallback(() => {
    const hash = window.location.hash;
    if (!hash) return false;
    const el = document.getElementById(hash.slice(1));
    if (el) { const top = el.getBoundingClientRect().top + window.scrollY - 80; document.documentElement.scrollTo({ top }); return true; }
    return false;
  }, []);
  React.useEffect(() => {
    if (location.hash) {
      if (!scrollTo()) { const t = setTimeout(scrollTo, 350); return () => clearTimeout(t); }
    }
  }, [location.hash, location.pathname, scrollTo]);
  React.useEffect(() => {
    const handler = () => scrollTo();
    window.addEventListener("hashchange", handler);
    return () => window.removeEventListener("hashchange", handler);
  }, [scrollTo]);
  return null;
}

function CanonicalUpdater() {
  const { pathname } = useLocation();
  React.useEffect(() => {
    const url = "https://aipush.app" + pathname;
    const canon = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (canon) canon.href = url;
    const og = document.querySelector('meta[property="og:url"]') as HTMLMetaElement | null;
    if (og) og.content = url;
  }, [pathname]);
  return null;
}

function ShellRoutes() {
  return (
    <Shell>
      <ScrollToHash />
      <CanonicalUpdater />
      <Routes>
          {/* ARCHIVED old-product surfaces — redirect to the analyzer.
              (Old crypto/MIP landing, audit, login, dashboard, market report,
              how-it-works guide, ads and offer landing pages. SEO article pages
              stay live below.) */}
          <Route path="/home" element={<Navigate to="/" replace />} />
          <Route path="/login" element={<Navigate to="/" replace />} />
          <Route path="/audit" element={<Navigate to="/" replace />} />
          <Route path="/guide" element={<Navigate to="/" replace />} />
          <Route path="/guide/*" element={<Navigate to="/" replace />} />
          <Route path="/mip" element={<Navigate to="/" replace />} />
          <Route path="/how-to-rank-in-chatgpt" element={<HowToRankInChatgpt />} />
          <Route path="/how-to-get-mentioned-in-chatgpt" element={<HowToGetMentionedInChatgpt />} />
          <Route path="/llm-seo" element={<LlmSeo />} />
          <Route path="/optimize-website-for-ai" element={<OptimizeWebsiteForAi />} />
          <Route path="/ai-search-optimization" element={<AiSearchOptimization />} />
          <Route path="/chatgpt-indexing" element={<ChatgptIndexing />} />
          <Route path="/how-to-appear-in-ai-answers" element={<HowToAppearInAiAnswers />} />
          <Route path="/ai-seo-consultant" element={<AiSeoConsultant />} />
          <Route path="/ai-seo-company" element={<AiSeoCompany />} />
          <Route path="/ai-seo-agency" element={<AiSeoAgency />} />
          <Route path="/ai-visibility-tracking" element={<AiVisibilityTracking />} />
          <Route path="/generative-engine-optimization" element={<GenerativeEngineOptimizationGuide />} />
          <Route path="/ai-seo-services" element={<AiSeoServices />} />
          <Route path="/ai-citation-optimization-guide" element={<AiCitationOptimizationGuide />} />
          <Route path="/answer-engine-optimization-guide" element={<AnswerEngineOptimizationGuide />} />
          <Route path="/ai-seo-vs-traditional-seo" element={<Navigate to="/ai-seo-vs-traditional-seo-guide" replace />} />
          <Route path="/ai-seo-vs-traditional-seo-guide" element={<AiSeoVsTraditionalSeoGuide />} />
          <Route path="/competitor-analysis-report" element={<Navigate to="/competitive-intelligence-report" replace />} />
          <Route path="/competitive-intelligence-report" element={<CompetitiveIntelligenceReport />} />
          <Route path="/ai-competitor-analysis-tool" element={<AiCompetitorAnalysisTool />} />
          <Route path="/add-my-business-to-chatgpt" element={<Navigate to="/" replace />} />
          <Route path="/how-chatgpt-recommends-businesses" element={<Navigate to="/" replace />} />
          <Route path="/get-indexed-by-ai" element={<Navigate to="/" replace />} />
          <Route path="/agent-api" element={<Navigate to="/" replace />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/methodology" element={<Methodology />} />
          <Route path="/terms" element={<Navigate to="/privacy#terms" replace />} />
          <Route path="/contact" element={<ContactRedirect />} />
          <Route path="/mcp" element={<Navigate to="/" replace />} />
          <Route path="/ads/*" element={<Navigate to="/" replace />} />
          {/* ARCHIVED authed dashboards — redirect to the analyzer. */}
          <Route path="/dashboard" element={<Navigate to="/" replace />} />
          <Route path="/client" element={<Navigate to="/" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Shell>
  );
}

function NotFound() {
  React.useEffect(() => {
    document.title = "Page Not Found — AIPUSH";
    const robots = document.querySelector('meta[name="robots"]');
    const prev = robots?.getAttribute("content") ?? "";
    if (robots) robots.setAttribute("content", "noindex");
    return () => { if (robots) robots.setAttribute("content", prev); };
  }, []);

  return (
    <main className="aipush-seo-page" style={{ textAlign: "center", paddingTop: 80 }}>
      <h1 className="aipush-seo-heroTitle">Page Not Found</h1>
      <p style={{ color: "var(--text-secondary)", fontSize: 16, margin: "16px 0 32px", lineHeight: 1.6 }}>
        The page you are looking for does not exist or has been moved.
      </p>
      <div style={{ display: "flex", gap: 16, justifyContent: "center", flexWrap: "wrap" }}>
        <Link to="/" className="btn hero-cta--uxfix" style={{ marginTop: 0 }}>&larr; Back to Home</Link>
      </div>
    </main>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);