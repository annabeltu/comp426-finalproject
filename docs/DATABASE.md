# Database schema

The existing Supabase PostgreSQL database is the runtime source of truth. `server/db/schema.ts` now includes the introspected table definitions, identity columns, indexes, constraints, and RLS policies. Drizzle is configured for explicit schema synchronization using DATABASE_URL. The verified `npx drizzle-kit push` reported no changes needed. JSON numeric IDs represent PostgreSQL bigint identifiers and must stay within JavaScript’s safe integer range.

`media_type = book | movie | tv | game`. `list_kind = custom | backlog | in_progress | completed`. Times are timestamps with time zone (`timestamptz`). Creation timestamps default to now.

| Table | Columns and types | Keys / constraints |
| --- | --- | --- |
| profiles | id uuid; username text; bio text; avatar_url text; created_at timestamptz | PK id; FK id → auth.users.id; username unique |
| media | id bigint; type media_type; title text; release_year integer; creator text; cover_url text; description text; created_by uuid; created_at timestamptz | PK id; FK created_by → profiles.id; identity uniqueness: type, lower(title), COALESCE(release_year, 0) |
| reviews | id bigint; user_id uuid; media_id bigint; rating smallint; body text; created_at timestamptz; updated_at timestamptz | PK id; FKs to profiles.id and media.id; UNIQUE(user_id,media_id); CHECK rating BETWEEN 1 AND 10 |
| lists | id bigint; user_id uuid; name text; description text; is_public boolean; kind list_kind; created_at timestamptz | PK id; FK user_id → profiles.id; one non-custom list per user/kind |
| list_items | list_id bigint; media_id bigint; position integer; added_at timestamptz | Composite PK(list_id,media_id); FKs to lists.id and media.id |
| follows | follower_id uuid; following_id uuid; created_at timestamptz | Composite PK(follower_id,following_id); both FKs to profiles.id; no self-follow |
| review_likes | user_id uuid; review_id bigint; created_at timestamptz | Composite PK(user_id,review_id); FKs to profiles.id and reviews.id |
| comments | id bigint; review_id bigint; user_id uuid; body text; created_at timestamptz | PK id; FKs to reviews.id and profiles.id |

Optional fields include bio/avatar, creator/year/cover/description, review body, list description, and item position. The API accepts empty optional text and null year/review body. Text lengths are validated by the API.

`media_stats` is an existing view with media_id, avg_rating, and review_count. The API computes the same concepts from related reviews and exposes average_rating and review_count. Unrated media have null average and zero count.

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : identifies
    PROFILES ||--o{ MEDIA : creates
    PROFILES ||--o{ REVIEWS : writes
    MEDIA ||--o{ REVIEWS : receives
    PROFILES ||--o{ LISTS : owns
    LISTS ||--o{ LIST_ITEMS : contains
    MEDIA ||--o{ LIST_ITEMS : appears_in
    PROFILES ||--o{ FOLLOWS : follower
    PROFILES ||--o{ FOLLOWS : following
    PROFILES ||--o{ REVIEW_LIKES : gives
    REVIEWS ||--o{ REVIEW_LIKES : receives
    PROFILES ||--o{ COMMENTS : writes
    REVIEWS ||--o{ COMMENTS : contains
```

Many-to-one: reviews → profiles/media, lists → profiles, comments → reviews/profiles. Many-to-many: lists ↔ media through list_items, profiles ↔ profiles through follows, profiles ↔ reviews through review_likes.

## Authentication and RLS

Supabase Auth owns credentials in auth.users; the application never stores passwords. Signup sends username in auth metadata. The existing signup trigger must create the profile; this was not exercised by creating a remote account. If the existing trigger generates a username, users can edit it under Settings after confirmation.

The existing RLS policies allow public reads of profiles, media, reviews, follows, likes, and comments. They restrict private lists/items to their owners. However, read-only integration testing found the Supabase Data API role lacks table grants (`permission denied for table media`). No grants or policies were changed.

The application therefore uses the existing server-only PostgreSQL connection and verified Supabase Auth identity. That connection can bypass RLS, so the backend itself is responsible for access control: private-list reads include `(is_public = true OR user_id = current_user_id)`; edits/deletes check ownership; write statements also constrain owner IDs; follows/likes derive the current user; list-item changes require ownership of the parent list. No database credentials are shipped to the browser. Values are bound parameters and dynamic identifiers are restricted to fixed table/column choices.

The existing database does not have a comment UPDATE policy for Data API users. This does not block the server backend: author-only comment editing is protected by explicit server checks. No policy change is needed for this application.

Drizzle synchronization is limited to the eight public application tables. Supabase-managed schemas, signup triggers, grants, and aggregate views remain managed separately. The auth.users reference uses Drizzle’s Supabase helper. Review changes with `npx drizzle-kit push --explain` before applying a future push; do not add schema synchronization to app startup or deployment builds.
