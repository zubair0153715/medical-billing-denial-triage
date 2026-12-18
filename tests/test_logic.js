/* Tests + measurement run. Usage: node tests/test_logic.js */
"use strict";
const assert = require("assert");
const T = require("../logic.js");

let passed = 0;
function check(name, fn) { fn(); passed++; console.log("PASS", name); }

const rows = T.triageAll(T.CLAIMS);
const d = T.dashboard(rows);

check("26 synthetic claims loaded", () => assert.strictEqual(T.CLAIMS.length, 26));
check("every claim is labelled synthetic payer", () =>
  T.CLAIMS.forEach(c => assert.ok(c.payer.startsWith("Synthetic Payer"))));
check("every claim classified into a known category", () =>
  rows.forEach(r => assert.ok(T.CATEGORIES[r.result.category])));
check("confidence in (0,1]", () =>
  rows.forEach(r => assert.ok(r.result.confidence > 0 && r.result.confidence <= 1)));
check("PR-1 large balance is never appeal-ready", () =>
  rows.filter(r => r.claim.code === "PR-1" && r.claim.billed >= 25)
      .forEach(r => assert.strictEqual(r.result.category, "needs-documents")));
check("duplicate already paid is write-off candidate", () => {
  const r = rows.find(x => x.claim.id === "CLM-1015");
  assert.strictEqual(r.result.category, "write-off-candidate");
});
check("fix-available claims go to correct-and-resubmit", () =>
  rows.filter(r => r.claim.fixAvailable)
      .forEach(r => assert.strictEqual(r.result.category, "correct-and-resubmit")));
check("every draft contains claim id, code and amount", () =>
  rows.forEach(r => {
    assert.ok(r.draft.includes(r.claim.id));
    assert.ok(r.draft.includes(r.claim.code));
    assert.ok(r.draft.includes(T.money(r.claim.billed)));
  }));
check("category counts sum to total", () =>
  assert.strictEqual(Object.values(d.byCategory).reduce((a, b) => a + b, 0), 26));
check("category dollars sum to total at risk", () =>
  assert.strictEqual(Object.values(d.dollarsByCategory).reduce((a, b) => a + b, 0), d.totalDollars));
check("aging buckets sum to total", () =>
  assert.strictEqual(Object.values(d.aging).reduce((a, b) => a + b, 0), 26));
check("checklist totals are 6 per claim", () => assert.strictEqual(d.checklistTotal, 26 * 6));

/* Timing: full triage (classify + draft + checklist), 200 repetitions. */
const REPS = 200;
const t0 = process.hrtime.bigint();
for (let i = 0; i < REPS; i++) T.triageAll(T.CLAIMS);
const ms = Number(process.hrtime.bigint() - t0) / 1e6;
const msPerClaim = ms / (REPS * T.CLAIMS.length);

console.log("\n--- MEASURED NUMBERS (this run) ---");
console.log(JSON.stringify({
  testsPassed: passed,
  claimsTriaged: d.count,
  dollarsAtRiskSynthetic: d.totalDollars,
  byCategory: d.byCategory,
  dollarsByCategory: d.dollarsByCategory,
  agingBuckets: d.aging,
  avgAgingDays: +d.avgAgingDays.toFixed(1),
  avgConfidence: +d.avgConfidence.toFixed(3),
  agreementWithGroundTruth: d.agreement + "/" + d.count,
  agreementPct: +d.agreementPct.toFixed(1),
  disagreements: rows.filter(r => !r.agree).map(r => ({
    id: r.claim.id, code: r.claim.code,
    predicted: r.result.category, groundTruth: r.claim.truth })),
  draftChecklist: d.checklistPassed + "/" + d.checklistTotal,
  draftChecklistPct: +(100 * d.checklistPassed / d.checklistTotal).toFixed(1),
  msPerClaimDemoLogic: +msPerClaim.toFixed(3),
  msForFullQueue: +(msPerClaim * d.count).toFixed(2)
}, null, 2));
