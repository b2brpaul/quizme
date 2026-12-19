#!/usr/bin/env bash
# verify-fast.sh — partie du filet sans navigateur ni serveur (étapes 1 à 4).
# Lancé par scripts/verify.sh (en session) et par scripts/vercel-build.sh (au
# build Vercel). Aucun accès réseau, aucune base : rien ne touche la prod.
set -euo pipefail
cd "$(dirname "$0")/.."

echo "== 1/6 typage (tsc --noEmit) =="
npx --no-install tsc --noEmit

echo "== 2/6 lint (eslint, erreurs bloquantes) =="
npx --no-install eslint --quiet

echo "== 3/6 tests unitaires (npm test) =="
npm test --silent

echo "== 4/6 migrations Supabase (numérotation, RLS, destructif) =="
node scripts/check-migrations.mjs
