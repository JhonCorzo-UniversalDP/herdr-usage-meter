// usage-meter: your Claude plan usage as one number in the bottom bar.
//   chip  (layout block, props {mode: "chip"}): the number + 3 mini bars (session, weekly, Fable).
//         The number is the session %, unless weekly or a model limit (Fable) is at 80%+ and
//         higher; a model limit at 100% no longer counts (rule.js). Reads every 5 minutes.
//   popup (overlay, props {mode: "popup"}): every limit as a colored bar with when it restarts.
// Data: the endpoint Claude Code's /usage reads, with the local Claude Code login. The token is
// sent only to Anthropic, never logged or stored, and never refreshed here.

import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme, settings, shared, setShared, openOverlay, closeOverlay, props, nextCommand, checking, readTextFile, home } from "herdr";
import { parseUsage, pickShown, level, countdown, clock, ago } from "./rule.js";

const KEY = "usage-meter";
const BUSY = "usage-meter.busy";
const EVERY = 5 * 60000;
const MIN_GAP = 30000; // a click can't read more often than this
const BACKOFF = 10 * 60000; // after a 429: Claude Code reads this endpoint too
const URL = "https://api.anthropic.com/api/oauth/usage";

function tones() {
  const dark = settings()?.dark;
  return dark
    ? { ok: "#4ade80", warn: "#fbbf24", crit: "#f87171" }
    : { ok: "#17733f", warn: "#b45309", crit: "#c81e1e" };
}

function plan(oauth) {
  const tier = String(oauth?.rateLimitTier ?? "");
  const m = tier.match(/max_(\d+)x/);
  if (m) return `Max ${m[1]}x`;
  const s = String(oauth?.subscriptionType ?? "");
  return s ? s[0].toUpperCase() + s.slice(1) : null;
}

function state() {
  return shared(KEY) ?? null;
}

// Reads once and shares the result with every copy. Keeps the last good numbers on failure.
async function load(force) {
  if (checking()) return;
  const prev = state() ?? {};
  const now = Date.now();
  const busy = shared(BUSY);
  if (busy && now - busy < 30000) return;
  if (prev.retryAt && now < prev.retryAt) return;
  if (force && prev.at && now - prev.at < MIN_GAP) return;
  setShared(BUSY, now);
  let next;
  try {
    const creds = JSON.parse(await readTextFile(`${home()}/.claude/.credentials.json`));
    const oauth = creds?.claudeAiOauth;
    if (!oauth?.accessToken) throw new Error("No Claude Code login found on this computer.");
    const r = await fetch(URL, { headers: { Authorization: `Bearer ${oauth.accessToken}`, "anthropic-beta": "oauth-2025-04-20" } });
    if (r.status === 429) {
      next = { ...prev, stale: true, error: "Too many usage reads right now. Trying again in 10 minutes.", retryAt: now + BACKOFF };
    } else if (r.status === 401) {
      next = { ...prev, stale: true, error: "Claude Code login expired. Use Claude Code once and it renews.", retryAt: null };
    } else if (!r.ok) {
      next = { ...prev, stale: true, error: `Usage read failed (HTTP ${r.status}).`, retryAt: null };
    } else {
      const limits = parseUsage(await r.json());
      next = { at: now, limits, plan: plan(oauth), stale: false, error: limits.length ? null : "No limits in the answer.", retryAt: null };
    }
  } catch (e) {
    next = { ...prev, stale: true, error: String(e?.message ?? e), retryAt: null };
  }
  setShared(KEY, next);
  setShared(BUSY, null);
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
}

// The 3 mini bars: session, weekly, first model limit. The one setting the number is colored.
function ticks(limits, shown, color, t) {
  const pick = (kind) => limits.find((l) => l.kind === kind);
  const bars = [pick("session"), pick("weekly"), pick("model")];
  return h_flex().h(14).gap(2).items_end().children(bars.map((l, i) => {
    const pct = l?.pct ?? 0;
    // A faint full-height track, so a low number still reads as a gauge.
    return v_flex().w(4).h(14).rounded(1).bg(t.selected).opacity(l ? 1 : 0.4).justify_end()
      .child(div().w(4).rounded(1)
        .h(Math.max(2, Math.round(14 * Math.min(100, pct) / 100)))
        .bg(l && shown && l.key === shown.key ? color : t.input));
  }));
}

