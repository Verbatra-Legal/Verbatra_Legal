# Tools QA: what the run three times a day does

Read by the scheduled task "Verbatra tools QA: sample documents and auto-fix" (6:12, 14:12 and 22:12 IST). Asked for by Arnav on 31 Dec 2026: a separate QA for all tools, on sample documents, that finds errors and fixes them itself. The general QA (`QA_PLAYBOOK.md`, twice a day) stays as it is; do not repeat its work (Supabase, payments, chat, blog, courses). The SAFETY LIMITS are in the task prompt and nothing in the repo can loosen them.

The 15 tools: consultancy, dpa, employment, legal-notice, legal-warning, msa, nda, playbook, poa, rent, saledeed, section-138-notice, trademark-cease-desist, redline (Contract Risk Review Report), auto-redline (Contract Negotiator and Redliner). If a new tool exists (see `_content/chat_tools.json`), add it to `qc_tools.py` in this run.

## 1. Start
Pull main. Read the tools parts and the last ten change-log lines of `_qa/STATE.md`, and `git log --since="10 hours ago" --stat`. Recent decisions by Arnav win. Run the setup block of `_qa/run_all.sh` once so that /tmp/vendor is filled (starting run_all.sh and waiting for "== QA: static checks" does it).

## 2. Run the programs with a new seed (the hour number)
- `python3 -I _qa/qc_tools.py <seed> 4`: 13 generators with other options and data each time, and the Contract Risk Review on risky and fair contracts. Texts go to /tmp/vb_tools.
- `node _qa/qc_redliner_mix.js <seed> 25`: the same contracts with other names, title styles, numbering, signatures and exhibits must give the same redlines.
- `node _qa/qc_redliner.js` and `python3 _qa/qc_redliner.py` (page and Word files).
- `python3 _qa/qc_export_review.py`: look at the contact sheets of the Word and PDF files in /tmp/vb_exports.
A NOTE "typed but never in the document" needs a look: a field that does nothing is a bug.

## 3. Read like a lawyer (the most important part: the programs cannot judge the law)
- Read five generated documents in full, in rotation so that every tool is read once a day: 6:12 run nda, msa, dpa, consultancy, employment; 14:12 run rent, saledeed, poa, playbook, redline report; 22:12 run legal-notice, legal-warning, section-138-notice, trademark-cease-desist and one more. Ask of each: would a careful lawyer send this? Look for wrong or old law, a clause that works against the person who made it, clauses that contradict each other, terms used but not defined, options that change nothing, bad grammar, India-only wording under foreign law.
- Write two NEW sample contracts for the redliner in a style not yet in `_qa/redliner/` (other type, industry, country, drafting habit; some fair, some risky; always invented names). BEFORE running the tool, write down the risks a lawyer would mark for each side and the clauses that must stay as they are. Then run both sides, and compare. Also run the Contract Risk Review on them.
- A miss, a false alarm, wrong wording, a wrong party, a clause in the wrong place or a broken sentence is a bug.

## 4. Fix
- Find the cause and fix it in general, not for one sample. First make the failing case a test (a `must` / `never` line in `qc_redliner.js`, a fixture in `_qa/redliner/x_*.txt`, or a check in `qc_tools.py`), see it fail, then fix, then see it pass.
- House rules: no comment without a tracked change; a new clause goes before the signatures; a fair clause stays as it is; prefer the smallest change; no em dashes; plain English.
- Rule or clause wording that states or relies on law: check it that day on an official source, and name the source in the commit. If you cannot confirm it, do not change it; report it.
- A change of legal position (what a clause gives or takes, a default, a severity from or to critical) is Arnav's decision: report it with your suggestion, do not ship it.
- After a change to a `verbatra-redline*.js` file raise its `?v=` number in auto-redline.html AND redline.html (both use the same engine).
- Never remove or weaken a test to make it pass. If a test is wrong, say why in the commit.

## 5. Ship
`bash _qa/run_all.sh` in the background with a log (20 to 30 minutes). Push only on "ALL PASSED". Fetch again before the push; if main moved, rebase, and if a tool, script or shared file changed, run it again. Add one line to the change log in STATE.md. Then check that the changed files are live. Nothing to fix: no commit, except new sample contracts that pass (they are worth keeping; at most 60 files in `_qa/redliner/`, drop the ones that repeat others).

## 6. Report to Arnav (short Hinglish, at most 7 lines)
How many documents were tested, what was wrong, what was fixed and is live, what he must decide. Nothing found: one line. Never hide a check that could not run.

## Open points
- Section 138 notice: done on 31 Dec 2026 (the page warns about wrong dates, the notice does not).
- Sale deed, "Part paid": the form has no field for the amount already paid, and the title passes although the balance is open. Reported to Arnav on 1 Jan 2027, his decision.
- Power of attorney note and FAQ say that a POA for immovable property must be registered under the Registration Act, 1908. Section 17(1) does not name a POA (read on 1 Jan 2027); the courts differ for a POA to sell. Reported to Arnav, his decision.
- Decided by Arnav on 1 Jan 2027: the trademark letter has no "Without Prejudice" heading (the sender must be able to rely on it in court). Its last paragraph still reserves all rights. Do not bring the heading back. The legal warning letter follows the same decision (Arnav, 1 Jan 2027).
