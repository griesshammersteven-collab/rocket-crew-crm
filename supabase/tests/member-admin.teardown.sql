-- Teardown für member-admin-Tests: entfernt Testteam (kaskadiert members/entries) und alle Test-Logins.
delete from teams where name = '__test member-admin';
delete from auth.users where email like '\_\_test\_%@example.com';
select (select count(*) from teams) as teams, (select count(*) from auth.users) as users;
