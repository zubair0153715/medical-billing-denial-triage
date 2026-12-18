# Medical Billing Denial Triage

A denied claim is repetitive office work. Repetitive work can be automated.
This demo does the first pass — classify, draft, queue for a human. The human still decides.

**Live demo:** https://zubair0153715.github.io/medical-billing-denial-triage/

> **Synthetic data only.** 26 invented claims, fictional payers ("Synthetic Payer Alpha/Bravo/Charlie"),
> no PHI, no real patient or payer data anywhere. Real work starts only after a signed **BAA**
> (Business Associate Agreement) and secure handling are in place.

## Flow

```
Denied claim queue (synthetic)
  -> 1. Classify denial reason (CARC-style code + generally known meaning)
  -> 2. Assign triage category with explicit rules + confidence score
         appeal-ready / needs documents / correct-and-resubmit / write-off candidate
  -> 3. Draft the next step from template + claim facts
         (appeal letter / corrected-claim note / document request / write-off memo)
  -> 4. HUMAN APPROVAL: approve / edit / reject — nothing is sent by the system
  -> 5. Triage dashboard: counts, synthetic dollars at risk, aging buckets
```

## Denial codes used (generally known meanings, no payer policy)

| Code | Meaning | Typical triage |
|---|---|---|
| CO-11 | Diagnosis inconsistent with procedure | Correct & resubmit if corrected code known, else needs documents |
| CO-16 | Claim lacks information for adjudication | Correct & resubmit if info now available, else needs documents |
| CO-18 | Exact duplicate claim/service | Write-off candidate if original already paid |
| CO-22 | Other coverage is primary (COB) | Correct & resubmit with primary EOB, else needs documents |
| CO-29 | Timely filing limit expired | Appeal-ready with proof of timely filing, else write-off candidate |
| CO-50 | Deemed not medically necessary | Appeal-ready with clinical notes, else needs documents |
| CO-97 | Bundled into another service's payment | Appeal-ready with distinct-service documentation, else write-off candidate |
| CO-197 | Authorization/precertification absent | Appeal-ready if authorization on file, else needs documents / write-off |
| PR-1 | Deductible (patient responsibility) | Needs documents (EOB → patient statement); never a payer appeal |

Every classification names the rule that fired. Confidence is a rule-strength score, not a probability.

## Measured numbers (real, from `node tests/test_logic.js` on 2026-12-18)

- **26 synthetic claims triaged**, **$15,528 synthetic dollars at risk**.
- Category split: appeal-ready **8** ($7,290) · needs documents **7** ($5,395) ·
  correct & resubmit **5** ($1,320) · write-off candidates **6** ($1,523).
- **Classification agreement vs hand-labelled ground truth: 24/26 = 92.3%.**
  The 2 disagreements are real and instructive:
  - `CLM-1012` (CO-97): rules said appeal-ready; ground truth says needs-documents —
    the operative note on file is **unsigned**. The rule does not check signatures yet.
  - `CLM-1014` (PR-1, $18): rules flagged small-balance write-off; ground truth says
    send the patient statement. The $25 threshold is a demo rule, not a policy.
- **Draft completeness checklist: 147/156 items (94.2%).** All 9 misses are the same item —
  "evidence/document named" — on claims where no evidence exists yet. The checklist catches
  exactly what a human must supply. No draft is silently incomplete.
- Average denial age **38.0 days** (buckets: 0–30d: 12 · 31–60d: 8 · 61–90d: 5 · 90+d: 1).
  Average rule confidence **0.883**.
- Demo logic speed: **~0.006 ms per claim** (classify + draft + checklist, 200-run average);
  full 26-claim queue in ~0.16 ms. Rules are instant — human review is the real bottleneck,
  and that is by design. No human-time-saved claim is made; it was not measured.
- **12/12 logic tests pass.**

## How to run

- Demo: open `index.html` in a browser (or use the live link above). No build, no server, no keys.
- Tests + measurement: `node tests/test_logic.js`
- `logic.js` is the whole engine (data, rules, drafts, checklist, dashboard) and runs in
  both the browser and Node. In production the same steps map to n8n/LangGraph + an LLM
  for draft wording, with the rules and human-approval gate kept as-is.

## Limits — read before believing anything

- Synthetic claims only. Real denial work needs a BAA, secure systems, and payer-specific
  rules verified with the billing team. None of that is in this demo.
- Rules encode generally known code meanings only. Real payer policy (timely-filing limits,
  appeal deadlines, modifier rules) varies and is **not** modelled here.
- Drafts are templates filled with claim facts. A human must review every draft before
  anything is sent. Approve/edit/reject in the demo changes page state only; nothing transmits.
- Agreement is measured against my own hand labels on invented claims. It proves the rules
  behave as intended, not that they match any real payer's outcomes.

Built by Zubair Ali — AI Automation Specialist, AI Agents for Healthcare
(n8n, LangGraph, WhatsApp chatbots). 2nd-year Pharm-D, SMBBMU Larkana.
