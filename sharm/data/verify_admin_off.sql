-- Removes the temporary admin and everything verify_admin.mjs left behind.
begin;
update sharm.settings set value = value - 'e2e-admin@madmona-test.invalid' where key = 'admin_emails';
delete from sharm.admin_push where email like 'e2e-%@madmona-test.invalid';
delete from sharm.visits where device like 'e2e-test-%';
commit;
select 'admins now: ' || value::text as v from sharm.settings where key = 'admin_emails';
