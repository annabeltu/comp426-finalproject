# Vercel deployment (manual, not performed)

1. Review and commit your local changes, then push to your team repository when ready.
2. Import into Vercel with the Next.js preset, Node 20.9+, `npm ci` install, and `npm run build`. Leave output-directory detection at the default.
3. Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, and the server-only DATABASE_URL pooler connection in Vercel. No service-role key is needed. Never prefix DATABASE_URL with NEXT_PUBLIC_.
4. Deploy, then configure Supabase Auth’s Site URL and allowed confirmation URLs for the Vercel origin. These are manual configuration steps; this implementation changes no remote settings.
5. Exercise the showcase walkthrough, including email confirmation and profile creation. Put the actual Vercel URL and team members’ names in your submission.

Never include `drizzle-kit push`, database resets, or migrations in install/build scripts.

## Verification limits

- Remote authenticated writes were not tested under the local-only instruction. Signup requires the existing profile trigger.
- Catalog and feed pagination run in PostgreSQL. Review/profile/list collections are currently unpaginated; add paging for larger datasets.
- The server database connection can bypass RLS; explicit backend ownership and private-list filtering are the authorization boundary. Do not expose database credentials.
- The local next dev command reported a dependency security advisory. Address the Next.js security update before publishing; the production build/start path was used for verification.
- Cover/avatar images use HTTPS URLs; file uploads and external catalog imports are outside this implementation.
- Browser automation timed out; desktop/mobile layout should be checked manually.
