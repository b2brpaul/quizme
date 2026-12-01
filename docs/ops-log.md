# QuizMe — Ops log

Journal des opérations post-déploiement (tenu par l'agent, aucune donnée sensible).

## 2026-12-01

- **Cron push débloqué** : le middleware redirigeait /api/* vers /login (PR #21), et la variable SUPABASE_SERVICE_ROLE_KEY a été remplacée dans Vercel par Paul après réponse "permission denied" de la RPC cron_push_targets. Le grant SQL est vérifié `true` (has_function_privilege service_role → execute).
- Ce commit est un déclencheur de redéploiement : aucune modification du code applicatif.
