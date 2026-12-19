# Filet anti-régression — règles obligatoires

Repris d'Allpeak (dépôt `coachgpt-mistral`, `docs/FILET.md`) le 19 déc. 2026 et
adapté à Keepla (Next.js + Supabase + Vercel). S'applique à **toute session**
qui livre dans ce dépôt, quelle que soit la taille du changement. Objectif :
Paul ne passe pas derrière. Un défaut qu'il trouve en testant est un échec du
filet, pas de sa vérification.

## Les verrous

| Verrou | Où | Ce qu'il bloque |
|--------|----|-----------------|
| Filet complet avant push | `.githooks/pre-push` → `scripts/verify.sh`, activé par `scripts/session-setup.sh` (hook SessionStart de `.claude/settings.json`) | un push de code qui n'a pas passé le filet |
| Typage, lint, tests unitaires | `scripts/verify-fast.sh` (étapes 1 à 3) | erreurs TypeScript, erreurs ESLint (les avertissements passent), régression de la logique (Leitner, Score Mémoire, Par cœur, import/export) |
| Migrations Supabase | `scripts/check-migrations.mjs` (étape 4) | numéro en double ou trou, **table sans RLS**, instruction destructive (drop table/column, truncate, delete, changement de type) sans `-- filet:destructif-ok <raison>` |
| Build de production | `scripts/verify.sh` étape 5 (`next build`) | ce qui casserait le déploiement |
| Filet UI | `tests/e2e/filet-ui.mjs` + faux Supabase `tests/e2e/mock-supabase.mjs` (étape 6) | chaque écran, connecté, sur iPhone SE 375×667, iPhone 15 393×852 et ordinateur, en français et en anglais : page en erreur, renvoi vers /login, exception JS, erreur console, texte brut visible (`undefined`, `null`, `NaN`, `[object Object]`, date ISO, `{variable}` non remplacée, `Invalid Date`, pluriel avec 1), débordement horizontal sur téléphone. Puis tape chaque bouton de chaque écran (iPhone SE, FR) et refait les contrôles |
| Tests jamais contre une vraie base | `scripts/verify.sh` : `env -i`, `.env.local` mis de côté, Supabase = faux serveur local | des lignes de test écrites en prod (incident Allpeak du 18 déc.) |
| Fusion seulement par `scripts/ship.sh` | refuse sans tampon `verify-ok` du code exact, PR pas à jour avec la branche de prod, tête ≠ HEAD | une fusion de code non vérifié |
| Prod refusée si le commit n'est pas passé par `ship.sh` | `scripts/vercel-build.sh` (`vercel.json` → `buildCommand`) : ligne `Filet-verifie: <arbre>` exigée et arbre construit = arbre vérifié | une fusion par le bouton GitHub ou à la main |
| Filet sans navigateur rejoué par Vercel | `scripts/vercel-build.sh` → `scripts/verify-fast.sh` dans un environnement vidé (`env -i`) | un build de prod qui n'aurait pas passé typage, lint, tests, migrations |
| Contrôle prod après mise en ligne | `tests/qa-smoke.mjs` (lecture seule), rappelé par `ship.sh` | une mise en ligne cassée qui passerait inaperçue |

Le tampon : `scripts/verify.sh` vert sur un arbre de travail propre écrit
l'identifiant de l'arbre git dans `.git/verify-ok`. Le hook et `ship.sh` le
lisent ; `ship.sh` le recopie dans le message du commit fusionné ; Vercel le
compare à l'arbre qu'il construit.

## Règles

0. **Jamais de tests avec les variables d'un environnement réel** (Vercel,
   `vercel env pull`, `.env.local`). Le filet parle au faux Supabase, point.
1. **Jamais** `git push --no-verify`, jamais de fusion vers la branche de prod
   par un autre chemin que `scripts/ship.sh` (ni bouton GitHub, ni
   `gh api .../merge` à la main).
2. Avant `ship.sh` : branche à jour avec la branche de prod, `scripts/verify.sh`
   vert **sur ce code exact** (le tampon le prouve), **go de Paul** pour la mise
   en prod. Migration Supabase : go explicite de Paul, appliquée avant ou après
   le déploiement selon ce que le code attend (le dire dans la PR).
3. **Données réalistes.** Le faux Supabase porte un utilisateur actif depuis un
   mois (cartes dans toutes les boîtes, une carte archivée, un texte de théâtre
   avec réplique d'appel, un discours). Un nouvel écran ou une nouvelle table
   ajoute ses données au faux Supabase dans la même PR.
4. **Invariant plutôt qu'exemple.** Une règle « jamais X » se teste sur tous
   les écrans ou tous les cas (comme le détecteur de texte brut), pas sur un seul.
5. **Défaut trouvé = test permanent.** Tout défaut signalé par Paul ou vu en
   prod reçoit un test qui échoue sans le correctif, dans la même PR que le
   correctif. Jamais un test supprimé, affaibli ou mis en liste d'exceptions
   pour passer. Exemple : « Voir les 1 passages » (19 déc.) → détecteur
   « pluriel avec 1 » dans le filet UI.
6. **Relecture indépendante.** Avant de demander le go de Paul, faire relire le
   diff par une session ou un sous-agent qui ne l'a pas écrit, avec la consigne
   de le casser (`/code-review` sur la PR). Les constats bloquants sont corrigés
   ou expliqués dans la PR.
7. **Après la mise en prod** : déploiement READY, `node tests/qa-smoke.mjs`
   (ou les mêmes URL via l'outil Vercel si le réseau de la session le bloque),
   pas d'erreur d'exécution nouvelle sur 10 min (`get_runtime_errors`). En cas
   d'échec, prévenir Paul tout de suite avec la cause et proposer le retour à
   la version précédente : **pas de retour arrière sans son go**.
8. Le compte rendu à Paul dit quels verrous ont tourné et ce qui n'a pas pu être
   vérifié (par ex. Safari iPhone), sans « ça devrait marcher ».

## Mettre au point

- Filet partiel pendant le travail (ne pose pas de tampon) :
  `E2E_ONLY=par-coeur E2E_NO_CLICK=1 bash scripts/verify.sh`.
- Le build du filet cuit l'URL du faux Supabase ; `verify.sh` efface `.next`
  à la fin pour qu'aucun `next start` ne serve cette version par erreur.

## Ce que le filet ne couvre pas

- **Pas de GitHub Actions ni de protection de branche** (même choix qu'Allpeak :
  zéro dépense GitHub). Les verrous sont la session (hook, `ship.sh`) et
  Vercel. Une session qui écrirait elle-même la ligne `Filet-verifie` sans
  lancer le filet passerait le contrôle du message ; Vercel rejoue quand même
  `verify-fast`, mais pas le filet UI, qui ne tourne qu'en session.
- Les écritures : le faux Supabase accepte les écritures sans les garder ; le
  filet vérifie que l'écran tient, pas que la donnée est bien enregistrée.
- Les réponses de l'IA (Claude) : non appelée pendant le filet.
- Les vraies règles RLS de Postgres (le faux Supabase ne les applique pas) :
  seule leur présence est contrôlée.
- Le comportement propre à Safari iPhone (pas de WebKit dans l'environnement de
  test), les notifications push réelles, l'installation PWA.
