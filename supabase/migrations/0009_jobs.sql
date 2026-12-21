-- 0009: Wachhalten (ping) und Löschfrist (anonymize_leads, täglich 03:00 per pg_cron)

create or replace function ping() returns int
language sql stable security invoker set search_path = public as $$ select 1 $$; -- invoker: braucht keine Rechte, vermeidet Linter-Warnung
revoke execute on function ping() from public;
grant execute on function ping() to anon, authenticated;

-- Verloren / nicht erreicht / no_show und letzte Aktivität > 6 Monate: Kontaktdaten und Notizen weg,
-- Stufe, Quelle, Verlauf, Beträge bleiben. Letzte Aktivität = jüngstes hist[].d, sonst updated_at.
create or replace function anonymize_leads() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  create temp table _anon on commit drop as
    select l.team_id, l.id from leads l
    where l.data->>'st' in ('verloren', 'nerreicht', 'noshow')
      and coalesce((select max(h->>'d') from jsonb_array_elements(
            case when jsonb_typeof(l.data->'hist') = 'array' then l.data->'hist' else '[]'::jsonb end) h
            where h->>'d' ~ '^\d{4}-\d{2}-\d{2}')::date::timestamptz, l.updated_at)
          < now() - interval '6 months'
      and coalesce((l.data->>'anon')::boolean, false) = false;
  delete from lead_notes ln using _anon a where ln.team_id = a.team_id and ln.lead = a.id;
  update leads l
     set data = l.data || '{"vn":null,"nn":null,"tel":null,"mail":null,"plz":null,"nt":null,"anon":true}'::jsonb
    from _anon a where l.team_id = a.team_id and l.id = a.id;
  get diagnostics n = row_count;
  drop table _anon;
  return n;
end $$;
revoke execute on function anonymize_leads() from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.unschedule(jobid) from cron.job where jobname = 'anonymize_leads';
select cron.schedule('anonymize_leads', '0 3 * * *', $$select public.anonymize_leads()$$);
