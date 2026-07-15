-- Story 17.W4.3: projects are archived by UPDATE. Browser roles must not be
-- able to bypass the DB/filesystem boundary with a direct cascade DELETE.
revoke delete on table public.marketing_projects from anon, authenticated;

-- Reserved for a future governed purge saga running behind the BFF.
grant delete on table public.marketing_projects to service_role;
