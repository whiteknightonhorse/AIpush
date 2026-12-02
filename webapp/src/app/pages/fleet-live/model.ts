// Pure data layer of /fleet-live: validates the /api/fleet-live/state payload and maps it to what the swarm draws.
// Fail closed: anything that is not a well-formed "on" or "off" payload is drawn as stale, never as live.

export type DrawState = "working" | "review" | "idle" | "paused";
export type Mode = "ok" | "stale" | "off";
export const RINGS = ["queue", "active", "held", "done"] as const;
export type Ring = (typeof RINGS)[number];

export interface Project {
  id: string;
  name: string;
  line: string;
  url: string | null;
  state: DrawState;
  counts: Record<Ring, number>;
  last_event_at: string | null;
  activity_24h: number[];
}
export interface FleetEvent { id: string; at: string; project: string; type: string }
export interface Watchers { total: number; ok: number; late: number }
export interface Model {
  mode: Mode;
  schema: string;
  asOf: string | null;
  fleet_paused: boolean;
  projects: Project[];
  events: FleetEvent[];
  watchers: Watchers | null;
}

const LIVE_COUNTS = ["backlog", "ready", "active", "blocked", "done_7d"] as const;
const STATES = ["working", "reviewing", "idle", "paused", "off"];
const TYPES = ["card_started", "card_review", "card_accepted", "card_rejected", "card_held", "release"];
const ID = /^[a-z0-9-]{2,24}$/;
const isCount = (n: unknown) => Number.isInteger(n) && (n as number) >= 0;

function validProject(p: any): boolean {
  return !!p && typeof p.id === "string" && ID.test(p.id) && typeof p.name === "string" && typeof p.line === "string" &&
    STATES.includes(p.state) && (p.url === null || (typeof p.url === "string" && p.url.startsWith("https://"))) &&
    !!p.counts && LIVE_COUNTS.every((c) => isCount(p.counts[c])) &&
    (p.last_event_at === null || !Number.isNaN(Date.parse(p.last_event_at))) &&
    Array.isArray(p.activity_24h) && p.activity_24h.length === 24 && p.activity_24h.every(isCount);
}
const validEvent = (e: any) =>
  !!e && typeof e.id === "string" && typeof e.project === "string" && TYPES.includes(e.type) && !Number.isNaN(Date.parse(e.at));

export const hm = (ms: number) => new Date(ms).toISOString().slice(11, 16);
export const hms = (ms: number) => new Date(ms).toISOString().slice(11, 19);
export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k]));

// Live counts -> rings. Nothing is invented: queue = backlog + ready, active = active, held = blocked, done = done_7d.
export const adaptCounts = (c: Record<(typeof LIVE_COUNTS)[number], number>): Record<Ring, number> =>
  ({ queue: c.backlog + c.ready, active: c.active, held: c.blocked, done: c.done_7d });

// Live event type -> swarm event type: the card_ prefix goes, rejected is drawn as returned.
export const adaptType = (t: string) => { const s = t.replace(/^card_/, ""); return s === "rejected" ? "returned" : s; };

const NODE_STATE: Record<string, DrawState> = { working: "working", reviewing: "review", idle: "idle", paused: "paused", off: "idle" };

const DELAYED: Model = { mode: "stale", schema: "", asOf: null, fleet_paused: false, projects: [], events: [], watchers: null };

// ageMs: age of the payload at draw time (server age_s plus time since it arrived, else now minus generated_at).
// A stale payload draws every node idle: the drawn state is never live for old data.
export function buildModel(d: any, ageMs: number): Model {
  if (!d || d.schema !== "fleet-public/1") return DELAYED;
  if (d.publish === "off") return { ...DELAYED, mode: "off" };
  if (d.publish !== "on" || !Array.isArray(d.projects) || !Array.isArray(d.events) || !Number.isInteger(d.stale_after_s) ||
      Number.isNaN(Date.parse(d.generated_at)) || !d.projects.every(validProject) || !d.events.every(validEvent)) return DELAYED;
  const stale = d.stale === true || ageMs > d.stale_after_s * 1000;
  const ids = new Set<string>(d.projects.map((p: any) => p.id));
  const w = d.watchers;
  return {
    mode: stale ? "stale" : "ok",
    schema: d.schema,
    asOf: hm(Date.parse(d.generated_at)),
    fleet_paused: d.fleet_paused === true,
    projects: d.projects.map((p: any): Project => ({
      id: p.id, name: p.name, line: p.line, url: p.url, last_event_at: p.last_event_at, activity_24h: p.activity_24h,
      state: stale ? "idle" : NODE_STATE[p.state], counts: adaptCounts(p.counts),
    })),
    events: d.events
      .filter((e: any) => ids.has(e.project))
      .sort((a: any, b: any) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
      .map((e: any): FleetEvent => ({ id: e.id, at: e.at, project: e.project, type: adaptType(e.type) })),
    watchers: w && isCount(w.total) && isCount(w.ok) && isCount(w.late) ? { total: w.total, ok: w.ok, late: w.late } : null,
  };
}

// Events not seen on the previous poll. The first payload (seen is null) only fills the set, so a page load launches no pulse.
export function freshEvents(seen: Set<string> | null, events: FleetEvent[]): { fresh: FleetEvent[]; seen: Set<string> } {
  return { fresh: seen ? events.filter((e) => !seen.has(e.id)) : [], seen: new Set(events.map((e) => e.id)) };
}
