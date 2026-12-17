import test from "node:test";
import assert from "node:assert/strict";
import {
  expressions,
  normalizeScores,
  classify,
  distribution,
  csv,
  challengeStep,
} from "../public/metrics.js";
test("分數清理、正規化與顯示門檻，不把空輸入判成明確表情", () => {
  const scores = normalizeScores({
    happy: 8,
    sad: 0.2,
    angry: NaN,
    neutral: -1,
  });
  assert.ok(
    Math.abs(Object.values(scores).reduce((a, b) => a + b, 0) - 1) < 1e-8,
  );
  assert.equal(classify(scores, 0.5).id, "happy");
  assert.equal(classify(scores, 0.95).certain, false);
  assert.equal(classify(normalizeScores({}), 0.5).certain, false);
});
test("未確定樣本獨立計數，CSV 標明模式、門檻與所有分數", () => {
  const sample = {
    elapsed: 1.25,
    timestamp: "2026-12-17T00:00:00Z",
    label: "uncertain",
    threshold: 0.8,
    scores: normalizeScores({ happy: 0.6, neutral: 0.4 }),
  };
  const counts = distribution([sample]);
  assert.equal(counts.uncertain, 1);
  assert.equal(counts.happy, 0);
  const output = csv([sample], "simulated");
  assert.ok(output.startsWith("\uFEFFmode,"));
  assert.match(output, /simulated,1.25,/);
  assert.match(output, /uncertain,0.8/);
  assert.equal(output.split("\r\n")[0].split(",").length, 12);
});
test("表情挑戰必須連續符合兩秒，掉分或不匹配重設進度", () => {
  let state = { id: "happy", since: null, held: 0, complete: false };
  const top = { id: "happy", score: 0.9, certain: true };
  state = challengeStep(state, top, 1000, 0.5);
  assert.equal(state.held, 0);
  state = challengeStep(state, top, 2500, 0.5);
  assert.equal(state.complete, false);
  state = challengeStep(state, { ...top, id: "sad" }, 2800, 0.5);
  assert.equal(state.since, null);
  state = challengeStep(state, top, 3000, 0.5);
  state = challengeStep(state, top, 5000, 0.5);
  assert.equal(state.complete, true);
  assert.equal(expressions.length, 7);
});
