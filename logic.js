/* Medical Billing Denial Triage — demo logic.
   ALL DATA IS SYNTHETIC. No PHI. No real payer, patient, or claim.
   Denial codes are CARC-style group+reason codes with their generally
   known meanings. No payer-specific policy is encoded or claimed.
   Real use requires a signed BAA before any real claim data. */
(function (root) {
  "use strict";
  var DEMO_DATE = new Date("2026-12-18T00:00:00Z");

  var CODE_MEANINGS = {
    "CO-11": "Diagnosis is inconsistent with the procedure billed",
    "CO-16": "Claim lacks information needed for adjudication",
    "CO-18": "Exact duplicate claim/service",
    "CO-22": "Coordination of benefits: another payer is primary",
    "CO-29": "Time limit for filing has expired",
    "CO-50": "Non-covered: payer deems it not medically necessary",
    "CO-97": "Benefit included in payment for another service (bundled)",
    "CO-197": "Precertification/authorization/notification absent",
    "PR-1": "Deductible amount (patient responsibility)"
  };

  var CATEGORIES = {
    "appeal-ready": "Appeal-ready",
    "needs-documents": "Needs documents",
    "correct-and-resubmit": "Correct & resubmit",
    "write-off-candidate": "Write-off candidate"
  };

  /* 26 synthetic denied claims. `truth` is the human-labelled ground
     truth category used only to measure classifier agreement.
     evidenceReady = supporting document already on file.
     fixAvailable  = corrected information already available.
     noPath        = no evidence and none obtainable (demo flag). */
  var CLAIMS = [
    {id:"CLM-1001",payer:"Synthetic Payer Alpha",service:"MRI lumbar spine",cpt:"72148",dosDays:33,denialDays:12,billed:420,code:"CO-197",remark:"Authorization absent on claim.",evidence:"Prior authorization approval letter on file",evidenceReady:true,fixAvailable:false,truth:"appeal-ready"},
    {id:"CLM-1002",payer:"Synthetic Payer Bravo",service:"Outpatient surgery",cpt:"27447",dosDays:55,denialDays:34,billed:1850,code:"CO-197",remark:"No precertification on file.",evidence:"",evidenceReady:false,fixAvailable:false,truth:"needs-documents"},
    {id:"CLM-1003",payer:"Synthetic Payer Alpha",service:"CT abdomen",cpt:"74177",dosDays:99,denialDays:78,billed:640,code:"CO-197",remark:"Authorization absent; none obtained before service.",evidence:"",evidenceReady:false,fixAvailable:false,noPath:true,truth:"write-off-candidate"},
    {id:"CLM-1004",payer:"Synthetic Payer Charlie",service:"Office visit, established patient",cpt:"99213",dosDays:30,denialDays:9,billed:150,code:"CO-11",remark:"Diagnosis inconsistent with procedure.",evidence:"Corrected diagnosis code from chart review",evidenceReady:false,fixAvailable:true,truth:"correct-and-resubmit"},
    {id:"CLM-1005",payer:"Synthetic Payer Bravo",service:"Physical therapy session",cpt:"97110",dosDays:42,denialDays:21,billed:230,code:"CO-11",remark:"Diagnosis does not support therapy billed.",evidence:"",evidenceReady:false,fixAvailable:false,truth:"needs-documents"},
    {id:"CLM-1006",payer:"Synthetic Payer Alpha",service:"Lab panel",cpt:"80053",dosDays:27,denialDays:6,billed:95,code:"CO-16",remark:"Referring provider identifier missing.",evidence:"Referring provider NPI now available",evidenceReady:false,fixAvailable:true,truth:"correct-and-resubmit"},
    {id:"CLM-1007",payer:"Synthetic Payer Charlie",service:"Echocardiogram",cpt:"93306",dosDays:65,denialDays:44,billed:780,code:"CO-16",remark:"Claim lacks information: records requested.",evidence:"",evidenceReady:false,fixAvailable:false,truth:"needs-documents"},
    {id:"CLM-1008",payer:"Synthetic Payer Bravo",service:"Colonoscopy",cpt:"45378",dosDays:79,denialDays:58,billed:1120,code:"CO-29",remark:"Filed after timely filing limit.",evidence:"Clearinghouse acceptance report showing timely filing",evidenceReady:true,fixAvailable:false,truth:"appeal-ready"},
    {id:"CLM-1009",payer:"Synthetic Payer Alpha",service:"Office visit, new patient",cpt:"99203",dosDays:231,denialDays:96,billed:340,code:"CO-29",remark:"Filed 210 days after service; no proof of earlier filing.",evidence:"",evidenceReady:false,fixAvailable:false,noPath:true,truth:"write-off-candidate"},
    {id:"CLM-1010",payer:"Synthetic Payer Charlie",service:"Injection procedure",cpt:"96372",dosDays:39,denialDays:18,billed:260,code:"CO-97",remark:"Bundled into another service.",evidence:"Documentation supporting distinct procedural service (modifier)",evidenceReady:true,fixAvailable:false,truth:"appeal-ready"},
    {id:"CLM-1011",payer:"Synthetic Payer Bravo",service:"Routine venipuncture",cpt:"36415",dosDays:84,denialDays:63,billed:85,code:"CO-97",remark:"Included in payment for the primary service.",evidence:"",evidenceReady:false,fixAvailable:false,noPath:true,truth:"write-off-candidate"},
    {id:"CLM-1012",payer:"Synthetic Payer Alpha",service:"Minor surgical procedure",cpt:"11402",dosDays:48,denialDays:27,billed:510,code:"CO-97",remark:"Bundled; separate payment denied.",evidence:"Operative note supporting separate service (unsigned)",evidenceReady:true,fixAvailable:false,truth:"needs-documents"},
    {id:"CLM-1013",payer:"Synthetic Payer Charlie",service:"MRI knee",cpt:"73721",dosDays:36,denialDays:15,billed:450,code:"PR-1",remark:"Applied to patient deductible.",evidence:"Explanation of benefits for patient statement",evidenceReady:true,fixAvailable:false,truth:"needs-documents"},
    {id:"CLM-1014",payer:"Synthetic Payer Bravo",service:"Lab test",cpt:"85025",dosDays:61,denialDays:40,billed:18,code:"PR-1",remark:"Applied to patient deductible.",evidence:"Explanation of benefits for patient statement",evidenceReady:true,fixAvailable:false,truth:"needs-documents"},
    {id:"CLM-1015",payer:"Synthetic Payer Alpha",service:"Office visit, established patient",cpt:"99214",dosDays:73,denialDays:52,billed:320,code:"CO-18",remark:"Duplicate of a claim already paid.",evidence:"Original paid remittance on file",evidenceReady:true,fixAvailable:false,noPath:true,truth:"write-off-candidate"},
    {id:"CLM-1016",payer:"Synthetic Payer Charlie",service:"Ultrasound",cpt:"76700",dosDays:44,denialDays:23,billed:690,code:"CO-22",remark:"Other coverage primary.",evidence:"Primary payer EOB now available",evidenceReady:false,fixAvailable:true,truth:"correct-and-resubmit"},
    {id:"CLM-1017",payer:"Synthetic Payer Bravo",service:"Hospital outpatient visit",cpt:"99222",dosDays:92,denialDays:71,billed:940,code:"CO-22",remark:"Coordination of benefits information missing.",evidence:"",evidenceReady:false,fixAvailable:false,truth:"needs-documents"},
    {id:"CLM-1018",payer:"Synthetic Payer Alpha",service:"Genetic test panel",cpt:"81479",dosDays:52,denialDays:31,billed:1450,code:"CO-50",remark:"Deemed not medically necessary.",evidence:"Clinical notes documenting medical necessity",evidenceReady:true,fixAvailable:false,truth:"appeal-ready"},
    {id:"CLM-1019",payer:"Synthetic Payer Charlie",service:"Sleep study",cpt:"95810",dosDays:70,denialDays:49,billed:870,code:"CO-50",remark:"Medical necessity not established.",evidence:"",evidenceReady:false,fixAvailable:false,truth:"needs-documents"},
    {id:"CLM-1020",payer:"Synthetic Payer Bravo",service:"X-ray, chest",cpt:"71046",dosDays:32,denialDays:11,billed:175,code:"CO-11",remark:"Diagnosis inconsistent with procedure.",evidence:"Corrected diagnosis code from chart review",evidenceReady:false,fixAvailable:true,truth:"correct-and-resubmit"},
    {id:"CLM-1021",payer:"Synthetic Payer Alpha",service:"Vaccination administration",cpt:"90471",dosDays:29,denialDays:8,billed:210,code:"CO-16",remark:"Missing vaccine lot information.",evidence:"Lot number from inventory log",evidenceReady:false,fixAvailable:true,truth:"correct-and-resubmit"},
    {id:"CLM-1022",payer:"Synthetic Payer Charlie",service:"CT head",cpt:"70450",dosDays:37,denialDays:16,billed:980,code:"CO-197",remark:"Authorization not on claim.",evidence:"Authorization number verified in payer portal (demo)",evidenceReady:true,fixAvailable:false,truth:"appeal-ready"},
    {id:"CLM-1023",payer:"Synthetic Payer Bravo",service:"Endoscopy",cpt:"43239",dosDays:87,denialDays:66,billed:560,code:"CO-29",remark:"Timely filing limit expired.",evidence:"Clearinghouse acceptance report showing timely filing",evidenceReady:true,fixAvailable:false,truth:"appeal-ready"},
    {id:"CLM-1024",payer:"Synthetic Payer Alpha",service:"ECG tracing",cpt:"93005",dosDays:105,denialDays:84,billed:120,code:"CO-97",remark:"Bundled into visit payment.",evidence:"",evidenceReady:false,fixAvailable:false,noPath:true,truth:"write-off-candidate"},
    {id:"CLM-1025",payer:"Synthetic Payer Charlie",service:"Physical therapy evaluation",cpt:"97161",dosDays:40,denialDays:19,billed:275,code:"PR-1",remark:"Applied to patient deductible.",evidence:"Explanation of benefits for patient statement",evidenceReady:true,fixAvailable:false,truth:"needs-documents"},
    {id:"CLM-1026",payer:"Synthetic Payer Bravo",service:"Infusion therapy",cpt:"96365",dosDays:59,denialDays:38,billed:1990,code:"CO-50",remark:"Deemed not medically necessary.",evidence:"Physician order and progress notes",evidenceReady:true,fixAvailable:false,truth:"appeal-ready"}
  ];

  function dos(claim) {
    var d = new Date(DEMO_DATE.getTime() - claim.dosDays * 86400000);
    return d.toISOString().slice(0, 10);
  }
  function money(n) { return "$" + n.toLocaleString("en-US"); }

  /* Rule-based classifier. Every decision names the rule that fired.
     Confidence is a demo rule-strength score, not a probability. */
  function classify(claim) {
    var code = claim.code;
    function out(category, confidence, rule, action) {
      return { category: category, confidence: confidence, rule: rule, action: action,
               meaning: CODE_MEANINGS[code] || "Unknown code" };
    }
    if (code === "PR-1") {
      if (claim.billed < 25) return out("write-off-candidate", 0.70,
        "PR-1 small balance (<$25 demo threshold): collection cost exceeds balance",
        "Flag for small-balance adjustment review. Human decides.");
      return out("needs-documents", 0.93,
        "PR-1 deductible = patient responsibility, not a payer appeal",
        "Attach EOB and move to patient statement. Do not appeal the payer.");
    }
    if (code === "CO-18" && claim.noPath) return out("write-off-candidate", 0.95,
      "CO-18 duplicate and original already paid", "Adjust duplicate to zero. Keep original paid claim.");
    if (claim.fixAvailable) return out("correct-and-resubmit", 0.94,
      code + " with corrected information already available",
      "Submit corrected claim with: " + claim.evidence + ".");
    if (claim.evidenceReady && (code === "CO-197" || code === "CO-29" || code === "CO-50" || code === "CO-97"))
      return out("appeal-ready", code === "CO-97" ? 0.82 : 0.91,
        code + " with supporting evidence already on file",
        "Send appeal with: " + claim.evidence + ".");
    if (claim.noPath) return out("write-off-candidate", 0.86,
      code + " with no evidence and none obtainable",
      "Flag for write-off review. Human approves any adjustment.");
    return out("needs-documents", 0.84,
      code + " without evidence or fix on file yet",
      "Request the missing document/records, then re-triage.");
  }

  function draftFor(claim, result) {
    var head = "Claim " + claim.id + " | " + claim.payer + " (synthetic)\n" +
      "Service: " + claim.service + " (CPT " + claim.cpt + ") | Date of service: " + dos(claim) + "\n" +
      "Billed: " + money(claim.billed) + " | Denial: " + claim.code + " — " + result.meaning + "\n" +
      "Payer remark: " + claim.remark + "\n\n";
    var ev = claim.evidence ? claim.evidence : "[document to be identified]";
    var body;
    if (result.category === "appeal-ready") {
      body = "Dear Appeals Department,\n\n" +
        "We request reconsideration of claim " + claim.id + " denied as " + claim.code + ".\n" +
        "Supporting evidence attached: " + ev + ".\n" +
        "Requested action: reprocess this claim for payment of " + money(claim.billed) + ".\n\n" +
        "Thank you,\nBilling Team (demo draft — human must review before sending)";
    } else if (result.category === "correct-and-resubmit") {
      body = "Corrected claim note for " + claim.id + " (denied " + claim.code + ").\n" +
        "Correction applied: " + ev + ".\n" +
        "Requested action: resubmit as corrected claim for " + money(claim.billed) + ".\n" +
        "Human must verify the correction against the chart before resubmitting.";
    } else if (result.category === "needs-documents") {
      body = "Document request for claim " + claim.id + " (denied " + claim.code + ").\n" +
        "Needed before next step: " + ev + ".\n" +
        "Requested action: obtain and attach the document, then re-triage. " +
        "Amount held: " + money(claim.billed) + ".";
    } else {
      body = "Write-off review memo for claim " + claim.id + " (denied " + claim.code + ").\n" +
        "Reason: " + result.rule + ".\n" +
        "Evidence on file: " + ev + ".\n" +
        "Requested action: human approves or rejects adjustment of " + money(claim.billed) + ".";
    }
    return head + body;
  }

  /* Draft completeness checklist — checks the actual draft text. */
  function checklist(claim, draft) {
    var items = [
      { label: "Claim ID present", ok: draft.indexOf(claim.id) !== -1 },
      { label: "Date of service present", ok: draft.indexOf(dos(claim)) !== -1 },
      { label: "Denial code present", ok: draft.indexOf(claim.code) !== -1 },
      { label: "Billed amount present", ok: draft.indexOf(money(claim.billed)) !== -1 },
      { label: "Evidence/document named", ok: !!claim.evidence && draft.indexOf(claim.evidence) !== -1 },
      { label: "Requested action stated", ok: draft.indexOf("Requested action:") !== -1 }
    ];
    return { items: items, passed: items.filter(function (i) { return i.ok; }).length, total: items.length };
  }

  function triageAll(claims) {
    return claims.map(function (c) {
      var r = classify(c);
      var draft = draftFor(c, r);
      return { claim: c, result: r, draft: draft, checklist: checklist(c, draft),
               status: "pending-review", agree: r.category === c.truth };
    });
  }

  function dashboard(rows) {
    var byCat = {}, dollars = {}, aging = {"0-30":0,"31-60":0,"61-90":0,"90+":0};
    Object.keys(CATEGORIES).forEach(function (k) { byCat[k] = 0; dollars[k] = 0; });
    var total = 0, conf = 0, ageSum = 0, agree = 0, checkPassed = 0, checkTotal = 0;
    rows.forEach(function (row) {
      var c = row.claim, cat = row.result.category;
      byCat[cat]++; dollars[cat] += c.billed; total += c.billed;
      conf += row.result.confidence; ageSum += c.denialDays;
      if (row.agree) agree++;
      checkPassed += row.checklist.passed; checkTotal += row.checklist.total;
      var d = c.denialDays;
      aging[d <= 30 ? "0-30" : d <= 60 ? "31-60" : d <= 90 ? "61-90" : "90+"]++;
    });
    return { count: rows.length, totalDollars: total, byCategory: byCat,
      dollarsByCategory: dollars, aging: aging,
      avgConfidence: rows.length ? conf / rows.length : 0,
      avgAgingDays: rows.length ? ageSum / rows.length : 0,
      agreement: agree, agreementPct: rows.length ? 100 * agree / rows.length : 0,
      checklistPassed: checkPassed, checklistTotal: checkTotal };
  }

  var api = { CLAIMS: CLAIMS, CODE_MEANINGS: CODE_MEANINGS, CATEGORIES: CATEGORIES,
    classify: classify, draftFor: draftFor, checklist: checklist,
    triageAll: triageAll, dashboard: dashboard, dos: dos, money: money };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.DenialTriage = api;
})(typeof window !== "undefined" ? window : globalThis);
