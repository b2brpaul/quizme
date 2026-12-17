import { splitPassages, maskPassage, compareRecitation, daysUntil, newPerDay, startLevel, nextReviewAt, textMastery, planDose, parseScript, listCharacters, buildTheatrePassages, scriptToText, splitDirections, buildTheatreSequences, keepQueue, planSize, KEEP_SIZE, rehearsalStarts, withCue, tomorrowSize, readyForecast } from "../lib/par-coeur.ts";
import { dayKey, endOfDay, isDueToday, daysBetween } from "../lib/day.ts";
import { crossedMilestone } from "../lib/milestones.ts";
import assert from "node:assert";

let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log("PASS", name); } catch (e) { fail++; console.log("FAIL", name, "->", e.message); } };
const now = new Date("2026-12-14T12:00:00Z");
const wc = (s) => s.split(/\s+/).filter(Boolean).length;

t("split: paragraphs become separate passages", () => {
  const p = splitPassages("Bonjour à tous.\n\nMerci d'être venus.");
  assert.deepEqual(p, ["Bonjour à tous.", "Merci d'être venus."]);
});
t("split: long prose is grouped by sentences under the max", () => {
  const s = "Ceci est une phrase de dix mots pour tester le découpage. ".repeat(12);
  const p = splitPassages(s);
  assert.ok(p.length >= 3, String(p.length));
  for (const x of p) assert.ok(wc(x) <= 45, x);
  assert.equal(p.join(" ").split(/\s+/).length, s.trim().split(/\s+/).length);
});
t("split: verse keeps line breaks", () => {
  const p = splitPassages("Demain, dès l'aube,\nà l'heure où blanchit la campagne,\nJe partirai.");
  assert.equal(p.length, 1);
  assert.ok(p[0].includes("\n"));
});
t("split: a sentence without punctuation is cut", () => {
  const p = splitPassages(Array.from({ length: 100 }, (_, i) => "mot" + i).join(" "));
  assert.ok(p.length >= 3);
  for (const x of p) assert.ok(wc(x) <= 45);
});
t("split: empty text gives nothing", () => assert.deepEqual(splitPassages("  \n "), []));

t("mask level 0 shows everything", () => {
  const toks = maskPassage("Être ou ne pas être", 0);
  assert.equal(toks.map((x) => x.shown).join(""), "Être ou ne pas être");
});
t("mask level 1 hides one word in four", () => {
  const toks = maskPassage("un deux trois quatre cinq six sept huit", 1).filter((x) => x.isWord);
  assert.equal(toks.filter((x) => x.hidden).length, 2);
});
t("mask level 2 keeps first letters", () => {
  const toks = maskPassage("Bonjour Paul", 2).filter((x) => x.isWord);
  assert.deepEqual(toks.map((x) => x.shown), ["B______", "P___"]);
});
t("mask level 3 hides every word", () => {
  const toks = maskPassage("Bonjour Paul", 3).filter((x) => x.isWord);
  assert.ok(toks.every((x) => x.hidden && x.shown === ""));
});

t("recitation ignores case, accents and punctuation", () => {
  const r = compareRecitation("Être, ou ne pas être !", "etre ou ne pas ETRE");
  assert.equal(r.accuracy, 1);
});
t("recitation flags forgotten words", () => {
  const r = compareRecitation("le petit chat dort", "le chat dort");
  assert.equal(r.accuracy, 0.75);
  assert.deepEqual(r.expected.map((x) => x.ok), [true, false, true, true]);
});
t("recitation counts added words", () => {
  const r = compareRecitation("le chat dort", "le gros chat dort bien");
  assert.equal(r.accuracy, 1);
  assert.equal(r.extra, 2);
});

