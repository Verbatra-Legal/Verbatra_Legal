#!/usr/bin/env bash
# Verbatra QA/QC runner. Run from anywhere:  bash _qa/run_all.sh
# Folder starts with "_" so GitHub Pages (Jekyll) does not publish it.
set -u
QA_DIR="$(cd "$(dirname "$0")" && pwd)"
export REPO="$(dirname "$QA_DIR")"
VENDOR=/tmp/vendor
FAIL=0

echo "== setup"
mkdir -p "$VENDOR"
if [ ! -f "$VENDOR/package/dist/jspdf.umd.min.js" ]; then
  (cd "$VENDOR" && npm pack jspdf@2.5.1 -q >/dev/null 2>&1 && tar xzf jspdf-2.5.1.tgz) || echo "WARN: could not fetch jspdf"
fi
if [ ! -f "$VENDOR/sb/package/dist/umd/supabase.js" ]; then
  (cd "$VENDOR" && npm pack @supabase/supabase-js@2 -q >/dev/null 2>&1 && mkdir -p sb && tar xzf supabase-supabase-js-*.tgz -C sb) || echo "WARN: could not fetch supabase-js"
fi
if [ ! -f "$VENDOR/at/package/dist/jspdf.plugin.autotable.min.js" ]; then
  (cd "$VENDOR" && npm pack jspdf-autotable@3.8.0 -q >/dev/null 2>&1 && mkdir -p at && tar xzf jspdf-autotable-3.8.0.tgz -C at) || echo "WARN: could not fetch jspdf-autotable"
fi
if [ ! -f "$VENDOR/ch/package/dist/chart.umd.js" ]; then
  (cd "$VENDOR" && npm pack chart.js@4.4.0 -q >/dev/null 2>&1 && mkdir -p ch && tar xzf chart.js-4.4.0.tgz -C ch) || echo "WARN: could not fetch chart.js"
fi
if [ ! -f "$VENDOR/jz/package/dist/jszip.min.js" ]; then
  # qc_redliner.py needs JSZip and runs before qc_docx.py (which used to be the only step that fetched it)
  (cd "$VENDOR" && npm pack jszip@3.10.1 -q >/dev/null 2>&1 && mkdir -p jz && tar xzf jszip-3.10.1.tgz -C jz) || echo "WARN: could not fetch jszip"
fi
python3 -c "import PIL" 2>/dev/null || pip install -q --break-system-packages pillow >/dev/null 2>&1
python3 -c "import playwright" 2>/dev/null || pip install -q --break-system-packages playwright >/dev/null 2>&1
if [ ! -x /usr/bin/google-chrome ]; then echo "WARN: /usr/bin/google-chrome missing; browser rounds will fail"; fi

echo; echo "== QA: static checks"
python3 -I "$QA_DIR/qa3.py" || { echo "STEP FAILED (exit $?), run_all.sh line $LINENO"; FAIL=1; }

