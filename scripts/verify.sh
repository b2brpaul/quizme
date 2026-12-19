#!/usr/bin/env bash
# verify.sh — le filet complet, LOCAL (zéro minute GitHub Actions).
# Appelé par le hook pre-push. Pose un tampon « verify-ok » pour l'arbre git
# exact qui est passé, lu par le hook et par scripts/ship.sh.
set -euo pipefail
cd "$(dirname "$0")/.."

bash scripts/verify-fast.sh

# Le build et le filet UI parlent à un FAUX Supabase local (tests/e2e/mock-supabase.mjs).
# On vide toute variable d'un vrai environnement (vercel env pull, .env.local) :
# jamais de test contre la prod.
MOCK_PORT="${MOCK_SUPABASE_PORT:-54329}"
BUILD_DIR=".next"
if [ -f .env.local ]; then
  echo "(info : .env.local ignoré pendant le filet)"
fi
run_isolated() {
  env -i PATH="$PATH" HOME="$HOME" NODE_PATH="${NODE_PATH:-}" PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-}" \
    NEXT_TELEMETRY_DISABLED=1 NODE_ENV=production \
    NEXT_PUBLIC_SUPABASE_URL="http://127.0.0.1:${MOCK_PORT}" NEXT_PUBLIC_SUPABASE_ANON_KEY="anon-factice" \
    MOCK_SUPABASE_PORT="$MOCK_PORT" E2E_PORT="${E2E_PORT:-3107}" E2E_ONLY="${E2E_ONLY:-}" E2E_NO_CLICK="${E2E_NO_CLICK:-}" \
    "$@"
}
# .env.local est lu par Next au build : on le met de côté le temps du filet.
restore_env() { [ -f .env.local.filet-bak ] && mv .env.local.filet-bak .env.local; true; }
trap restore_env EXIT
[ -f .env.local ] && mv .env.local .env.local.filet-bak

echo "== 5/6 build de production (next build, faux Supabase) =="
run_isolated npx --no-install next build >/tmp/filet-build.log 2>&1 \
  || { tail -40 /tmp/filet-build.log; echo "ERREUR : next build"; exit 1; }
echo "build OK"

echo "== 6/6 filet UI (Playwright : 2 iPhone + ordinateur, FR + EN, chaque bouton) =="
run_isolated node tests/e2e/filet-ui.mjs

restore_env
trap - EXIT

# Le build a cuit l'URL du faux Supabase dans .next : on l'efface pour qu'un
# `next start` à la main ne serve jamais cette version par erreur.
rm -rf "$BUILD_DIR"

if [ -n "${E2E_ONLY:-}${E2E_NO_CLICK:-}" ]; then
  echo "ATTENTION : filet partiel (E2E_ONLY / E2E_NO_CLICK), aucun tampon posé."
elif [ -z "$(git status --porcelain)" ]; then
  git rev-parse 'HEAD^{tree}' > "$(git rev-parse --git-dir)/verify-ok"
  echo "Tampon posé pour l'arbre $(cat "$(git rev-parse --git-dir)/verify-ok")"
else
  echo "ATTENTION : modifications non commitées ou fichiers non suivis, aucun tampon posé (commit ou .gitignore, puis relance)."
fi
echo "OK : verify.sh vert (6/6 étapes passées)"