t("daysUntil counts calendar days", () => {
  assert.equal(daysUntil("2026-12-26", now), 12);
  assert.equal(daysUntil(null, now), null);
});
t("newPerDay spreads passages before J with a margin", () => {
  assert.equal(newPerDay(20, 11), 2);
  assert.equal(newPerDay(40, 11), 4);
  assert.equal(newPerDay(10, 1), 10);
  assert.equal(newPerDay(1, 30), 1);
  assert.equal(newPerDay(0, 5), 0);
});
t("startLevel by box", () => {
  assert.equal(startLevel(0), 0);
  assert.equal(startLevel(2), 2);
  assert.equal(startLevel(5), 3);
});
t("nextReviewAt is capped before day J", () => {
  const d = nextReviewAt(6, 5, now); // box 6 = 32 days, capped at 4
  assert.equal(Math.round((d - now) / 86400000), 4);
  const e = nextReviewAt(2, null, now);
  assert.equal(Math.round((e - now) / 86400000), 2);
});
t("textMastery: new text is 0, freshly learned is capped", () => {
  assert.equal(textMastery([{ leitner_box: 0, next_review_at: null, last_reviewed_at: null }], now), 0);
  const m = textMastery([{ leitner_box: 1, next_review_at: null, last_reviewed_at: now.toISOString() }], now);
  assert.equal(m, 50);
  const solid = textMastery([{ leitner_box: 5, next_review_at: null, last_reviewed_at: now.toISOString() }], now);
  assert.equal(solid, 100);
});
t("planDose: due reviews plus today's new passages in order", () => {
  const ps = [
    { position: 0, leitner_box: 1, next_review_at: "2026-12-13T00:00:00Z", last_reviewed_at: null },
    { position: 1, leitner_box: 0, next_review_at: null, last_reviewed_at: null },
    { position: 2, leitner_box: 0, next_review_at: null, last_reviewed_at: null },
    { position: 3, leitner_box: 0, next_review_at: null, last_reviewed_at: null },
    { position: 4, leitner_box: 2, next_review_at: "2026-12-20T00:00:00Z", last_reviewed_at: null },
  ];
  const plan = planDose(ps, "2026-12-30", now);
  assert.deepEqual(plan.review.map((p) => p.position), [0]);
  assert.deepEqual(plan.fresh.map((p) => p.position), [1, 2]);
});

t("planDose: a finished Keep stays finished the same day (B1)", () => {
  const today = "2026-12-14T09:00:00Z";
  const ps = Array.from({ length: 5 }, (_, i) => ({ position: i, leitner_box: 0, next_review_at: null, last_reviewed_at: null, review_count: 0 }));
  // No date: 3 new passages a day. Do them.
  const first = planDose(ps, null, now);
  assert.equal(first.fresh.length, 3);
  for (const p of first.fresh) Object.assign(p, { leitner_box: 1, last_reviewed_at: today, next_review_at: "2026-12-15T09:00:00Z", review_count: 1 });
  const again = planDose(ps, null, now);
  assert.equal(planSize(again), 0, "nothing left today");
  // Tomorrow: the 2 remaining new ones plus the 3 reviews.
  const tomorrow = planDose(ps, null, new Date("2026-12-15T12:00:00Z"));
  assert.equal(tomorrow.review.length, 3);
  assert.equal(tomorrow.fresh.length, 2);
});
t("planDose: due today means any time today, not at the hour (B7)", () => {
  const ps = [{ position: 0, leitner_box: 2, next_review_at: "2026-12-14T20:00:00Z", last_reviewed_at: "2026-12-12T20:00:00Z", review_count: 2 }];
  assert.equal(planDose(ps, null, new Date("2026-12-14T07:00:00Z")).review.length, 1);
});
t("keepQueue caps a Keep, reviews first (B2)", () => {
  const plan = { review: Array.from({ length: 4 }, (_, i) => "r" + i), fresh: Array.from({ length: 20 }, (_, i) => "f" + i) };
  const q = keepQueue(plan);
  assert.equal(q.length, KEEP_SIZE);
  assert.deepEqual(q.slice(0, 4), ["r0", "r1", "r2", "r3"]);
});
t("day: local calendar day in Paris", () => {
  assert.equal(dayKey(new Date("2026-12-14T23:30:00Z"), "Europe/Paris"), "2026-12-15");
  assert.equal(endOfDay(new Date("2026-12-14T12:00:00Z"), "Europe/Paris").toISOString(), "2026-12-14T22:59:59.999Z");
  assert.equal(endOfDay(new Date("2026-07-14T12:00:00Z"), "Europe/Paris").toISOString(), "2026-07-14T21:59:59.999Z");
  assert.ok(isDueToday("2026-12-14T22:00:00Z", new Date("2026-12-14T06:00:00Z"), "Europe/Paris"));
  assert.ok(!isDueToday("2026-12-14T23:30:00Z", new Date("2026-12-14T06:00:00Z"), "Europe/Paris"));
  assert.equal(daysBetween("2026-12-20", new Date("2026-12-14T23:30:00Z"), "Europe/Paris"), 5);
  assert.equal(dayKey(new Date("2026-12-14T23:30:00Z"), "America/New_York"), "2026-12-14");
});

