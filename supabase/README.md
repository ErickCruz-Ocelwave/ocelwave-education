# Supabase configuration — Ocelwave Education

## Existing project: do not reset or repeat the first migrations

The existing Supabase project already has the identity, library and community schema applied. Do not reset the project, delete tables, or rerun these historical migration files:

- `migrations/20261227000000_identity_roles.sql`
- `migrations/20261227000001_library_resources.sql`
- `migrations/20261227000002_communities_profiles.sql`

Those files remain in the repository as the schema history. The original ZIP contained an outdated duplicate follow-notification block in the community migration; the corrected version was applied to the existing Supabase project. This historical SQL is not an instruction to run it again.

## Browser environment

The browser must use only:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLIC_PUBLISHABLE_KEY
```

The URL must be the project base URL, without `/rest/v1/`. Never place a `secret` or `service_role` key in a `VITE_` variable, browser bundle, repository or Vercel client environment.

Optional values:

```env
VITE_PRIVACY_CONTACT_EMAIL=
VITE_DONATION_URL=
```

Leave them empty until the owner provides a real public privacy email and a genuine HTTPS donation-provider link. `.env.local` is local and must not be replaced by the patch ZIP. Keep it out of Git.

## One new migration for the current project

Apply this migration as the first database step for this patch, before using the new application screens. Copy it to the exact path below and run it once:

`migrations/20261228000003_platform_operations.sql`

It adds:

- Append-only, versioned privacy and terms acceptance records, including a gate for existing accounts.
- A private avatar bucket with visibility-aware reads and per-user upload/update/delete permissions.
- A notification kind and database triggers for newly published learning resources, respecting each user's `new_resources` preference.
- Sponsor registry and resource-sponsor placement tables, with public disclosure only for active, date-valid sponsors on published resources.
- A database-side role change so resource management is restricted to `admin`.
- Admin-only member directory, role management and audited community-moderator assignments.
- Admin-only aggregate platform statistics.
- Database-side write rate limits for community posts, comments, reports and reactions.

The migration uses guarded creation/replacement for its own objects, but run it once and wait for the result. Do not click Run twice. If SQL Editor shows an error, stop and send the complete error before retrying; do not guess whether a partial execution completed.

## Confirm the new migration

After a successful run, execute this read-only verification query:

```sql
select
  to_regclass('public.legal_acceptances') as legal_acceptances,
  to_regclass('public.sponsors') as sponsors,
  to_regclass('public.resource_sponsors') as resource_sponsors,
  to_regprocedure('private.notify_resource_published()') as resource_notification_function,
  to_regprocedure('private.enforce_community_write_rate_limit()') as community_rate_limit_function;
```

Then verify the permission through the app: sign in as the founder and open `/admin/resources`. Supabase SQL Editor does not automatically impersonate the browser user, so the helper may return `false` from the SQL editor even when the founder's browser session is an administrator.

## Auth confirmation URLs

In **Authentication → URL Configuration**, set the Site URL for the eventual production domain and add the applicable callback URLs under Redirect URLs. During local testing, include the exact local Vite callback URL, for example `http://localhost:5173/auth/callback`. For testing from a phone, use the computer's Vite network address, not `localhost` on the phone.

Before deployment, add the final Vercel URL followed by `/auth/callback`. The production domain is not known yet, so do not enter a guessed URL.

## Storage and library operation

PDFs, previews, covers and community images are stored in Supabase Storage separately from PostgreSQL rows. Full resource files and previews should remain in their configured private buckets and be delivered through signed URLs. Storage allowance and bandwidth depend on the selected Supabase plan; inspect the project's current billing/usage page before publishing a large library.

The founder adds resources in `/admin/resources`. The four guides mentioned by the owner are not present in this workspace and must be uploaded through that admin page after this incremental patch has been tested. Verify each guide's license/source permissions before publication.

## Optional support and phone verification

Donations remain disabled until `VITE_DONATION_URL` contains a genuine provider URL using HTTPS. No payment details or payment credentials are stored by this app. Phone verification remains inactive until a provider for SMS or WhatsApp is selected and configured in Supabase Auth. Provider credentials must remain in the Supabase provider settings, never in frontend environment variables.
