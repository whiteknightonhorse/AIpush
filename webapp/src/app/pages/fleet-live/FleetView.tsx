import React from "react";
import { Link } from "react-router-dom";
import "./fleet-live.css";
import strings from "./strings.json";
import { FleetGraph } from "./FleetGraph";
import { fill, hms, type FleetEvent, type Model, type Project } from "./model";
import { useTheme } from "../../../useTheme";

const S = strings;
const DASH = S.none;
const STATES = ["working", "review", "idle", "paused"] as const;
const TYPES = ["started", "review", "accepted", "returned", "held"] as const;
const COUNT_KEYS = ["queue", "active", "held", "done"] as const;
const EMPTY: Model = { mode: "stale", schema: "", asOf: null, fleet_paused: false, projects: [], events: [], watchers: null };

export interface ViewProps {
  model: Model | null; // null = nothing received yet (the prerendered state)
  stream: boolean;
  ageS: number | null;
  nowMs: number;
  freshIds: Set<string>;
  children?: React.ReactNode;
}

const esc = (s: string) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const word = (st: string) => (S.states as Record<string, string>)[st] || st;

export function fmtAge(s: number) {
  return s < 60 ? fill(S.age.s, { n: s }) : s < 3600 ? fill(S.age.min, { n: Math.floor(s / 60) }) : fill(S.age.h, { n: Math.floor(s / 3600) });
}
const ago = (iso: string, nowMs: number) => {
  const m = Math.max(0, Math.round((nowMs - Date.parse(iso)) / 6e4));
  return m < 1 ? S.card.justNow : m < 60 ? fill(S.card.minAgo, { n: m }) : fill(S.card.hAgo, { n: Math.floor(m / 60) });
};
const gap = (a: string, b: string) => {
  const m = Math.round((Date.parse(b) - Date.parse(a)) / 6e4);
  return m <= 0 ? S.card.sameMinute : fill(S.card.minLater, { n: m });
};

// The card of a node (hover, tap or tour). The sentence under "Why it pulsed" is the one of the event type; no card name is in the data.
export function describeCard(p: Project, e: FleetEvent | undefined, from: { p: Project; e: FleetEvent } | null, mode: string, nowMs: number): string {
  const t = e && e.type;
  const sentence = t ? (S.why as Record<string, string>)[t] || S.card.fallback : "";
  return `<div class="sw-co-hd"><i class="sw-mk sw-${p.state}"></i><b>${esc(p.name)}</b><span class="sw-co-st">${word(p.state)}</span></div><p class="sw-co-ln">${esc(p.line || "")}</p>`
    + `<div class="sw-co-why"><span class="sw-lbl">${mode === "story" ? S.card.why : S.card.signal}</span>${e
      ? `<div class="sw-co-ev"><span class="sw-tag sw-t-${esc(t as string)}">${esc(t as string)}</span><span class="sw-mono">${hms(Date.parse(e.at)).slice(0, 5)} · ${ago(e.at, nowMs)}</span></div><p>${sentence}</p>`
      : `<p>${S.card.noEvents}</p>`}</div>`
    + `<dl class="sw-co-c">${COUNT_KEYS.map((k) => `<div><dt>${S.card.counts[k]}</dt><dd class="sw-mono">${p.counts[k] | 0}</dd></div>`).join("")}</dl>`
    + (from && e ? `<p class="sw-co-from"><span class="sw-vn"></span><span>${esc(S.card.from).replace("{name}", `<b>${esc(from.p.name)}</b>`).replace("{gap}", gap(from.e.at, e.at))}</span></p>` : "")
    + `<p class="sw-co-ft sw-mono">${fill(S.card.foot, { hour: p.activity_24h[23] || 0, day: sum(p.activity_24h) })}</p>`;
}

const ICON = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

// The design's sun/moon button is the site theme switch: same hook, same storage key.
function ThemeButton() {
  const { toggle } = useTheme();
  return (
    <button className="sw-toggle" type="button" aria-label={S.themeLabel} data-testid="theme-toggle" onClick={toggle}>
      <svg className="sw-i-moon" {...ICON}><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>
      <svg className="sw-i-sun" {...ICON}><circle cx="12" cy="12" r="4.2" /><path d="M12 2v2.5M12 19.5V22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M2 12h2.5M19.5 12H22M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" /></svg>
    </button>
  );
}