const play = `ROMÉO : Elle parle. Oh ! parle encore, ange resplendissant !
(Il s'approche du balcon)
JULIETTE. Ô Roméo ! Roméo ! pourquoi es-tu Roméo ?
Renie ton père et abdique ton nom.
ROMÉO
Dois-je l'écouter encore, ou lui répondre ?
Juliette : C'est ton nom seul qui est mon ennemi.`;
t("parseScript reads NAME :, NAME. and NAME alone", () => {
  const lines = parseScript(play);
  assert.deepEqual(lines.map((l) => l.speaker), ["ROMÉO", "", "JULIETTE", "ROMÉO", "JULIETTE"]);
  assert.ok(lines[2].text.includes("abdique ton nom"));
});
t("listCharacters ranks by number of lines", () => {
  assert.deepEqual(listCharacters(parseScript(play)).sort(), ["JULIETTE", "ROMÉO"]);
});
t("buildTheatrePassages keeps cues from the previous speaker", () => {
  const ps = buildTheatrePassages(parseScript(play), "ROMÉO");
  assert.equal(ps.length, 2);
  assert.equal(ps[0].cue, null);
  assert.equal(ps[1].cue_speaker, "JULIETTE");
  assert.ok(ps[1].cue.startsWith("Ô Roméo"));
});
t("scriptToText round-trips through parseScript", () => {
  const lines = parseScript(play);
  assert.deepEqual(parseScript(scriptToText(lines)), lines);
});

t("parseScript reads dash and comma forms", () => {
  const l = parseScript("HAMLET. – Être ou ne pas être.\nOPHÉLIE, à part. Mon seigneur…\nLE ROI — Assez !");
  assert.deepEqual(l.map((x) => x.speaker), ["HAMLET", "", "OPHÉLIE", "LE ROI"]);
  assert.equal(l[0].text, "Être ou ne pas être.");
  assert.deepEqual([l[1].text, l[2].text], ["à part", "Mon seigneur…"]);
});

t("parseScript: act and scene headings are not part of a speech", () => {
  const l = parseScript("ROMÉO : Adieu.\nSCÈNE 2\nJULIETTE : Déjà ?");
  assert.deepEqual(l.map((x) => [x.speaker, x.text]), [["ROMÉO", "Adieu."], ["", "SCÈNE 2"], ["JULIETTE", "Déjà ?"]]);
});

t("directions: '(au public)' after the name is not part of the speech", () => {
  const l = parseScript("BAPTISTIN : Ça y est, les figurants sont en place.\nJEAN (au public) : Ah bonjour à tous");
  assert.deepEqual(l.map((x) => [x.speaker, x.text]), [["BAPTISTIN", "Ça y est, les figurants sont en place."], ["", "au public"], ["JEAN", "Ah bonjour à tous"]]);
});
t("directions: a leading 'Au public' is taken out", () => {
  const d = splitDirections("Au public. Ah bonjour à tous");
  assert.deepEqual(d, { speech: "Ah bonjour à tous", directions: ["Au public"] });
  assert.deepEqual(splitDirections("À part, il est fou !"), { speech: "il est fou !", directions: ["À part"] });
});
t("directions: parentheses in the middle are removed, words stay", () => {
  const d = splitDirections("Je pars. (Il sort.) Adieu.");
  assert.equal(d.speech, "Je pars. Adieu.");
  assert.deepEqual(d.directions, ["Il sort."]);
});
t("directions: ordinary speech is untouched", () => {
  assert.deepEqual(splitDirections("Au revoir, mon ami."), { speech: "Au revoir, mon ami.", directions: [] });
  assert.deepEqual(splitDirections("Bas les masques !"), { speech: "Bas les masques !", directions: [] });
});

