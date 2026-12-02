# REST API reference

Base path `/api`. The frontend consumes this API asynchronously through `components/media/data.ts`. Request and response bodies are JSON, field names use snake_case, and authentication uses Supabase session cookies. Public reads do not require login; private operations return 401 when signed out. Protected writes derive user_id/created_by/follower_id from the session.

Success is HTTP 200. Errors have `{ "error": "message", "details": ... }` and use 400 for invalid input, 401 for missing authentication, 403 for ownership denial, 404 for missing/inaccessible records, 409 for duplicates, and 503 for service/database failures. Unknown paths return 404. Private list reads intentionally return 404 for entries the viewer cannot access. Zod validation details include fieldErrors/formErrors.

## Resource shapes

- **Media**: id number, type book|movie|tv|game, title string, release_year number|null, creator string|null, cover_url string|null, description string|null, created_by uuid|null, created_at ISO timestamp. GET adds average_rating number|null and review_count number.
- **Profile**: id uuid, username string, bio string|null, avatar_url string|null, created_at ISO timestamp.
- **Review**: id number, user_id uuid, media_id number, rating integer 1–10, body string|null, created_at and updated_at ISO timestamps. GET collections also include media, profiles (id/username/avatar_url), review_likes (user_id array), and comments (with author profiles).
- **List**: id number, user_id uuid, name string, description string|null, is_public boolean, kind custom|backlog|in_progress|completed, created_at timestamp. GET includes list_items with media objects.
- **List item**: list_id number, media_id number, position number|null, added_at timestamp.
- **Follow**: follower_id uuid, following_id uuid, created_at timestamp.
- **Like**: user_id uuid, review_id number, created_at timestamp.
- **Comment**: id number, review_id number, user_id uuid, body string, created_at timestamp.

No GET or DELETE needs a body except list-item/follow DELETE, as indicated below. PUT endpoints take complete editable objects, not arbitrary partial fields. Unknown input fields are stripped; caller-supplied author IDs are ignored.

## Endpoints

| Method and path | Access | Input | Response / purpose |
| --- | --- | --- | --- |
| GET /api/session | Public | None | `{id,email}` or null; current session |
| GET /api/media | Public | Query q, type, sort, page | Media array, 24 per page |
| GET /api/media/:id | Public | None | One Media with average and count |
| POST /api/media | Login | MediaInput below | New Media; duplicate error includes details.id for linking to existing media |
| PUT /api/media/:id | Creator | MediaInput | Updated Media |
| GET /api/media/:id/reviews | Public | None | Review array with authors, likes, comments; newest first |
| POST /api/media/:id/reviews | Login | ReviewInput | New Review; duplicate user/media returns 409 |
| PUT /api/reviews/:id | Author | ReviewInput | Updated Review, updated_at refreshed |
| DELETE /api/reviews/:id | Author | None | `{success:true}` |
| PUT /api/reviews/:id/like | Login | None | Like array; repeat requests are idempotent and may return [] |
| DELETE /api/reviews/:id/like | Login | None | `{success:true}`; removes caller’s like only |
| GET /api/reviews/:id/comments | Public | None | Comment array with profiles; oldest first |
| POST /api/reviews/:id/comments | Login | `{body:string}` | New Comment |
| PUT /api/comments/:id | Author | `{body:string}` | Updated Comment; server checks authorship |
| DELETE /api/comments/:id | Author | None | `{success:true}` |
| GET /api/profile | Login | None | Caller’s Profile |
| PUT /api/profile | Owner | `{username,bio,avatar_url}` | Updated Profile |
| GET /api/users | Public | Query q (username substring) | Up to 50 Profiles, username order |
| GET /api/users/:username | Public | None | Profile with exact username |
| GET /api/profiles/:uuid | Public | None | Profile plus followers, following counts, is_following boolean |
| GET /api/profiles/:uuid/reviews | Public | None | Review array with nested media/authors/likes/comments |
| PUT /api/follows | Login | `{following_id:uuid}` | Follow array; repeat requests are idempotent and may return [] |
| DELETE /api/follows | Login | `{following_id:uuid}` | `{success:true}` |
| GET /api/feed | Login | Query page, default 1 | Reviews by followed accounts, newest first, 25 per page |
| GET /api/lists | Login, or public with user_id | Query user_id (defaults to caller) | Lists with nested items/media; private lists filtered by server visibility checks |
| GET /api/lists/:id | Public/owner | None | One visible List with items/media |
| POST /api/lists | Login | ListInput | New List |
| PUT /api/lists/:id | Owner | ListInput | Updated List; supports privacy changes |
| DELETE /api/lists/:id | Owner, custom only | None | `{success:true}`; standard lists cannot be deleted |
| PUT /api/lists/:id/items | Owner | `{media_id:number,position?:number|null}` | Upserted List item; position is nonnegative integer |
| DELETE /api/lists/:id/items | Owner | `{media_id:number}` | `{success:true}` |

The retired starter route `/api/trpc/:procedure` returns 410 and is not used by the application.

## Inputs and examples

MediaInput requires type, title (1–200 characters), release_year (0–2200 or null), creator (up to 200), cover_url (HTTPS URL or empty string), description (up to 10,000). The create form supplies all these fields.

```json
{
  "type": "book",
  "title": "Dune",
  "release_year": 1965,
  "creator": "Frank Herbert",
  "cover_url": "",
  "description": "A science fiction novel set on the desert planet Arrakis."
}
```

Duplicate checking is case-insensitive by type/title, intentionally stricter than the database’s year-aware identity. A 409 duplicate-media response contains `{ "error": "...", "details": { "id": 42 } }` so the form links to `/media/42`.

ReviewInput requires rating (integer 1–10, higher is better) and body (null or up to 10,000 characters):

```json
{ "rating": 9, "body": "An unforgettable world, with a lot to think about." }
```

Comment body is trimmed and must contain 1–2,000 characters. Username is 3–30 letters/numbers/underscores; bio is at most 2,000 characters; avatar_url is HTTPS or empty string.

```json
{ "username": "booklover", "bio": "Books, films, and a very long backlog.", "avatar_url": "" }
```

ListInput requires name (1–100 characters); description defaults to empty (max 2,000), is_public defaults to true, kind defaults to custom:

```json
{ "name": "Rainy-day favorites", "description": "Stories to return to.", "is_public": false, "kind": "custom" }
```

Example asynchronous client use:

```ts
const response = await fetch('/api/media?q=dune&type=book&sort=rating&page=1');
const media = await response.json();
if (!response.ok) throw new Error(media.error);
```

Catalog sort is newest (default), title, or rating. Search uses case-insensitive literal title matching. Pages start at 1. The backend calculates averages/counts in PostgreSQL and applies LIMIT/OFFSET after filtering/sorting. Catalog pages have 24 rows and following-feed pages have 25. Profile/media review collections and visible lists are currently unpaginated and are suitable for a course-scale dataset; add paging for a larger deployment.

Signup/login/logout call Supabase Auth through its supported browser client. Signup sends username metadata; the existing database trigger creates profiles. Data endpoints use a server-only PostgreSQL connection because the existing Data API roles lack grants. Authorization is enforced explicitly in every sensitive query; no service-role key is used, and DATABASE_URL must never be exposed to the client.
