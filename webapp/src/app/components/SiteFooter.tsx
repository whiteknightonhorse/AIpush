import { Link } from "react-router-dom";

const ITEMS: Array<{ label: string; to: string; external?: boolean; server?: boolean }> = [
  { label: "Free analyzer", to: "/" },
  { label: "AEO Analysis", to: "/analysis", server: true },
  { label: "Fleet Live", to: "/fleet-live" },
  { label: "Privacy", to: "/privacy" },
  { label: "Terms", to: "/terms" },
  { label: "Contact", to: "mailto:support@aipush.app", external: true },
  { label: "LinkedIn", to: "https://www.linkedin.com/company/144038518/", external: true },
  { label: "X", to: "https://x.com/aipush_app", external: true },
  { label: "GitHub", to: "https://github.com/whiteknightonhorse", external: true },
];
const FADE = { opacity: 0.7 };

export function SiteFooter() {
  return (
    <footer className="footer footer--uxfix" data-testid="site-footer">
      <div className="container">
        <div className="footer-bottom--uxfix" style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 16, flexWrap: "wrap", fontSize: 13 }}>
          {ITEMS.map((i) =>
            i.to.startsWith("/") && !i.server ? (
              <Link key={i.label} to={i.to} style={FADE}>{i.label}</Link>
            ) : i.to.startsWith("mailto:") || i.server ? (
              <a key={i.label} href={i.to} style={FADE}>{i.label}</a>
            ) : (
              <a key={i.label} href={i.to} target="_blank" rel="noopener noreferrer" style={FADE}>{i.label}</a>
            ),
          )}
          <span>&copy; {new Date().getFullYear()} AIPUSH</span>
        </div>
      </div>
    </footer>
  );
}
