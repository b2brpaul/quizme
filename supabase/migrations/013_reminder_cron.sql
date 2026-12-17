-- 013 — Déclencheur horaire du rappel (pg_cron + pg_net, gratuits)
-- Apply AFTER the code of migration 012 is live: the old route sends to
-- everyone on each call. Calls the cron route every hour at :00 with a
-- secret kept in Supabase Vault ('reminder_cron_secret'), which must
-- equal the REMINDER_CRON_SECRET env var on Vercel. Create the secret once:
--   select vault.create_secret('<value>', 'reminder_cron_secret');

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule(jobid) from cron.job where jobname = 'keepla-reminders';

select cron.schedule(
  'keepla-reminders',
  '0 * * * *',
  $$
  select net.http_get(
    url := 'https://quizme-peach.vercel.app/api/cron/push-reminders',
    headers := jsonb_build_object(
      'Authorization',
      'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'reminder_cron_secret')
    ),
    timeout_milliseconds := 30000
  );
  $$
);
