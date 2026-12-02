# Ratefolio: project idea

Ratefolio is a social media journal for people who enjoy books, movies, television, and video games. It brings their ratings, reviews, collections, and friends’ recommendations into one application. Visitors browse the catalog and public profiles; signed-in users contribute media, keep personal lists, and discuss what they consume.

| Feature | Purpose | Backend and authentication |
| --- | --- | --- |
| Profiles | Share a bio, avatar, reviews, and public collections | `profiles` links to Supabase Auth; only the owner updates their profile |
| Media pages | Identify and discover books, movies, shows, and games | `media` stores title, type, year, creator, description, cover URL, and creator ID; public reads, authenticated creation, creator-only editing |
| Ratings | Record an opinion from 1 (worst) to 10 (best) | `reviews.rating` validates integers 1–10; user/media uniqueness prevents duplicate ratings; averages are derived |
| Reviews/posts | Explain an opinion | `reviews` stores an author, media, rating, body, and timestamps; authors edit/delete their review |
| Discussion and likes | React to other opinions | `comments` stores review replies; `review_likes` joins profiles and reviews; users create/remove their own contributions |
| Collections | Organize backlog, in-progress, completed, and custom lists | `lists` stores ownership/visibility; `list_items` joins lists and media; private collections are protected by server visibility checks |
| Following | Discover trusted recommendations | `follows` joins profiles to profiles; the authenticated feed selects reviews by followed accounts |

The frontend calls JSON REST endpoints asynchronously with `fetch`. The server validates requests with Zod and derives author IDs from verified sessions. The server uses parameterized PostgreSQL queries, checks ownership, and explicitly filters private collections. The database’s existing RLS policies remain unchanged, but this privileged server connection must enforce access itself. The app uses eight tables, many-to-one relationships (reviews to media/authors), and many-to-many relationships (lists to media, follows, and likes). Vercel publication remains outstanding under the local-only instruction.
