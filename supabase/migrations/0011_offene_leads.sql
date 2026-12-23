-- 0011: anonymize_leads erfasst auch liegen gebliebene offene Leads. Bisher liefen nur verloren, nerreicht und noshow ab.
-- Frist 6 Monate ohne Aktivität, entschieden am 23.12.2026.
-- Offene Leads zählen erst als liegen geblieben, wenn sich nirgends mehr etwas tat: Phase, Erledigt-Haken, Termin, Notiz.
-- updated_at hilft dafür nicht, die App schreibt es beim Speichern nicht fort.
-- Gewonnene Leads bleiben wie bisher außen vor, sie werden bei der Übergabe geleert.
create or replace function anonymize_leads() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  create temp table _anon on commit drop as
    select x.team_id, x.id from (
      select l.team_id, l.id, l.data, coalesce(l.data->>'st', 'anfrage') as st,
        coalesce((select max(public.safe_date(h->>'d')) from jsonb_array_elements(
          case when jsonb_typeof(l.data->'hist') = 'array' then l.data->'hist' else '[]'::jsonb end) h
          where jsonb_typeof(h) = 'object')::timestamptz, l.updated_at) as phase
      from leads l
    ) x
    where x.data->>'anon' is distinct from 'true'
      and x.st <> 'gewonnen'
      and x.phase < now() - interval '6 months'
      and (x.st in ('verloren', 'nerreicht', 'noshow') -- unverändert gegenüber 0010
        or coalesce(greatest(                          -- greatest überspringt leere Werte
             public.safe_date(x.data->>'ack'), public.safe_date(x.data->>'td'),
             (select max(ln.d) from lead_notes ln where ln.team_id = x.team_id and ln.lead = x.id)
           )::timestamptz < now() - interval '6 months', true));
  delete from lead_notes ln using _anon a where ln.team_id = a.team_id and ln.lead = a.id;
  update leads l
     set data = l.data || '{"vn":null,"nn":null,"tel":null,"mail":null,"plz":null,"nt":null,"anon":true}'::jsonb
    from _anon a where l.team_id = a.team_id and l.id = a.id;
  get diagnostics n = row_count;
  drop table _anon;
  return n;
end $$;
revoke execute on function anonymize_leads() from public, anon, authenticated;
