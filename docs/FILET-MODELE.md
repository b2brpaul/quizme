# Modèle : poser le filet sur une nouvelle app

Le filet d'Allpeak, repris dans Keepla, ramené à ce qui se copie d'une app à
l'autre. À faire **dès le premier jour** d'une nouvelle app (ou au premier lot
pour une app existante), avant la première fonctionnalité.

## Les 7 pièces

| # | Pièce | Copier tel quel | À adapter |
|---|-------|-----------------|-----------|
| 1 | `.githooks/pre-push` | oui | rien |
| 2 | `scripts/session-setup.sh` + `.claude/settings.json` (SessionStart) | squelette | installation des dépendances de la stack |
| 3 | `scripts/verify-fast.sh` : tout ce qui tourne sans navigateur ni base | non | typage, lint (erreurs seulement), tests unitaires, contrôle des migrations |
| 4 | `scripts/verify.sh` : verify-fast + build + filet UI + tampon | fin du script (tampon) | build et serveur de la stack |
| 5 | Filet UI Playwright + faux backend local | structure | liste des écrans, données réalistes du faux backend |
| 6 | `scripts/ship.sh` : seule voie de fusion, écrit `Filet-verifie: <arbre>` | oui (`SHIP_REPO`) | rien |
| 7 | Build Vercel : refuse en prod un commit sans `Filet-verifie`, rejoue verify-fast dans `env -i` | étape 0 telle quelle | commande de build ; `vercel.json` → `buildCommand` |

Plus : `docs/FILET.md` (règles), `CLAUDE.md` (renvoi vers FILET.md), contrôle
prod en lecture seule (`qa-smoke`).

## Ce que le filet UI doit attraper (valable pour toute app)

- page en erreur (≥ 500) ou renvoi vers la connexion alors qu'on est connecté ;
- exception JavaScript, erreur console ;
- texte brut visible : `undefined`, `null`, `NaN`, `[object Object]`, date ISO,
  `{variable}` non traduite, `Invalid Date`, pluriel avec 1 ;
- débordement horizontal sur téléphone ;
- sur 2 tailles d'iPhone (375×667, 393×852) + ordinateur, dans chaque langue ;
- puis chaque bouton de chaque écran tapé, mêmes contrôles après la tape.

## Garde-fous base de données (Supabase)

- Les tests ne voient **jamais** une vraie base ni une vraie clé : faux serveur
  local, `env -i`, `.env.local` mis de côté. (Incident Allpeak du 18 déc. :
  pytest au build Vercel a écrit dans la base de prod.)
- Migrations numérotées sans trou ; **RLS activée sur chaque table créée** ;
  instruction destructive bloquée sans mention explicite
  (`scripts/check-migrations.mjs`, copiable tel quel).
- Migration en prod : go explicite du propriétaire, sauvegarde avant tout destructif.

## Règles qui vont avec

1. Jamais `--no-verify`, jamais de fusion hors `ship.sh`.
2. Défaut trouvé = test permanent, dans la même PR.
3. Données réalistes (vraies durées, vrais volumes, plusieurs profils).
4. Invariant plutôt qu'exemple.
5. Relecture indépendante (`/code-review`) avant de demander le go.
6. Après la prod : déploiement READY, smoke, erreurs d'exécution sur 10 min ;
   retour arrière seulement avec le go du propriétaire.
7. Compte rendu : quels verrous ont tourné, ce qui n'a pas pu être vérifié.

## Choix assumés

- Zéro GitHub Actions, zéro protection de branche payante : les verrous sont
  la session (hook, `ship.sh`) et le build Vercel.
- Limite connue : une session qui écrirait elle-même la ligne `Filet-verifie`
  passerait le contrôle ; Vercel rejoue quand même verify-fast.

## Mise en place sur une nouvelle app (ordre)

1. Copier les pièces 1, 2, 6, 7 et `check-migrations.mjs` ; adapter `SHIP_REPO`.
2. Écrire verify-fast avec ce que la stack offre (typage, lint, tests).
3. Écrire le faux backend avec un utilisateur réaliste, puis le filet UI.
4. Faire passer le filet au vert en corrigeant les vrais défauts trouvés (pas
   en affaiblissant les contrôles).
5. Brancher `buildCommand` sur Vercel ; vérifier un aperçu, puis fusionner la
   PR du filet **par `ship.sh`** (sinon la prod refusera ce commit).
