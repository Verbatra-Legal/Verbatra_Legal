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
python3 -c "import playwright" 2>/dev/null || pip install -q --break-system-packages playwright >/dev/null 2>&1
if [ ! -x /usr/bin/google-chrome ]; then echo "WARN: /usr/bin/google-chrome missing; browser rounds will fail"; fi

echo; echo "== QA: static checks"
python3 -I "$QA_DIR/qa3.py" || FAIL=1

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
(cd /tmp && timeout 900 python3 -I "$QA_DIR/qc3.py") > /tmp/vb_qc.log 2>&1 || FAIL=1
grep -E "PASS|FAIL|QC:|Error|Traceback" /tmp/vb_qc.log

echo; echo "== QC: mobile + desktop layout"
(cd /tmp && timeout 900 python3 -I "$QA_DIR/qc_layout.py" scan) > /tmp/vb_layout.log 2>&1
grep -E "NO HORIZONTAL|==|^   |Error|Traceback" /tmp/vb_layout.log
grep -q "NO HORIZONTAL OVERFLOW" /tmp/vb_layout.log || FAIL=1

echo; echo "== RESULT: $([ $FAIL = 0 ] && echo ALL PASSED || echo FAILURES FOUND)"
exit $FAIL