const scene = [
  { speaker: "", text: "SCÈNE 1" },
  ...Array.from({ length: 12 }, (_, i) => [
    { speaker: "A", text: `Question ${i} ?` },
    { speaker: "B", text: `Réponse numéro ${i}.` },
  ]).flat(),
];
t("sequences: about 5 of my lines per card, each with its cue", () => {
  const s = buildTheatreSequences(scene, "B");
  assert.deepEqual(s.map((x) => x.dialogue.filter((d) => d.mine).length), [5, 5, 2]);
  assert.equal(s[0].cue, "Question 0 ?");
  assert.equal(s[0].cue_speaker, "A");
  assert.equal(s[0].dialogue.length, 10);
  assert.equal(s[0].content, ["Réponse numéro 0.", "Réponse numéro 1.", "Réponse numéro 2.", "Réponse numéro 3.", "Réponse numéro 4."].join("\n"));
  assert.ok(buildTheatrePassages(scene, "B").length === 12);
});
t("sequences: a scene change closes the card", () => {
  const s = buildTheatreSequences([...scene.slice(0, 5), { speaker: "", text: "SCÈNE 2" }, ...scene.slice(5, 9)], "B");
  assert.deepEqual(s.map((x) => x.dialogue.filter((d) => d.mine).length), [2, 2]);
});
t("sequences: a long speech is split into its own cards", () => {
  const long = "Ceci est une phrase de dix mots pour tester le découpage. ".repeat(12).trim();
  const s = buildTheatreSequences([{ speaker: "A", text: "Parle." }, { speaker: "B", text: long }, { speaker: "A", text: "Bien." }, { speaker: "B", text: "Merci." }], "B");
  assert.ok(s.length >= 4, String(s.length));
  assert.equal(s[0].cue, "Parle.");
  assert.equal(s[1].cue_speaker, "B");
  assert.equal(s[1].dialogue[0].mine, false);
  assert.equal(s.at(-1).content, "Merci.");
  assert.equal(s.slice(0, -1).map((x) => x.content).join(" "), long);
});

const rscene = [
  { speaker: "", text: "SCÈNE 1" },
  { speaker: "PAUL", text: "Bonjour." },
  { speaker: "ANNE", text: "Salut toi, comment vas-tu ce matin ?" },
  { speaker: "", text: "Il sourit." },
  { speaker: "ANNE", text: "Tu ne dis rien ?" },
  { speaker: "", text: "SCÈNE 2" },
  { speaker: "ANNE", text: "Au revoir." },
];
t("rehearsal starts: beginning, later scenes, my lines numbered", () => {
  const s = rehearsalStarts(rscene, "ANNE");
  assert.deepEqual(s.map((x) => x.kind), ["start", "line", "line", "scene", "line"]);
  assert.equal(s[3].label, "SCÈNE 2");
  assert.deepEqual(s.filter((x) => x.kind === "line").map((x) => x.n), [1, 2, 3]);
});
t("rehearsal withCue: backs up to the partner's line, never across a scene", () => {
  assert.equal(withCue(rscene, 2, "ANNE"), 1);
  assert.equal(withCue(rscene, 4, "ANNE"), 4); // previous spoken line is mine
  assert.equal(withCue(rscene, 6, "ANNE"), 6); // scene heading first
});

t("forecast: 12 unseen, 10 days left -> 2/day, ready at J-3", () => {
  const ps = Array.from({ length: 12 }, () => ({ leitner_box: 0, next_review_at: null, last_reviewed_at: null }));
  const target = new Date(now.getTime() + 10 * 86400000).toISOString().slice(0, 10);
  const f = readyForecast(ps, target, now, "Europe/Paris");
  assert.equal(f.daysNeeded, 7);
  assert.equal(f.marginDays, 3);
  assert.deepEqual(readyForecast([], null, now), { daysNeeded: 0, marginDays: null });
});
t("tomorrow: a passage due tomorrow plus tomorrow's new ones", () => {
  const tomorrowNoon = new Date(now.getTime() + 86400000).toISOString();
  const ps = [
    { position: 0, leitner_box: 1, next_review_at: tomorrowNoon, last_reviewed_at: now.toISOString(), review_count: 1 },
    { position: 1, leitner_box: 0, next_review_at: null, last_reviewed_at: null },
    { position: 2, leitner_box: 0, next_review_at: null, last_reviewed_at: null },
  ];
  assert.equal(tomorrowSize(ps, null, now, "Europe/Paris"), 3);
});

t("milestones: highest crossed only, none when flat", () => {
  assert.equal(crossedMilestone(20, 30), 25);
  assert.equal(crossedMilestone(20, 80), 75);
  assert.equal(crossedMilestone(85, 92), 90);
  assert.equal(crossedMilestone(50, 50), null);
  assert.equal(crossedMilestone(26, 49), null);
});

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
