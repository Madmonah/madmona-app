-- Removes every row made by e2e_live.mjs (temporary accounts end in @madmona-test.invalid, the test customer
-- phone starts with +7900555). Safe to run when there is nothing to remove.
begin;
create temp table _p on commit drop as select id from sharm.providers where owner_email like 'e2e-%@madmona-test.invalid';
create temp table _u on commit drop as select id from sharm.users where phone like '+7900555%';
create temp table _o on commit drop as select id from sharm.orders where provider_id in (select id from _p) or customer_id in (select id from _u);
create temp table _r on commit drop as select id from sharm.rides where driver_id in (select id from _p) or customer_id in (select id from _u) or order_id in (select id from _o);
delete from sharm.commission_ledger where provider_id in (select id from _p) or order_id in (select id from _o) or ride_id in (select id from _r);
update sharm.orders set ride_id = null where id in (select id from _o);
delete from sharm.rides where id in (select id from _r);
delete from sharm.orders where id in (select id from _o);
delete from sharm.translation_queue where table_name = 'providers' and row_key in (select id::text from _p);
delete from sharm.providers where id in (select id from _p);
delete from sharm.users where id in (select id from _u);
delete from sharm.customer_push where phone like '+7900555%';
update sharm.providers set referred_by = null, referred_at = null where referred_by in (select id from sharm.referrers where phone like '+7900555%');
update sharm.users set referred_by = null, referred_at = null where referred_by in (select id from sharm.referrers where phone like '+7900555%');
delete from sharm.referral_earnings where referrer_id in (select id from sharm.referrers where phone like '+7900555%');
delete from sharm.referrers where phone like '+7900555%';
delete from sharm.visits where device like 'e2e-test-%';
commit;
