import { accuracyTrend, memorySnapshot, recallProbability, stageOf, streakDays, DOSE_SIZE } from "../lib/memory.ts";
import assert from "node:assert";

let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log("PASS", name); } catch (e) { fail++; console.log("FAIL", name, "->", e.message); } };
const now = new Date("2026-12-14T12:00:00Z");
const daysAgo = (n) => new Date(now.getTime() - n * 86400000).toISOString();

t("new card has zero recall", () => {
  assert.equal(recallProbability({ leitner_box: 0, next_review_at: null, last_reviewed_at: null }, now), 0);
});
t("recall is 90% exactly when due", () => {
  const r = recallProbability({ leitner_box: 3, next_review_at: null, last_reviewed_at: daysAgo(4) }, now);
  assert.ok(Math.abs(r - 0.9) < 1e-9, String(r));
});
t("recall decays with time", () => {
  const c = (d) => recallProbability({ leitner_box: 2, next_review_at: null, last_reviewed_at: daysAgo(d) }, now);
  assert.ok(c(0) > c(2) && c(2) > c(10));
});
t("last review inferred from schedule when missing", () => {
  const r = recallProbability({ leitner_box: 1, next_review_at: now.toISOString(), last_reviewed_at: null }, now);
  assert.ok(Math.abs(r - 0.9) < 1e-9);
});
t("snapshot: score, stages, fading this week", () => {
  const s = memorySnapshot([
    { leitner_box: 0, next_review_at: null, last_reviewed_at: null },
    { leitner_box: 1, next_review_at: null, last_reviewed_at: daysAgo(1) }, // fades within a week
    { leitner_box: 7, next_review_at: null, last_reviewed_at: daysAgo(1) }, // engraved, stays
  ], now);
  assert.equal(s.score, 2);
  assert.equal(s.fadingThisWeek, 1);
  assert.deepEqual(s.stages, { new: 1, fragile: 1, growing: 0, solid: 0, engraved: 1 });
});
t("stages", () => {
  assert.deepEqual([0, 1, 2, 4, 5, 6, 7].map(stageOf), ["new", "fragile", "growing", "growing", "solid", "solid", "engraved"]);
});
t("streak counts back from today or yesterday", () => {
  // Weekly joker: one missed day (3) is forgiven, it doesn't count.
  assert.equal(streakDays([daysAgo(0), daysAgo(1), daysAgo(2), daysAgo(4)], now), 4);
  // Two misses within a week: the second breaks the streak.
  assert.equal(streakDays([daysAgo(0), daysAgo(2), daysAgo(4)], now), 2);
  // Two misses a week apart: both forgiven.
  assert.equal(streakDays([0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 15].map(daysAgo), now), 14);
  // Missed yesterday, not done yet today: the streak is still alive.
  assert.equal(streakDays([daysAgo(2), daysAgo(3)], now), 2);
  // Two days in a row missed: broken.
  assert.equal(streakDays([daysAgo(0), daysAgo(3)], now), 1);
  assert.equal(streakDays([daysAgo(1), daysAgo(2)], now), 2);
  assert.equal(streakDays([daysAgo(3)], now), 0);
});
t("dose is short and finite", () => { assert.ok(DOSE_SIZE >= 5 && DOSE_SIZE <= 20); });

t("accuracy trend: last 30 days vs the 30 before, null when too few", () => {
  const rows = [
    ...Array.from({ length: 20 }, (_, i) => ({ reviewed_at: daysAgo(1 + (i % 25)), ok: i < 16 })),
    ...Array.from({ length: 20 }, (_, i) => ({ reviewed_at: daysAgo(31 + (i % 25)), ok: i < 12 })),
  ];
  assert.deepEqual(accuracyTrend(rows, now), { current: 80, previous: 60, delta: 20 });
  assert.equal(accuracyTrend(rows.slice(0, 30), now), null);
});

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
