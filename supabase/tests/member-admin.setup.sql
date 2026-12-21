-- Setup für tests/member-admin.test.js (über execute_sql). Passwort aller Test-Logins: Testpass-123
-- Struktur: L (Wurzel-Leader) -> P1 (Partner), L -> G (Unter-Leader). Stufe S1.
create temp table ids (k text primary key, uid uuid not null);
insert into ids values ('L','00000000-0000-0000-0000-0000000000a1'),('P1','00000000-0000-0000-0000-0000000000a2'),('G','00000000-0000-0000-0000-0000000000a3');

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new, email_change_token_current, reauthentication_token, phone_change, phone_change_token)
  select '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated',
    '__test_' || lower(k) || '@example.com', crypt('Testpass-123', gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '', '', '', '', ''
  from ids;
insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
  select gen_random_uuid(), uid, uid::text, 'email',
    jsonb_build_object('sub', uid::text, 'email', '__test_' || lower(k) || '@example.com', 'email_verified', true), now(), now(), now()
  from ids;

insert into teams (id, name) values ('00000000-0000-0000-0000-00000000bbbb', '__test member-admin');
insert into stufen (team_id, id, ord, name) values ('00000000-0000-0000-0000-00000000bbbb', 'S1', 1, 'Stufe 1');
insert into members (team_id, id, user_id, name, fk, role)
  select '00000000-0000-0000-0000-00000000bbbb', k, uid, 'Name ' || k,
         case k when 'L' then null else 'L' end, case k when 'P1' then 'partner' else 'leader' end
  from ids order by k = 'L' desc;
