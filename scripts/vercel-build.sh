#!/usr/bin/env bash
# Build Vercel (vercel.json → buildCommand). Verrou de production + filet sans
# navigateur, puis next build.
set -euo pipefail

# 0. Production : seul un commit fusionné par scripts/ship.sh (filet vert sur ce
# code exact, ligne « Filet-verifie: <arbre> » dans le message) se déploie.
# Ce verrou remplace la protection de branche GitHub (choix : zéro dépense GitHub).
if [ "${VERCEL_ENV:-}" = "production" ]; then
  if [ -z "${VERCEL_GIT_COMMIT_MESSAGE+x}" ]; then
    echo "FILET : VERCEL_GIT_COMMIT_MESSAGE absent, tampon non vérifiable (exposer les variables système Vercel)."
    exit 1
  fi
  stamp_tree="$(printf '%s\n' "$VERCEL_GIT_COMMIT_MESSAGE" | sed -n 's/^Filet-verifie: \([0-9a-f]\{40\}\)$/\1/p' | tail -1)"
  if [ -z "$stamp_tree" ]; then
    echo "FILET : ce commit n'est pas passé par scripts/ship.sh (pas de ligne Filet-verifie). Déploiement refusé."
    exit 1
  fi
  if ! real_tree="$(git rev-parse 'HEAD^{tree}' 2>/dev/null)"; then
    echo "FILET : git absent du build, impossible de vérifier que le code est celui testé. Déploiement refusé."
    exit 1
  fi
  if [ "$real_tree" != "$stamp_tree" ]; then
    echo "FILET : le code construit ($real_tree) n'est pas celui vérifié ($stamp_tree). Déploiement refusé."
    exit 1
  fi
  echo "FILET : tampon présent ($stamp_tree)"
else
  # Aperçu : pas d'exigence, on trace seulement ce que le verrou de prod pourra lire.
  if [ -n "${VERCEL_GIT_COMMIT_MESSAGE+x}" ]; then msg="lisible (${#VERCEL_GIT_COMMIT_MESSAGE} car.)"; else msg="ABSENT"; fi
  echo "FILET (aperçu) : message de commit $msg, arbre git $(git rev-parse --short 'HEAD^{tree}' 2>/dev/null || echo absent)"
fi

# 1. Filet sans navigateur, dans un environnement vidé : les variables Vercel
# (clés Supabase de prod) ne doivent jamais atteindre les tests.
env -i PATH="$PATH" HOME="${HOME:-/tmp}" bash scripts/verify-fast.sh

# 2. Build réel, avec les variables Vercel.
npx --no-install next build
