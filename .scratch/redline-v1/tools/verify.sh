#!/bin/bash
cd "$(git rev-parse --show-toplevel)"; export PATH="$HOME/.local/node/bin:$PATH"
npm run typecheck >${TMPDIR:-/tmp}/rl_tc.txt 2>&1 && echo "typecheck ok" || { echo "TYPECHECK FAIL"; tail -20 ${TMPDIR:-/tmp}/rl_tc.txt; }
npm test > ${TMPDIR:-/tmp}/rl_t.txt 2>&1 && echo "tests ok" || { echo "TESTS FAIL"; grep -E "✖" ${TMPDIR:-/tmp}/rl_t.txt | head -20; }
grep -E "^ℹ (tests|pass|fail|skipped|todo)" ${TMPDIR:-/tmp}/rl_t.txt | tr '\n' ' '; echo
npm run build >${TMPDIR:-/tmp}/rl_b.txt 2>&1 && echo "build ok" || { echo "BUILD FAIL"; tail -20 ${TMPDIR:-/tmp}/rl_b.txt; }
git add -AN; git diff --stat | tail -${1:-40}
echo "-- suspicious:"; git diff -U0 | grep -E '^\+' | grep -v 'package-lock' | grep -nEi 'TODO|FIXME|not implemented|sk-or-|console\.|glm|vitest|\.only\(|\.skip\(|\bsafe\b|supabase/ssr|NEXT_PUBLIC_OPENROUTER' | cut -c1-180 | head -30
K=$(sed -n 's/^OPENROUTER_API_KEY=//p' .env.local | tr -d '"\r '); [ -n "$K" ] && { git grep -qF -- "$K" && echo "KEY LEAK IN REPO"; grep -rqF -- "$K" .next/static && echo "KEY LEAK IN BROWSER BUNDLE"; }; echo "-- leak check done"
