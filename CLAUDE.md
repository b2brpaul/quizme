# CLAUDE.md — Keepla

App pour apprendre par cœur (textes datés : théâtre, discours, oral) et réviser
des cartes (Mode Examens). Next.js 16 + Supabase + Claude Haiku, PWA sur
Vercel. Propriétaire produit : Paul (francophone, direct, attend un sparring
partner). Réponds-lui en français.

## Règles de travail (non négociables)

1. **Filet obligatoire : lis `docs/FILET.md` avant tout push.** `scripts/verify.sh`
   vert sur le code exact (hook `pre-push`, activé par `scripts/session-setup.sh`),
   fusion vers la branche de prod uniquement par `scripts/ship.sh`, jamais
   `--no-verify`. Vercel refuse en prod un commit qui n'est pas passé par `ship.sh`.
2. **Défaut trouvé = test permanent**, dans la même PR que le correctif.
3. **Mise en prod et migrations Supabase : go explicite de Paul.** Toute migration
   est versionnée (`supabase/migrations/NNN_nom.sql`), active la RLS sur chaque
   table créée, et signale toute instruction destructive (`-- filet:destructif-ok`).
   Aucune écriture destructive en prod sans sauvegarde et accord de Paul.
4. **Secrets** : jamais dans le dépôt, les logs, les captures ou les messages.
   Variables Vercel uniquement. Les tests ne voient jamais une vraie clé.
5. **Périmètre** : ne touche ni au design ni au wording hors demande. Pas de
   refactor opportuniste. Jamais « Dose » dans un texte visible (c'est « un Keep »).
6. **Dis-le quand tu bloques** : propose une option, continue sur le reste.

## Définition de « terminé »

`scripts/verify.sh` vert, aperçu Vercel vérifié, compte rendu court à Paul
(cause racine, correctif, verrous qui ont tourné, ce qui n'a pas pu être vérifié).
