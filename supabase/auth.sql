-- Roles for SuaraPasien. Run AFTER creating the users in
-- Supabase → Authentication → Users → "Add user" (tick "Auto Confirm User").
--
-- approver = Komite Mutu: can draft, send and close cases, and import the 4-channel demo.
-- anyone else = staf: can submit complaints and see everything, but has no case buttons.
--
-- app_metadata can only be changed here (or by the service key), never by the user,
-- which is why the role lives there and not in user_metadata.

update auth.users
set raw_app_meta_data = raw_app_meta_data || '{"role": "approver"}'
where email = 'admin@mail.com';

-- Check:
select email, raw_app_meta_data->>'role' as role from auth.users;
