// Pure logic for usage-meter: turning the usage endpoint's answer into limits, picking the
// number the chip shows, and wording times. No herdr imports, so tests run it under plain node.

export const TAKEOVER = 80; // weekly / model limits replace the session number from here

// The answer of GET api.anthropic.com/api/oauth/usage → [{ key, name, short, kind, pct, resets }].
// kind: "session" | "weekly" | "model". `limits[]` is preferred; the older five_hour / seven_day
// fields are the fallback.
export function parseUsage(data) {
  const out = [];
  const ms = (iso) => (iso ? Date.parse(iso) : null);
  if (Array.isArray(data?.limits) && data.limits.length) {
    for (const l of data.limits) {
      const pct = Math.round(l.percent_precise ?? l.percent ?? NaN);
      if (!Number.isFinite(pct)) continue;
      if (l.kind === "session") out.push({ key: "session", name: "Current session", short: "Session", kind: "session", pct, resets: ms(l.resets_at) });
      else if (l.kind === "weekly_all") out.push({ key: "weekly", name: "Weekly · all models", short: "Weekly", kind: "weekly", pct, resets: ms(l.resets_at) });
      else if (l.kind === "weekly_scoped") {
        const model = l.scope?.model?.display_name || l.scope?.surface?.display_name || l.scope_key || "model";
        out.push({ key: `model:${l.scope_key || model}`.toLowerCase(), name: `Weekly · ${model}`, short: model, kind: "model", pct, resets: ms(l.resets_at) });
      }
    }
  }
  if (!out.length) {
    const add = (w, key, name, short, kind) => {
      if (w && w.utilization != null) out.push({ key, name, short, kind, pct: Math.round(w.utilization), resets: ms(w.resets_at) });
    };
    add(data?.five_hour, "session", "Current session", "Session", "session");
    add(data?.seven_day, "weekly", "Weekly · all models", "Weekly", "weekly");
    add(data?.seven_day_opus, "model:opus", "Weekly · Opus", "Opus", "model");
    add(data?.seven_day_sonnet, "model:sonnet", "Weekly · Sonnet", "Sonnet", "model");
  }
  const order = { session: 0, weekly: 1, model: 2 };
  return out.sort((a, b) => order[a.kind] - order[b.kind]);
}

// The chip's number: the session, unless a weekly or model limit is at 80%+ and higher (the
// highest wins). A model limit at 100% no longer counts: it only pauses that model, the others
// still work. Returns the winning limit, or null when there is nothing to show.
export function pickShown(limits) {
  const session = limits.find((l) => l.kind === "session") ?? null;
  let best = session;
  for (const l of limits) {
    if (l.kind === "session") continue;
    if (l.pct < TAKEOVER) continue;
    if (l.kind === "model" && l.pct >= 100) continue;
    if (!best || l.pct > best.pct) best = l;
  }
  return best;
}

export function level(pct) {
  return pct >= 90 ? "crit" : pct >= 75 ? "warn" : "ok";
}

// "3 h 35 m", "4 d 17 h", "12 m", "now".
export function countdown(at, now) {
  if (!at) return "";
  const m = Math.max(0, Math.round((at - now) / 60000));
  if (m < 1) return "now";
  if (m < 60) return `${m} m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h ${m % 60} m`;
  return `${Math.floor(h / 24)} d ${h % 24} h`;
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// "today 1:20 PM", "tomorrow 9:05 AM", "Mon 2:59 AM", or "Dec 28 2:59 AM" a week or more out.
export function clock(at, now) {
  if (!at) return "";
  const d = new Date(at);
  const h = d.getHours();
  const time = `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
  const day0 = new Date(now); day0.setHours(0, 0, 0, 0);
  const day1 = new Date(at); day1.setHours(0, 0, 0, 0);
  const days = Math.round((day1 - day0) / 86400000);
  if (days <= 0) return `today ${time}`;
  if (days === 1) return `tomorrow ${time}`;
  if (days < 7) return `${DAYS[d.getDay()]} ${time}`;
  return `${d.toLocaleString("en-US", { month: "short" })} ${d.getDate()} ${time}`;
}

// "just now", "4 min ago", "2 h ago".
export function ago(at, now) {
  const m = Math.floor((now - at) / 60000);
  return m < 1 ? "just now" : m < 60 ? `${m} min ago` : `${Math.floor(m / 60)} h ago`;
}