const Mark = ({ state }: { state: string }) => <i className={`sw-mk sw-${state}`} title={word(state)} />;

function Spark({ p, max }: { p: Project; max: number }) {
  return (
    <svg className={`sw-sp sw-${p.state}`} viewBox="0 0 240 28" preserveAspectRatio="none" role="img" aria-label={fill(S.activityLabel, { name: p.name, n: sum(p.activity_24h) })}>
      {p.activity_24h.map((v, i) => {
        const h = v ? Math.max(3, (v / max) * 28) : 1;
        return <rect key={i} className={v ? undefined : "sw-z"} x={i * 10} y={28 - h} width={8} height={h} rx={1} />;
      })}
    </svg>
  );
}

function pillOf(m: Model | null, ageS: number | null) {
  if (!m) return { cls: "", text: DASH };
  if (m.mode === "off") return { cls: " sw-stale", text: S.pill.off };
  const w = m.projects.filter((p) => p.state === "working").length;
  if (m.fleet_paused) return { cls: " sw-paused", text: S.pill.paused };
  if (m.mode === "stale") return { cls: " sw-stale", text: fill(S.pill.stale, { age: ageS === null ? DASH : fmtAge(ageS) }) };
  return { cls: "", text: fill(S.pill.live, { w, n: m.projects.length }) };
}