echo; echo "== QA: JavaScript syntax"
rm -rf /tmp/vb_inl && mkdir -p /tmp/vb_inl
for f in "$REPO"/*.js; do node --check "$f" || { echo "SYNTAX FAIL $f"; FAIL=1; }; done
python3 - "$REPO" <<'EOF'
import re, glob, sys, os
n = 0
for p in glob.glob(os.path.join(sys.argv[1], "*.html")):
    s = open(p, encoding="utf-8").read()
    for i, m in enumerate(re.finditer(r"<script(?![^>]*\bsrc=)([^>]*)>(.*?)</script>", s, re.S)):
        if "json" in m.group(1) or not m.group(2).strip(): continue
        open("/tmp/vb_inl/%s__%d.js" % (os.path.basename(p)[:-5], i), "w").write(m.group(2)); n += 1
print(n, "inline scripts extracted")
EOF
for f in /tmp/vb_inl/*.js; do node --check "$f" 2>/dev/null || { echo "INLINE SYNTAX FAIL $f"; FAIL=1; }; done

echo; echo "== QC: browser functional tests"
(cd /tmp && timeout 900 python3 -I "$QA_DIR/qc3.py") > /tmp/vb_qc.log 2>&1 || { echo "STEP FAILED (exit $?), run_all.sh line $LINENO"; FAIL=1; }
grep -E "PASS|FAIL|QC:|Error|Traceback" /tmp/vb_qc.log

echo; echo "== QC: exports (Word, PDF, lead form, risk review)"
(cd /tmp && timeout 900 python3 -I "$QA_DIR/qc_exports.py") > /tmp/vb_exp.log 2>&1 || { echo "STEP FAILED (exit $?), run_all.sh line $LINENO"; FAIL=1; }
grep -E "PASS|FAIL|EXPORTS:|Error|Traceback" /tmp/vb_exp.log

echo; echo "== QC: billing (switch forced on against mocks, and off)"
(cd /tmp && timeout 900 python3 -I "$QA_DIR/qc_billing.py") > /tmp/vb_bill.log 2>&1 || { echo "STEP FAILED (exit $?), run_all.sh line $LINENO"; FAIL=1; }
grep -E "PASS|FAIL|BILLING:|Error|Traceback" /tmp/vb_bill.log

echo; echo "== QC: UPI at checkout (phone, iPhone, computer QR, /pay.html)"
(cd /tmp && timeout 600 python3 -I "$QA_DIR/qc_upi.py") > /tmp/vb_upi.log 2>&1 || { echo "STEP FAILED (exit $?), run_all.sh line $LINENO"; FAIL=1; }
grep -E "PASS|FAIL|UPI:|Error|Traceback" /tmp/vb_upi.log

echo; echo "== QC: Ask Verbatra chat widget (conversation, sources, errors, phone, print)"
(cd /tmp && timeout 300 python3 -I "$QA_DIR/qc_chat.py") > /tmp/vb_chat.log 2>&1 || { echo "STEP FAILED (exit $?), run_all.sh line $LINENO"; FAIL=1; }
grep -E "FAIL|CHAT:|Error|Traceback" /tmp/vb_chat.log

echo; echo "== QC: invite offer (link, card, questions, certificate on us, never a payment)"
(cd /tmp && timeout 300 python3 -I "$QA_DIR/qc_refer.py") > /tmp/vb_refer.log 2>&1 || { echo "STEP FAILED (exit $?): invites"; FAIL=1; }
grep -E "FAIL|INVITES:|Error|Traceback" /tmp/vb_refer.log

echo; echo "== QC: redlining practice (marking rules, then the page in a browser)"
node "$QA_DIR/qc_practice.js" | grep -E "FAIL|PRACTICE" ; [ "${PIPESTATUS[0]}" = 0 ] || { echo "STEP FAILED (exit $?), run_all.sh line $LINENO"; FAIL=1; }
(cd /tmp && timeout 300 python3 -I "$QA_DIR/qc_practice.py") > /tmp/vb_practice.log 2>&1 || { echo "STEP FAILED (exit $?), run_all.sh line $LINENO"; FAIL=1; }
grep -E "FAIL|PRACTICE PAGE:|Error|Traceback" /tmp/vb_practice.log

echo; echo "== QC: Contract Negotiator and Redliner (rules, then the page in a browser)"
node "$QA_DIR/qc_redliner.js" | tail -12; [ "${PIPESTATUS[0]}" = 0 ] || FAIL=1
(cd /tmp && timeout 580 python3 "$QA_DIR/qc_redliner.py") 2>&1 | grep -E "FAIL|REDLINER PAGE|Error"; [ "${PIPESTATUS[0]}" = 0 ] || FAIL=1

echo; echo "== QC: the redliner gives the same result for the same contract in other clothes (new seed every hour)"
node "$QA_DIR/qc_redliner_mix.js" | cut -c1-500; [ "${PIPESTATUS[0]}" = 0 ] || { echo "STEP FAILED: redliner mix"; FAIL=1; }

echo; echo "== QC: every document tool with new sample data, and the risk review (one sample each; the tools QA runs more)"
(cd /tmp && timeout 400 python3 -I "$QA_DIR/qc_tools.py" "$(($(date +%s) / 3600))" 1) 2>&1 | grep -E "^FAIL|^NOTE|^TOOLS|Error"; [ "${PIPESTATUS[0]}" = 0 ] || { echo "STEP FAILED: tools"; FAIL=1; }

echo; echo "== QC: legal calculators against dates worked out from the law"
(cd /tmp && timeout 300 python3 -I "$QA_DIR/qc_calculators.py") 2>&1 | grep -E "^CALC|Error"; [ "${PIPESTATUS[0]}" = 0 ] || { echo "STEP FAILED: calculators"; FAIL=1; }

echo; echo "== QC: Word engine (tracked changes and comments)"
(cd /tmp && timeout 400 python3 "$QA_DIR/qc_docx.py") 2>&1 | grep -E "^DOCX|Error"; [ "${PIPESTATUS[0]}" = 0 ] || { echo "STEP FAILED (exit $?), run_all.sh line $LINENO"; FAIL=1; }

echo; echo "== QC: mouse-wheel scrolling"
(cd /tmp && timeout 200 python3 -I "$QA_DIR/qc_scroll.py") 2>&1 | grep SCROLL; [ "${PIPESTATUS[0]}" = 0 ] || { echo "STEP FAILED (exit $?), run_all.sh line $LINENO"; FAIL=1; }

echo; echo "== QC: every page fills the desktop screen"
(cd /tmp && timeout 580 python3 -I "$QA_DIR/qc_width.py") 2>&1 | grep WIDTH; [ "${PIPESTATUS[0]}" = 0 ] || { echo "STEP FAILED (exit $?), run_all.sh line $LINENO"; FAIL=1; }

echo; echo "== QC: mobile + desktop layout"
(cd /tmp && timeout 900 python3 -I "$QA_DIR/qc_layout.py" scan) > /tmp/vb_layout.log 2>&1
grep -E "NO HORIZONTAL|==|^   |Error|Traceback" /tmp/vb_layout.log
grep -q "NO HORIZONTAL OVERFLOW" /tmp/vb_layout.log || { echo "STEP FAILED (exit $?), run_all.sh line $LINENO"; FAIL=1; }

echo; echo "== QC: readable text (contrast) on every page, pop-ups, quiz results, risk report"
(cd /tmp && timeout 900 python3 -I "$QA_DIR/qc_contrast.py") > /tmp/vb_contrast.log 2>&1 || { echo "STEP FAILED (exit $?), run_all.sh line $LINENO"; FAIL=1; }
grep -E "^==|^    |CONTRAST:|Error|Traceback" /tmp/vb_contrast.log

echo; echo "== Visual review: contact sheets of every page (mobile + desktop)"
(cd /tmp && timeout 1200 python3 -I "$QA_DIR/qc_layout.py" sheets) 2>&1 | grep -E "contact sheets|Error|Traceback"

echo; echo "== Coverage: what QA does not test yet, old chatbot text, passed dates (a report; the QA run closes it with --strict)"
python3 -I "$QA_DIR/qc_coverage.py" | grep -v "^CHANGED" || true

echo; echo "== RESULT: $([ $FAIL = 0 ] && echo ALL PASSED || echo FAILURES FOUND)"
exit $FAIL
