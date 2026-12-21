-- 0010: anonymize_leads robust gegen kaputte hist-Daten (ein Fehldatum darf den Lauf nie abbrechen)

create or replace function safe_date(s text) returns date
language plpgsql immutable set search_path = public as $$
begin
  if s is null or s !~ '^\d{4}-\d{2}-\d{2}$' then return null; end if;
  return s::date;
exception when others then return null;
end $$;
revoke execute on function safe_date(text) from public, anon, authenticated;

create or replace function anonymize_leads() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  create temp table _anon on commit drop as
    select l.team_id, l.id from leads l
    where l.data->>'st' in ('verloren', 'nerreicht', 'noshow')
      and coalesce((select max(public.safe_date(h->>'d')) from jsonb_array_elements(
            case when jsonb_typeof(l.data->'hist') = 'array' then l.data->'hist' else '[]'::jsonb end) h
            where jsonb_typeof(h) = 'object')::timestamptz, l.updated_at)
          < now() - interval '6 months'
      and l.data->>'anon' is distinct from 'true';
  delete from lead_notes ln using _anon a where ln.team_id = a.team_id and ln.lead = a.id;
  update leads l
     set data = l.data || '{"vn":null,"nn":null,"tel":null,"mail":null,"plz":null,"nt":null,"anon":true}'::jsonb
    from _anon a where l.team_id = a.team_id and l.id = a.id;
  get diagnostics n = row_count;
  drop table _anon;
  return n;
end $$;
revoke execute on function anonymize_leads() from public, anon, authenticated;
