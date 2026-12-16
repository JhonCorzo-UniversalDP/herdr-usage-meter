import test from "node:test";
import assert from "node:assert/strict";
import { parseUsage, pickShown, level, countdown, clock } from "../usage-meter/rule.js";

const L = (s, w, f) => [
  { key: "session", kind: "session", pct: s },
  { key: "weekly", kind: "weekly", pct: w },
  { key: "model:fable", kind: "model", pct: f },
];
const shown = (s, w, f) => pickShown(L(s, w, f)).pct;

test("session is shown while weekly and Fable are under 80", () => {
  assert.equal(shown(21, 50, 35), 21);
  assert.equal(shown(5, 79, 79), 5);
});
test("weekly or Fable at 80+ takes over when higher; highest wins", () => {
  assert.equal(shown(21, 84, 35), 84);
  assert.equal(shown(40, 60, 93), 93);
  assert.equal(shown(10, 85, 90), 90);
  assert.equal(shown(10, 80, 20), 80);
});
test("session wins when it is higher than a hot limit", () => {
  assert.equal(shown(92, 85, 35), 92);
});
test("Fable at 100 no longer counts", () => {
  assert.equal(shown(30, 55, 100), 30);
  assert.equal(shown(30, 85, 100), 85);
});
test("weekly at 100 still counts", () => {
  assert.equal(shown(30, 100, 20), 100);
});
test("level thresholds", () => {
  assert.equal(level(74), "ok");
  assert.equal(level(75), "warn");
  assert.equal(level(89), "warn");
  assert.equal(level(90), "crit");
});
test("parseUsage reads limits[] including Fable", () => {
  const out = parseUsage({ limits: [
    { kind: "session", percent: 17, percent_precise: 16.5, resets_at: "2026-12-16T18:19:59Z" },
    { kind: "weekly_all", percent: 31, resets_at: "2026-12-21T07:59:59Z" },
    { kind: "weekly_scoped", percent: 14, percent_precise: 13.1, scope: { model: { display_name: "Fable" } }, scope_key: "fable", resets_at: "2026-12-21T07:59:59Z" },
  ] });
  assert.deepEqual(out.map((l) => [l.key, l.pct, l.name]), [
    ["session", 17, "Current session"], ["weekly", 31, "Weekly · all models"], ["model:fable", 13, "Weekly · Fable"],
  ]);
  assert.equal(out[0].resets, Date.parse("2026-12-16T18:19:59Z"));
});
test("parseUsage falls back to five_hour / seven_day", () => {
  const out = parseUsage({ five_hour: { utilization: 9, resets_at: null }, seven_day: { utilization: 2 } });
  assert.deepEqual(out.map((l) => [l.kind, l.pct]), [["session", 9], ["weekly", 2]]);
});
test("countdown and clock wording", () => {
  const now = new Date(2026, 11, 16, 9, 45).getTime();
  assert.equal(countdown(now + (3 * 60 + 35) * 60000, now), "3 h 35 m");
  assert.equal(countdown(now + (4 * 24 + 17) * 3600000, now), "4 d 17 h");
  assert.equal(countdown(now + 12 * 60000, now), "12 m");
  assert.equal(clock(new Date(2026, 11, 16, 13, 20).getTime(), now), "today 1:20 PM");
  assert.equal(clock(new Date(2026, 11, 17, 9, 5).getTime(), now), "tomorrow 9:05 AM");
  assert.equal(clock(new Date(2026, 11, 21, 2, 59).getTime(), now), "Mon 2:59 AM");
});
