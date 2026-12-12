# Add kit tools one at a time, test each, and check its page in a browser. Stops at the first failure.
# Usage (Git Bash, from babygottools-frontend, with the QA server on http://localhost:3200):
#   source scripts/qa/run-tools.sh
#   run_tools <category> <snippet-dir> <file:slug>...      e.g. run_tools design /tmp/snips d01:px-to-rem d02:type-scale
# Each <file> is <snippet-dir>/<file>.txt in the =====ENGINE / =====SPEC / =====DEF / =====TEST format
# (see docs/CONTINUATION.md). Re-running skips tools whose spec already exists and just re-tests them.
EDGE="${EDGE:-C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe}"
run_tools() {
  local cat=$1 dir=$2; shift 2
  for pair in "$@"; do
    local f=${pair%%:*} slug=${pair##*:}
    if grep -qE "^  \"?$slug\"?: " "features/kit/$cat/specs.ts"; then echo "($slug already added; re-testing)"
    else python -I scripts/qa/add-kit-tool.py . "$cat" "$dir/$f.txt" >/dev/null || { echo "ADD FAILED $slug"; return 1; }; fi
    local r; r=$(timeout 300 npx vitest run "tests/kit/$cat.test.ts" 2>&1 | grep -E "Tests |AssertionError|Expected|Received|Error:" | head -6 | sed 's/\x1b\[[0-9;]*m//g')
    echo "$slug: $(echo "$r" | grep "Tests " | tr -s ' ')"
    if echo "$r" | grep -qE "failed|Error"; then echo "$r"; echo "STOP at $slug"; return 1; fi
    MSYS_NO_PATHCONV=1 timeout 300 node scripts/qa/click-test.mjs "$EDGE" http://localhost:3200 ../.qa-report.json "/tools/$slug" | grep -q "^ok" && echo "  page ok" || { echo "  PAGE ISSUE $slug (see ../.qa-report.json)"; return 1; }
  done
}
