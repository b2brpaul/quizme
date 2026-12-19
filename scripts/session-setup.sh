#!/usr/bin/env bash
# session-setup.sh — prépare une session (cloud ou locale) pour que le filet
# tourne et s'impose. Lancé au démarrage de chaque session Claude Code
# (.claude/settings.json, hook SessionStart). Idempotent ; une étape qui
# échoue est signalée et on continue, la session ne casse jamais.
cd "$(dirname "$0")/.." || exit 0
say() { echo "[session-setup] $*"; }

# 1. Le hook pre-push (filet avant tout push) est actif.
git config core.hooksPath .githooks && say "hook pre-push actif"

# 2. Dépendances (tsc, eslint, next) installées.
if [ ! -x node_modules/.bin/next ]; then
  npm ci --no-audit --no-fund >/dev/null 2>&1 && say "dépendances installées" \
    || say "ÉCHEC npm ci (le filet ne pourra pas tourner)"
fi

# 3. Playwright disponible pour le filet UI.
node -e 'try{require("playwright")}catch{require("/opt/node22/lib/node_modules/playwright")}' 2>/dev/null \
  && say "Playwright disponible" || say "Playwright absent : le filet UI échouera (npm i -g playwright)"
exit 0
