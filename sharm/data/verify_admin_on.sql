-- Temporary admin for verify_admin.mjs. Always followed by verify_admin_off.sql.
update sharm.settings set value = value || '["e2e-admin@madmona-test.invalid"]'::jsonb where key = 'admin_emails' and not value ? 'e2e-admin@madmona-test.invalid';
