import { useTheme } from "../../useTheme";

const ICON = { width: "1em", height: "1em", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <div style={{ position: "fixed", top: 16, right: 16, zIndex: 40 }}>
      <button aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"} data-testid="theme-toggle"
        onClick={toggle}
        style={{ width: 40, height: 40, borderRadius: 999, display: "grid", placeItems: "center", cursor: "pointer", fontSize: 18, background: "var(--surface-card)", color: "var(--text-secondary)", border: "1px solid var(--surface-border)", boxShadow: "var(--shadow-sm)" }}>
        {theme === "dark"
          ? <svg {...ICON}><circle cx="12" cy="12" r="4.2" /><path d="M12 2v2.5M12 19.5V22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M2 12h2.5M19.5 12H22M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" /></svg>
          : <svg {...ICON}><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>}
      </button>
    </div>
  );
}
