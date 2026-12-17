export const expressions = [
  { id: "happy", name: "微笑", en: "Happy", emoji: "☺", color: "#c6ee92" },
  { id: "angry", name: "生氣", en: "Angry", emoji: "😠", color: "#fa9f8c" },
  { id: "sad", name: "難過", en: "Sad", emoji: "😢", color: "#8dbbff" },
  {
    id: "surprised",
    name: "驚訝",
    en: "Surprised",
    emoji: "😮",
    color: "#dec18a",
  },
  { id: "neutral", name: "平靜", en: "Neutral", emoji: "😐", color: "#c1adfa" },
  { id: "fearful", name: "害怕", en: "Fearful", emoji: "😨", color: "#bca9c8" },
  {
    id: "disgusted",
    name: "厭惡",
    en: "Disgusted",
    emoji: "😒",
    color: "#70c7b2",
  },
];
export function normalizeScores(input) {
  const out = {};
  let sum = 0;
  for (const e of expressions) {
    const n = Number(input?.[e.id]);
    out[e.id] = Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
    sum += out[e.id];
  }
  if (sum > 0) for (const key in out) out[key] /= sum;
  return out;
}
export function classify(scores, threshold = 0.5) {
  const sorted = expressions
    .map((e) => ({ ...e, score: scores[e.id] || 0 }))
    .sort((a, b) => b.score - a.score);
  return { ...sorted[0], certain: sorted[0].score >= threshold };
}
export function distribution(samples) {
  const counts = Object.fromEntries([
    ...expressions.map((e) => [e.id, 0]),
    ["uncertain", 0],
  ]);
  for (const s of samples) counts[s.label in counts ? s.label : "uncertain"]++;
  return counts;
}
export function csv(samples, mode) {
  const header = [
    "mode",
    "elapsed_seconds",
    "timestamp",
    "label",
    "threshold",
    ...expressions.map((e) => e.id),
  ];
  const rows = samples.map((s) => [
    mode,
    s.elapsed.toFixed(2),
    s.timestamp,
    s.label,
    s.threshold,
    ...expressions.map((e) => s.scores[e.id].toFixed(5)),
  ]);
  return "\uFEFF" + [header, ...rows].map((r) => r.join(",")).join("\r\n");
}
export function challengeStep(state, top, now, threshold) {
  if (!state || state.complete) return state;
  const matches = top.certain && top.id === state.id && top.score >= threshold;
  const since = matches ? (state.since ?? now) : null;
  const held = since === null ? 0 : Math.max(0, now - since);
  return { ...state, since, held, complete: held >= 2000 };
}