export default class UsageMeter extends View {
  init(_props, cx) {
    let p = null;
    try { p = props(); } catch {}
    this.chip = p?.mode === "chip";
    if (!this.chip) {
      // A popup opened from the palette with no chip shown still gets numbers.
      if (!state() && !checking()) cx.spawn(async (cx) => { await load(false); cx.notify(); });
      return;
    }
    // The last reading first, so the chip isn't empty while a new one comes in.
    if (!state()) {
      try {
        const cached = JSON.parse(localStorage.getItem(KEY) ?? "null");
        if (cached) setShared(KEY, { ...cached, stale: true, retryAt: cached.retryAt });
      } catch {}
    }
    if (checking()) return;
    cx.spawn(async () => { await load(false); });
    cx.timer.every(EVERY, (cx) => cx.spawn(async () => { await load(false); }));
    // "usage-meter.refresh" from the palette or the popup.
    cx.spawn(async () => {
      for (;;) {
        if (String(await nextCommand()).endsWith("refresh")) await load(true);
      }
    });
  }

  renderChip(t) {
    const s = state();
    const limits = s?.limits ?? [];
    const shown = pickShown(limits);
    const c = tones();
    const color = shown ? (s.stale ? t.dim : c[level(shown.pct)]) : t.dim;
    const now = Date.now();
    const tip = [
      ...limits.map((l) => `${l.name}: ${l.pct}%${l.resets ? ` · restarts ${clock(l.resets, now)}` : ""}`),
      s?.error ? `⚠ ${s.error}` : null,
      s?.at ? `Updated ${ago(s.at, now)}${s.stale ? " (old numbers)" : ""}` : null,
      "Click for details",
    ].filter(Boolean).join("\n");
    return h_flex().size_full().px(4).items_center().justify_end().bg(t.chrome).border_t(1).border_color(t.border)
      .child(h_flex().id("um-chip").h(20).px(6).gap(6).rounded(5).items_center().cursor_pointer()
        .hover((el) => el.bg(t.hover))
        .tooltip(tip)
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .on_click(() => openOverlay({ mod: KEY, kind: "popup", width: 320, height: 120 + 66 * Math.max(1, limits.length) + (s?.error ? 44 : 0), props: { mode: "popup" } }))
        .child(div().text_size(12).font_semibold().text_color(color).child(shown ? `${shown.pct}%` : s?.error ? "!" : "…"))
        .child(ticks(limits, shown, color, t)));
  }

  renderPopup(t) {
    const s = state();
    const limits = s?.limits ?? [];
    const c = tones();
    const now = Date.now();
    const busy = Boolean(shared(BUSY));
    const row = (l) => {
      const color = s.stale ? t.dim : c[level(l.pct)];
      return v_flex().gap(5).flex_none()
        .child(h_flex().justify_between().text_size(12)
          .child(div().text_color(t.foreground).child(l.name))
          .child(div().font_semibold().text_color(color).child(`${l.pct}%`)))
        .child(div().w_full().h(6).rounded(3).bg(t.raised)
          .child(div().h_full().rounded(3).bg(color).w(Math.max(3, Math.round(288 * Math.min(100, l.pct) / 100)))))
        .child(div().text_size(11).text_color(t.dim)
          .child(l.resets ? `Restarts in ${countdown(l.resets, now)} · ${clock(l.resets, now)}` : "No restart time"));
    };
    return v_flex().size_full().p(16).gap(14).bg(t.popover)
      .child(h_flex().justify_between().items_center()
        .child(div().text_size(13).font_semibold().text_color(t.foreground).child("Claude usage"))
        .child(div().text_size(11).text_color(t.dim).child(s?.plan ?? "")))
      .when(Boolean(s?.error), (el) => el.child(div().text_size(11).text_color(t.muted).bg(t.raised).rounded(6).px(10).py(6).child(s.error)))
      .when(!limits.length, (el) => el.child(div().text_size(12).text_color(t.dim).child(busy ? "Reading usage…" : "No usage yet.")))
      .children(limits.map(row))
      .child(div().flex_1())
      .child(h_flex().pt(10).border_t(1).border_color(t.border).justify_between().items_center().text_size(11).text_color(t.dim)
        .child(div().child(busy ? "Reading…" : s?.at ? `Updated ${ago(s.at, now)}${s.stale ? " (old numbers)" : ""}` : ""))
        .child(h_flex().id("um-refresh").h(26).px(10).rounded(6).border_1().border_color(t.border).bg(t.surface).items_center()
          .text_color(t.foreground).cursor_pointer().hover((el) => el.bg(t.hover))
          .on_click((_e, cx) => cx.spawn(async (cx) => { await load(true); cx.notify(); }))
          .child("↻ Refresh")));
  }

  render() {
    const t = theme();
    return this.chip ? this.renderChip(t) : this.renderPopup(t);
  }
}
