import { costMicroUsd, remainingActions, TYPICAL_COST_MICRO } from "../lib/ai-cost.ts";
import assert from "node:assert";

let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log("PASS", name); } catch (e) { fail++; console.log("FAIL", name, "->", e.message); } };

t("short prompt (<= 100K): $0.10 in / $0.50 out per million", () => {
  assert.equal(costMicroUsd(100_000, 0), 10_000);
  assert.equal(costMicroUsd(0, 100_000), 50_000);
  assert.equal(costMicroUsd(10_000, 4_000), 3_000);
});
t("over 100K input tokens: long-context rates", () => {
  assert.equal(costMicroUsd(200_000, 10_000), 100_000 + 25_000);
});
t("price follows the model that answered", () => {
  assert.equal(costMicroUsd(10_000, 1_000, "claude-sonnet-5-5"), 30_000);
  assert.equal(costMicroUsd(10_000, 1_000, "claude-haiku-5-5"), 1_500);
});
t("unknown model is charged at the highest rate, never under-counted", () => {
  assert.equal(costMicroUsd(10_000, 1_000, "claude-new-model"), 150_000);
});
t("long-context surcharge only for Haiku rates", () => {
  assert.equal(costMicroUsd(200_000, 0, "claude-sonnet-5-5"), 400_000);
});
t("remaining uses the typical cost until 3 calls", () => {
  assert.equal(remainingActions(250_000, 0, 0, "import"), Math.floor(250_000 / TYPICAL_COST_MICRO.import));
  assert.equal(remainingActions(250_000, 2, 100_000, "import"), Math.floor(250_000 / TYPICAL_COST_MICRO.import));
});
t("remaining uses the user's own average after 3 calls", () => {
  assert.equal(remainingActions(250_000, 4, 20_000, "generate"), 50);
});
t("remaining never negative", () => {
  assert.equal(remainingActions(0, 0, 0, "eval"), 0);
});

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
