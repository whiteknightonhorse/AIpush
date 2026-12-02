import React from "react";
import { useLocation } from "react-router-dom";
import strings from "./strings.json";
import { FleetView } from "./FleetView";
import { SiteFooter } from "../../components/SiteFooter";
import { FleetGraph } from "./FleetGraph";
import { buildModel, freshEvents } from "./model";

const STATE_URL = "/api/fleet-live/state";
const POLL_MS = 15000;
const PULSE_GAP_MS = 700;
const PULSES_MAX = 8;

interface Snap { payload: any; at: number }

function setMeta(name: string, content: string) {
  document.querySelector(`meta[name="${name}"]`)?.setAttribute("content", content);
}

export function FleetLive() {
  const stream = new URLSearchParams(useLocation().search).get("stream") === "1";

  const [snap, setSnap] = React.useState<Snap | null>(null);
  const [now, setNow] = React.useState(() => Date.now());
  const [fresh, setFresh] = React.useState<Set<string>>(() => new Set());
  const prev = React.useRef<any>(null);
  const seen = React.useRef<Set<string> | null>(null);

  React.useEffect(() => {
    const oldTitle = document.title;
    const desc = document.querySelector('meta[name="description"]');
    const oldDesc = desc?.getAttribute("content") ?? "";
    document.title = strings.head.title;
    setMeta("description", strings.head.description);
    return () => { document.title = oldTitle; setMeta("description", oldDesc); };
  }, []);

  // The stream frame is the dark design; it neither reads nor writes the stored theme.
  React.useEffect(() => {
    if (!stream) return;
    const root = document.documentElement;
    const old = root.getAttribute("data-theme");
    root.setAttribute("data-theme", "dark");
    root.style.overflow = "hidden";
    return () => { root.style.overflow = ""; if (old) root.setAttribute("data-theme", old); };
  }, [stream]);

  React.useEffect(() => {
    let alive = true;
    const load = async () => {
      if (document.hidden) return;
      let payload: any = { schema: "fleet-public/1", publish: "unknown", stale: true };
      try {
        const r = await fetch(STATE_URL, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(10000) });
        if (r.ok) payload = await r.json();
        else if (prev.current) return;
      } catch {
        if (prev.current) return;
      }
      if (!alive) return;
      prev.current = payload;
      setSnap({ payload, at: Date.now() });
    };
    const onVisible = () => { if (!document.hidden) void load(); };
    void load();
    const timer = setInterval(() => void load(), POLL_MS);
    document.addEventListener("visibilitychange", onVisible);
    return () => { alive = false; clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, []);

  React.useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const p = snap?.payload;
  const ageMs = snap ? (Number.isFinite(p?.age_s) ? p.age_s * 1000 + (now - snap.at) : now - Date.parse(p?.generated_at)) : 0;
  const age = Number.isNaN(ageMs) ? Infinity : ageMs;
  const staleNow = snap ? age > (Number.isInteger(p?.stale_after_s) ? p.stale_after_s * 1000 : 0) : false;
  const model = React.useMemo(() => (snap ? buildModel(snap.payload, age) : null), [snap, staleNow]);

  // An event id not seen on the previous poll sends one pulse (the route's counts already carry its effect, so the pulse is visual only).
  React.useEffect(() => {
    if (!model || model.mode === "off") return;
    const r = freshEvents(seen.current, model.events);
    seen.current = r.seen;
    setFresh(new Set(r.fresh.map((e) => e.id)));
    const timers = r.fresh.slice(0, PULSES_MAX).reverse().map((e, i) => {
      FleetGraph.story(e);
      return setTimeout(() => FleetGraph.event(e, { visualOnly: true }), i * PULSE_GAP_MS);
    });
    return () => timers.forEach(clearTimeout);
  }, [snap]);

  const ageS = snap && Number.isFinite(age) ? Math.round(age / 1000) : null;
  return (
    <FleetView model={model} stream={stream} ageS={ageS} nowMs={now} freshIds={fresh}>
      {!stream && <SiteFooter />}
    </FleetView>
  );
}