export function FleetView({ model, stream, ageS, nowMs, freshIds, children }: ViewProps) {
  const m = model ?? EMPTY;
  const data = React.useRef<Model>(m);
  data.current = m;
  const nowRef = React.useRef(nowMs);
  nowRef.current = nowMs;
  const cv = React.useRef<HTMLCanvasElement>(null);
  const graph = React.useRef<HTMLDivElement>(null);
  const dock = React.useRef<HTMLDivElement>(null);
  const [tour, setTour] = React.useState(true);
  const [reduced, setReduced] = React.useState(false);

  React.useEffect(() => {
    setReduced(matchMedia("(prefers-reduced-motion: reduce)").matches);
    FleetGraph.init(cv.current as HTMLCanvasElement, () => data.current, {
      big: stream,
      overlay: graph.current,
      dock: dock.current,
      describe: (p: Project, e: FleetEvent | undefined, from: { p: Project; e: FleetEvent } | null, mode: string) => describeCard(p, e, from, mode, nowRef.current),
      tour: true,
      refill: () => data.current.events.slice(0, 8).reverse(),
    });
    return () => FleetGraph.destroy();
  }, [stream]);
  React.useEffect(() => { FleetGraph.refresh(); }, [model]);

  const pill = pillOf(model, ageS);
  const count: Record<string, number> = {};
  m.projects.forEach((p) => { count[p.state] = (count[p.state] || 0) + 1; });
  const meta = STATES.filter((k) => count[k]).map((k) => `${count[k]} ${k}`).join(" · ");
  const n = m.projects.length;
  const working = m.projects.filter((p) => p.state === "working").length;
  const day = new Date(nowMs).toISOString().slice(0, 10);
  const accepted = m.events.filter((e) => e.type === "accepted" && e.at.slice(0, 10) === day).length;
  const flight = sum(m.projects.map((p) => p.counts.active));
  const events24 = sum(m.projects.map((p) => sum(p.activity_24h)));
  const W = m.watchers;
  const max = Math.max(1, ...m.projects.flatMap((p) => p.activity_24h));
  const tagCount: Record<string, number> = {};
  m.events.forEach((e) => { tagCount[e.type] = (tagCount[e.type] || 0) + 1; });
  const rows = m.events.slice(0, stream ? 5 : 16);
  const byId = new Map(m.projects.map((p) => [p.id, p]));
  const stats: Array<[string, React.ReactNode, string?]> = [
    [S.stats.projects, <>{model ? working : DASH}<small>/{model ? n : DASH}</small></>],
    [S.stats.flight, model ? flight : DASH],
    [S.stats.accepted, model ? accepted : DASH],
    [S.stats.events, model ? events24 : DASH],
    [S.stats.watchers, <>{W ? W.ok : DASH}<small>/{W ? W.total : DASH}</small></>, W && W.late ? fill(S.stats.late, { n: W.late }) : ""],
    [S.stats.age, ageS === null ? DASH : fmtAge(ageS)],
  ];

  return (
    <div className={`sw${stream ? " sw--stream" : ""}`}>
      <header className="sw-top"><div className="sw-shell sw-top-in">
        <Link className="sw-brand" to="/" aria-label={S.homeLabel}><img src="/logo.png" alt="" aria-hidden="true" />AIPUSH</Link>
        <span className="sw-crumb">{S.title}</span>
        <div className="sw-top-r">
          <span className={`sw-pill${pill.cls}`}><i aria-hidden="true" /><span>{pill.text}</span></span>
          {!stream && <ThemeButton />}
        </div>
      </div></header>
      <main className="sw-shell">
        <section className="sw-intro"><h1>{S.title}</h1><p>{S.sub}</p></section>
        <section className="sw-board">
          <div className="sw-card sw-graph" ref={graph}>
            <div className="sw-card-hd"><span className="sw-lbl">{S.swarm}</span><span className="sw-hd-r"><span className="sw-meta sw-mono">{meta}</span>
              <button className="sw-tour" type="button" aria-pressed={tour} hidden={reduced} onClick={() => { setTour(!tour); FleetGraph.tour(!tour); }}><i />{S.tour}</button></span></div>
            <canvas ref={cv} role="img" aria-label={S.canvasLabel} />
            <div className="sw-legend">
              {STATES.map((k) => <span key={k}><i className={`sw-mk sw-${k}`} />{word(k)}</span>)}
              <span className="sw-sep sw-ext" /><span className="sw-ext">{S.legend.rings}</span><span className="sw-sep sw-ext" />
              {([["blue", "started"], ["green", "accepted"], ["red", "returned"]] as const).map(([c, k]) => (
                <span key={k} className="sw-ext"><i className="sw-pl" style={{ "--c": `var(--ctp-${c})` } as React.CSSProperties} />{S.legend[k]}</span>
              ))}
            </div>
            {model && n === 0 && model.mode !== "off" && <p className="sw-co-ft">{S.empty}</p>}
            <ul className="sw-sr">{m.projects.map((p) => <li key={p.id}>{fill(S.flightLine, { name: p.name, state: word(p.state), n: p.counts.active })}</li>)}</ul>
          </div>
          <div className="sw-story" ref={dock} />
          <div className="sw-card sw-topo"><div className="sw-card-hd"><span className="sw-lbl">{S.topology}</span><span className="sw-meta sw-mono">{m.schema}</span></div>
            <dl>{stats.map(([k, v, x]) => <div key={k}><dt>{k}</dt><dd className="sw-mono">{v}{x ? <em>{x}</em> : null}</dd></div>)}</dl></div>
          <div className="sw-card sw-term"><div className="sw-card-hd"><span className="sw-lbl">{S.stream}</span><span className="sw-meta"><i className="sw-rec" aria-hidden="true" />{S.liveTag}</span></div>
            <div className="sw-tags">{TYPES.map((t) => <span key={t} className={`sw-tag sw-t-${t}`}>{t} <b>{tagCount[t] || 0}</b></span>)}</div>
            <ol className="sw-log" aria-live="polite">
              {rows.map((e) => {
                const p = byId.get(e.project);
                return (
                  <li key={e.id} className={freshIds.has(e.id) ? "sw-new" : undefined}>
                    <time className="sw-mono" dateTime={e.at}>{hms(Date.parse(e.at))}</time>
                    <span className="sw-pj"><i className={`sw-mk sw-${p ? p.state : "idle"}`} />{p ? p.name : e.project}</span>
                    <span className={`sw-tag sw-t-${e.type}`}>{e.type}</span>
                  </li>
                );
              })}
            </ol></div>
          <div className="sw-card sw-act"><div className="sw-card-hd"><span className="sw-lbl">{S.activity}</span><span className="sw-meta">{S.activityNote}</span></div>
            <ul>{m.projects.map((p) => (
              <li key={p.id}>
                <span className="sw-nm"><Mark state={p.state} />{p.url ? <a href={p.url}>{p.name}</a> : p.name}</span>
                <Spark p={p} max={max} />
                <b className="sw-mono">{sum(p.activity_24h)}</b>
              </li>
            ))}</ul></div>
        </section>
        <section className="sw-cta"><div><h2>{S.cta.title}</h2><p>{S.cta.line}</p></div><a className="sw-btn" href="mailto:support@aipush.app">{S.cta.button}</a></section>
      </main>
      {children}
    </div>
  );
}
