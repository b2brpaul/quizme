import {
  parseAnkiExport, parseDelimited, parseImportText,
  cardsToCsv, cardsToJson, MAX_IMPORT_CARDS,
} from "../lib/import-export.ts";
import assert from "node:assert";

const TAB = String.fromCharCode(9);
const BS = String.fromCharCode(92);
const BOM = String.fromCharCode(0xFEFF);

let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log("PASS", name); } catch (e) { fail++; console.log("FAIL", name, "->", e.message); } };

// 1. Anki export typique (headers, html, médias, accents, ligne invalide)
const anki = [
  "#separator:tab",
  "#html:true",
  "#guid column:1",
  "What is the <b>mitochondria</b>?<br>Where is it?" + TAB + "Powerhouse of the cell [sound:cell.mp3]" + TAB + "extra-tag-column",
  "Simple front" + TAB + "Simple back",
  "Front avec accents français" + TAB + "Réponse accentuée",
  "empty answer" + TAB,
].join("\n");
t("parseAnkiExport: html, media, accents, ligne invalide", () => {
  const r = parseAnkiExport(anki);
  assert.equal(r.format, "anki");
  assert.equal(r.cards.length, 3);
  assert.equal(r.skipped, 1);
  const c0 = r.cards[0];
  assert.ok(!c0.question.includes("<b>"), "HTML non retiré: " + c0.question);
  assert.ok(c0.question.includes("\n"), "<br> non converti en newline");
  assert.equal(c0.question, "What is the mitochondria?\nWhere is it?");
  assert.ok(!c0.answer.includes("[sound"), "media non retiré");
  assert.equal(c0.answer, "Powerhouse of the cell");
  assert.equal(r.cards[2].answer, "Réponse accentuée");
});

// 2. Échappements Anki: \n littéral → newline, \\ → backslash
t("parseAnkiExport: échappements Anki", () => {
  const line = "Q1" + TAB + "A with escaped " + BS + "n newline and " + BS + BS + " backslash";
  const r = parseAnkiExport("#separator:tab\n" + line);
  assert.equal(r.cards[0].answer, "A with escaped \n newline and \\ backslash");
});

// 3. Anki #separator:Comma avec champs quotés
t("parseAnkiExport: #separator:Comma + champs quotés", () => {
  const r = parseAnkiExport("#separator:Comma\n#html:true\n" + '"Q, with comma?","A","B"');
  assert.equal(r.cards[0].question, "Q, with comma?");
  assert.equal(r.cards[0].answer, "A");
});

// 4. CSV avec champs quotés, virgules internes, quotes doublées, header
t("parseDelimited: CSV quoté + header détecté", () => {
  const csv = 'question,answer\n"What is 2+2, exactly?","Four"\n"He said ""hi""","back"';
  const r = parseDelimited(csv, ",");
  assert.equal(r.cards.length, 2);
  assert.equal(r.cards[0].question, "What is 2+2, exactly?");
  assert.equal(r.cards[1].question, 'He said "hi"');
  assert.equal(r.cards[1].answer, "back");
});

// 5. TSV collé sans header
t("parseDelimited: TSV sans header", () => {
  const r = parseDelimited("Q1" + TAB + "A1\nQ2" + TAB + "A2", TAB);
  assert.equal(r.format, "tsv");
  assert.equal(r.cards.length, 2);
});

// 6. Dispatch parseImportText
t("parseImportText: dispatch par contenu/nom de fichier", () => {
  assert.equal(parseImportText("#separator:tab\nQ" + TAB + "A").format, "anki");
  assert.equal(parseImportText("Q" + TAB + "A", "deck.txt").format, "tsv");
  assert.equal(parseImportText("Q,A", "deck.csv").format, "csv");
});

// 7. Cap 500 cartes
t("cap MAX_IMPORT_CARDS", () => {
  const rows = Array.from({ length: 600 }, (_, i) => "Q" + i + TAB + "A" + i).join("\n");
  const r = parseDelimited(rows, TAB);
  assert.equal(r.cards.length, MAX_IMPORT_CARDS);
  assert.equal(r.skipped, 100);
});

// 8. Export CSV: BOM, échappement, CRLF, round-trip
t("cardsToCsv: BOM + échappement + round-trip", () => {
  const cards = [
    { question: "Q, with comma", answer: 'A "quoted"\nsecond line', folder_id: "f1",
      leitner_box: 3, next_review_at: "2026-12-01T09:00:00Z", review_count: 5, correct_count: 4 },
    { question: "Plain", answer: "A", folder_id: null,
      leitner_box: 0, next_review_at: "2026-12-01T09:00:00Z", review_count: 0, correct_count: 0 },
  ];
  const csv = cardsToCsv(cards, { f1: "My, Folder" });
  assert.ok(csv.startsWith(BOM + "question,"), "pas de BOM");
  assert.ok(csv.includes('"My, Folder"'));
  assert.ok(csv.includes('"A ""quoted""\nsecond line"'));
  assert.ok(csv.includes("\r\n"));
  const back = parseImportText(csv, "quizme-all-2026.csv");
  assert.equal(back.cards.length, 2);
  assert.equal(back.cards[0].question, "Q, with comma");
  assert.equal(back.cards[0].answer, 'A "quoted"\nsecond line');
});

// 9. Fichier CSV avec BOM (cas Excel) : header bien détecté malgré le BOM
t("import CSV Excel avec BOM", () => {
  const r = parseImportText(BOM + "question,answer\r\nQ1,A1\r\nQ2,A2", "excel.csv");
  assert.equal(r.cards.length, 2);
  assert.equal(r.cards[0].question, "Q1");
});

// 10. Anki export avec BOM
t("import Anki avec BOM", () => {
  const r = parseImportText(BOM + "#separator:tab\nQ" + TAB + "A", "deck.txt");
  assert.equal(r.format, "anki");
  assert.equal(r.cards.length, 1);
});

// 11. Export JSON: structure complète
t("cardsToJson: structure", () => {
  const cards = [
    { question: "Q", answer: "A", folder_id: "f1", leitner_box: 2,
      next_review_at: "2026-12-01T09:00:00Z", review_count: 1, correct_count: 1 },
  ];
  const j = JSON.parse(cardsToJson(cards, { f1: "Folder 1" }));
  assert.equal(j.app, "QuizMe");
  assert.ok(j.exported_at);
  assert.equal(j.cards[0].folder, "Folder 1");
  assert.equal(j.cards[0].leitner_box, 2);
});

console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail > 0 ? 1 : 0);
