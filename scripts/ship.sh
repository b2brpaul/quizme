#!/usr/bin/env bash
# ship.sh <numéro de PR> — seule façon de fusionner vers la branche de prod
# (branche par défaut du dépôt, déployée par Vercel). Refuse si :
#   - la tête de la PR n'est pas le commit courant (HEAD) ;
#   - ce code exact n'a pas de tampon verify-ok (scripts/verify.sh vert) ;
#   - la PR n'est pas à jour avec la branche de prod.
# Fusion squash via l'API, avec le sha de tête (refusée si la PR a bougé entre-temps).
# Le message du commit porte « Filet-verifie: <arbre> » : le build Vercel de
# production refuse un commit qui ne le porte pas (scripts/vercel-build.sh).
# Ne décide pas de la mise en prod : il faut le go de Paul AVANT d'appeler ce script.
set -euo pipefail
cd "$(dirname "$0")/.."
PR="${1:?usage : scripts/ship.sh <numéro de PR>}"
REPO="${SHIP_REPO:-b2brpaul/quizme}"
PROD="${SHIP_BRANCH:-$(gh api "repos/$REPO" --jq .default_branch)}"

head_sha="$(gh api "repos/$REPO/pulls/$PR" --jq .head.sha)"
base="$(gh api "repos/$REPO/pulls/$PR" --jq .base.ref)"
[ "$base" = "$PROD" ] || { echo "ship : la PR $PR ne vise pas la branche de prod $PROD ($base)."; exit 1; }
[ "$(git rev-parse HEAD)" = "$head_sha" ] \
  || { echo "ship : HEAD local ($(git rev-parse --short HEAD)) ≠ tête de la PR (${head_sha:0:7}). Récupère la branche et relance verify.sh."; exit 1; }

git fetch -q origin "$PROD"
if ! git merge-base --is-ancestor "origin/$PROD" HEAD; then
  echo "ship : la PR n'est pas à jour avec $PROD. Fusionne origin/$PROD dans la branche, relance verify.sh, pousse, puis relance ship."
  exit 1
fi

stamp="$(git rev-parse --git-dir)/verify-ok"
tree="$(git rev-parse 'HEAD^{tree}')"
[ -f "$stamp" ] && [ "$(cat "$stamp")" = "$tree" ] \
  || { echo "ship : pas de tampon verify-ok pour ce code. Lance scripts/verify.sh (vert) d'abord."; exit 1; }

# Dernière vérification juste avant la fusion : la branche de prod n'a pas bougé.
prod_now="$(gh api "repos/$REPO/git/ref/heads/$PROD" --jq .object.sha)"
[ "$prod_now" = "$(git rev-parse "origin/$PROD")" ] \
  || { echo "ship : $PROD a bougé pendant la vérification. Fusionne-la, relance verify.sh, puis ship."; exit 1; }

title="$(gh api "repos/$REPO/pulls/$PR" --jq .title)"
gh api -X PUT "repos/$REPO/pulls/$PR/merge" -f merge_method=squash -f sha="$head_sha" \
  -f commit_title="$title (#$PR)" -f commit_message="Filet-verifie: $tree" --jq '"fusionnée : " + .sha'
git fetch -q origin "$PROD"
if [ "$(git rev-parse "origin/$PROD^{tree}")" != "$tree" ]; then
  echo "ATTENTION : le commit fusionné n'a pas l'arbre vérifié ; Vercel refusera la mise en prod."
  echo "Récupère $PROD, relance verify.sh et repasse par une PR de rattrapage."
  exit 1
fi
cat <<'TXT'
Après la fusion (obligatoire, voir docs/FILET.md) :
  1. Attendre le déploiement prod READY (outil Vercel) : il exige le tampon et rejoue verify-fast.
  2. Contrôle prod : node tests/qa-smoke.mjs (ou les mêmes URL via l'outil Vercel si le
     réseau de la session le bloque), aucune erreur d'exécution nouvelle
     (get_runtime_errors) sur 10 min.
  3. Échec → prévenir Paul avec la cause ; retour arrière seulement avec son go.
TXT
