import { createSupabaseServerClient } from "@/utils/supabase/clients/server";
import { db } from "@/server/db";
import { z, ZodError } from "zod";
const id = z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const uuid = z.string().uuid();
const imageUrl = z.union([
  z
    .string()
    .url()
    .refine((v) => v.startsWith("https://"), "Use an HTTPS image URL"),
  z.literal(""),
]);
const mediaInput = z.object({
  type: z.enum(["book", "movie", "tv", "game"]),
  title: z.string().trim().min(1).max(200),
  release_year: z.number().int().min(0).max(2200).nullable(),
  creator: z.string().trim().max(200),
  cover_url: imageUrl,
  description: z.string().trim().max(10000),
});
const reviewInput = z.object({
  rating: z.number().int().min(1).max(10),
  body: z.string().trim().max(10000).nullable(),
});
const commentInput = z.object({ body: z.string().trim().min(1).max(2000) });
const listInput = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(2000).default(""),
  is_public: z.boolean().default(true),
  kind: z
    .enum(["custom", "backlog", "in_progress", "completed"])
    .default("custom"),
});
class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}
// Fixed SQL fragments only: all request data is passed as query parameters.
const mediaSelect = db`select m.*, s.average_rating, coalesce(s.review_count,0)::int as review_count from media m left join (select media_id,avg(rating)::float as average_rating,count(*)::int as review_count from reviews group by media_id) s on s.media_id=m.id`;
const reviewSelect = db`select r.*,to_jsonb(m) as media,jsonb_build_object('id',p.id,'username',p.username,'avatar_url',p.avatar_url) as profiles,
 coalesce((select jsonb_agg(jsonb_build_object('user_id',l.user_id)) from review_likes l where l.review_id=r.id),'[]'::jsonb) as review_likes,
 coalesce((select jsonb_agg(to_jsonb(c)||jsonb_build_object('profiles',jsonb_build_object('id',cp.id,'username',cp.username)) order by c.created_at) from comments c join profiles cp on cp.id=c.user_id where c.review_id=r.id),'[]'::jsonb) as comments
 from reviews r join profiles p on p.id=r.user_id join media m on m.id=r.media_id`;
const listSelect = db`select l.*,coalesce((select jsonb_agg(to_jsonb(i)||jsonb_build_object('media',to_jsonb(m)) order by i.position nulls last,i.added_at) from list_items i join media m on m.id=i.media_id where i.list_id=l.id),'[]'::jsonb) as list_items from lists l`;
// postgres.js returns bigint as strings; API IDs are bounded safe JSON numbers.
function normalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalize);
  if (value instanceof Date) return value.toISOString();
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [
        k,
        (k === "id" ||
          k === "media_id" ||
          k === "review_id" ||
          k === "list_id") &&
        typeof v === "string" &&
        /^\d+$/.test(v)
          ? Number(v)
          : normalize(v),
      ]),
    );
  return value;
}
const json = (value: unknown) =>
  Response.json(normalize(value), { headers: { "Cache-Control": "no-store" } });
const one = (rows: Record<string, unknown>[]) => {
  if (!rows.length) throw new HttpError(404, "Entry not found.");
  return rows[0];
};
async function handle(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  try {
    const parts = (await context.params).path;
    const [resource, key, action] = parts;
    const method = request.method;
    const url = new URL(request.url);
    if (parts.length > 3) throw new HttpError(404, "Endpoint not found.");
    const auth = await createSupabaseServerClient();
    const { data } = await auth.auth.getUser();
    const user = data.user;
    const userId = user?.id ?? null;
    if (method !== "GET" && !user)
      throw new HttpError(401, "Please log in to continue.");
    const body = async () => {
      try {
        return await request.json();
      } catch {
        throw new HttpError(400, "Invalid JSON request body.");
      }
    };
    const owns = async (
      table: "media" | "reviews" | "comments" | "lists",
      n: number,
    ) => {
      // Table and column identifiers are selected from code, never from caller input.
      const column = table === "media" ? "created_by" : "user_id";
      const row = one(
        await db`select ${db(column)} as owner from ${db(table)} where id=${n}`,
      );
      if (row.owner !== userId)
        throw new HttpError(403, "Only the owner can change this entry.");
    };
    if (resource === "session" && !key && method === "GET")
      return json(user ? { id: user.id, email: user.email } : null);
    if (resource === "media") {
      if (!key && method === "GET") {
        const page = z.coerce
          .number()
          .int()
          .min(1)
          .max(10000)
          .parse(url.searchParams.get("page") || 1);
        const sort = z
          .enum(["newest", "title", "rating"])
          .parse(url.searchParams.get("sort") || "newest");
        const type = z
          .enum(["", "book", "movie", "tv", "game"])
          .parse(url.searchParams.get("type") || "");
        const q = (url.searchParams.get("q") || "").trim().slice(0, 200);
        const filter = db`where (${q}='' or strpos(lower(m.title),lower(${q}))>0) and (${type}='' or m.type::text=${type})`;
        const order =
          sort === "title"
            ? db`m.title asc,m.id asc`
            : sort === "rating"
              ? db`s.average_rating desc nulls last,m.id asc`
              : db`m.created_at desc,m.id desc`;
        const rows =
          await db`${mediaSelect} ${filter} order by ${order} limit 24 offset ${(page - 1) * 24}`;
        return json(rows);
      }
      if (!key && method === "POST") {
        const v = mediaInput.parse(await body());
        const existing =
          await db`select id from media where type=${v.type} and lower(title)=lower(${v.title}) limit 1`;
        if (existing.length)
          throw new HttpError(
            409,
            "A media page with this title and type already exists.",
            { id: Number(existing[0].id) },
          );
        return json(
          one(
            await db`insert into media ${db({ ...v, created_by: userId })} returning *`,
          ),
        );
      }
      if (key && !action && method === "GET")
        return json(one(await db`${mediaSelect} where m.id=${id.parse(key)}`));
      if (key && !action && method === "PUT") {
        const n = id.parse(key);
        const v = mediaInput.parse(await body());
        await owns("media", n);
        return json(
          one(
            await db`update media set ${db(v)} where id=${n} and created_by=${userId} returning *`,
          ),
        );
      }
      if (key && action === "reviews" && method === "GET")
        return json(
          await db`${reviewSelect} where r.media_id=${id.parse(key)} order by r.created_at desc,r.id desc`,
        );
      if (key && action === "reviews" && method === "POST") {
        const n = id.parse(key);
        const v = reviewInput.parse(await body());
        return json(
          one(
            await db`insert into reviews ${db({ ...v, user_id: userId, media_id: n })} returning *`,
          ),
        );
      }
    }
    if (resource === "reviews" && key) {
      const n = id.parse(key);
      if (!action && (method === "PUT" || method === "DELETE")) {
        await owns("reviews", n);
        if (method === "PUT") {
          const v = reviewInput.parse(await body());
          return json(
            one(
              await db`update reviews set ${db({ ...v, updated_at: new Date() })} where id=${n} and user_id=${userId} returning *`,
            ),
          );
        }
        await db`delete from reviews where id=${n} and user_id=${userId}`;
        return json({ success: true });
      }
      if (action === "like" && method === "PUT")
        return json(
          await db`insert into review_likes (review_id,user_id) values (${n},${userId}) on conflict do nothing returning *`,
        );
      if (action === "like" && method === "DELETE") {
        await db`delete from review_likes where review_id=${n} and user_id=${userId}`;
        return json({ success: true });
      }
      if (action === "comments" && method === "GET")
        return json(
          await db`select c.*,jsonb_build_object('id',p.id,'username',p.username) as profiles from comments c join profiles p on p.id=c.user_id where c.review_id=${n} order by c.created_at,c.id`,
        );
      if (action === "comments" && method === "POST") {
        const v = commentInput.parse(await body());
        return json(
          one(
            await db`insert into comments ${db({ ...v, user_id: userId, review_id: n })} returning *`,
          ),
        );
      }
    }
    if (
      resource === "comments" &&
      key &&
      !action &&
      (method === "PUT" || method === "DELETE")
    ) {
      const n = id.parse(key);
      await owns("comments", n);
      if (method === "PUT") {
        const v = commentInput.parse(await body());
        return json(
          one(
            await db`update comments set body=${v.body} where id=${n} and user_id=${userId} returning *`,
          ),
        );
      }
      await db`delete from comments where id=${n} and user_id=${userId}`;
      return json({ success: true });
    }
    if (resource === "profile" && !key) {
      if (!user) throw new HttpError(401, "Please log in.");
      if (method === "GET")
        return json(one(await db`select * from profiles where id=${userId}`));
      if (method === "PUT") {
        const v = z
          .object({
            username: z
              .string()
              .trim()
              .min(3)
              .max(30)
              .regex(/^[a-zA-Z0-9_]+$/),
            bio: z.string().trim().max(2000),
            avatar_url: imageUrl,
          })
          .parse(await body());
        return json(
          one(
            await db`update profiles set ${db(v)} where id=${userId} returning *`,
          ),
        );
      }
    }
    if (resource === "users" && !action && method === "GET") {
      if (key)
        return json(
          one(await db`select * from profiles where username=${key}`),
        );
      const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
      return json(
        await db`select * from profiles where strpos(lower(username),lower(${q}))>0 order by username limit 50`,
      );
    }
    if (resource === "profiles" && key && method === "GET") {
      const n = uuid.parse(key);
      if (action === "reviews")
        return json(
          await db`${reviewSelect} where r.user_id=${n} order by r.created_at desc,r.id desc`,
        );
      if (!action)
        return json(
          one(
            await db`select p.*,(select count(*)::int from follows f where f.following_id=p.id) as followers,(select count(*)::int from follows f where f.follower_id=p.id) as following,exists(select 1 from follows f where f.follower_id=${userId} and f.following_id=p.id) as is_following from profiles p where p.id=${n}`,
          ),
        );
    }
    if (
      resource === "follows" &&
      !key &&
      (method === "PUT" || method === "DELETE")
    ) {
      const n = z
        .object({ following_id: uuid })
        .parse(await body()).following_id;
      if (n === userId) throw new HttpError(400, "You cannot follow yourself.");
      if (method === "PUT")
        return json(
          await db`insert into follows (follower_id,following_id) values (${userId},${n}) on conflict do nothing returning *`,
        );
      await db`delete from follows where follower_id=${userId} and following_id=${n}`;
      return json({ success: true });
    }
    if (resource === "feed" && !key && method === "GET") {
      if (!user) throw new HttpError(401, "Please log in to see your feed.");
      const page = z.coerce
        .number()
        .int()
        .min(1)
        .max(10000)
        .parse(url.searchParams.get("page") || 1);
      return json(
        await db`${reviewSelect} where exists(select 1 from follows f where f.follower_id=${userId} and f.following_id=r.user_id) order by r.created_at desc,r.id desc limit 25 offset ${(page - 1) * 25}`,
      );
    }
    if (resource === "lists") {
      if (!key && method === "GET") {
        const owner = url.searchParams.get("user_id") || userId;
        if (!owner) throw new HttpError(401, "Please log in.");
        const n = uuid.parse(owner);
        return json(
          await db`${listSelect} where l.user_id=${n} and (l.is_public=true or l.user_id=${userId}) order by l.created_at,l.id`,
        );
      }
      if (!key && method === "POST") {
        const v = listInput.parse(await body());
        return json(
          one(
            await db`insert into lists ${db({ ...v, user_id: userId })} returning *`,
          ),
        );
      }
      if (key) {
        const n = id.parse(key);
        if (!action && method === "GET")
          return json(
            one(
              await db`${listSelect} where l.id=${n} and (l.is_public=true or l.user_id=${userId})`,
            ),
          );
        if (method !== "GET") await owns("lists", n);
        if (!action && method === "PUT") {
          const v = listInput.parse(await body());
          return json(
            one(
              await db`update lists set ${db(v)} where id=${n} and user_id=${userId} returning *`,
            ),
          );
        }
        if (!action && method === "DELETE") {
          const row = one(await db`select kind from lists where id=${n}`);
          if (row.kind !== "custom")
            throw new HttpError(400, "Only custom lists can be deleted.");
          await db`delete from lists where id=${n} and user_id=${userId} and kind='custom'`;
          return json({ success: true });
        }
        if (action === "items" && method === "PUT") {
          const v = z
            .object({
              media_id: id,
              position: z.number().int().nonnegative().nullable().optional(),
            })
            .parse(await body());
          return json(
            one(
              await db`insert into list_items (list_id,media_id,position) values (${n},${v.media_id},${v.position ?? null}) on conflict (list_id,media_id) do update set position=excluded.position returning *`,
            ),
          );
        }
        if (action === "items" && method === "DELETE") {
          const v = z.object({ media_id: id }).parse(await body());
          await db`delete from list_items where list_id=${n} and media_id=${v.media_id}`;
          return json({ success: true });
        }
      }
    }
    throw new HttpError(404, "API endpoint not found.");
  } catch (error) {
    if (error instanceof ZodError)
      return Response.json(
        { error: "Please check your input.", details: error.flatten() },
        { status: 400 },
      );
    if (error instanceof HttpError)
      return Response.json(
        { error: error.message, details: error.details },
        { status: error.status },
      );
    const code = (error as { code?: string }).code;
    if (code === "23505")
      return Response.json(
        {
          error:
            "This entry already exists. Use the existing page or edit your review.",
        },
        { status: 409 },
      );
    if (code === "23503")
      return Response.json(
        { error: "The referenced entry does not exist." },
        { status: 400 },
      );
    if (code === "23514" || code === "22P02")
      return Response.json(
        { error: "Please check your input." },
        { status: 400 },
      );
    console.error("Database request failed", code || "unavailable");
    return Response.json(
      {
        error:
          "The service is unavailable. Please check the server database connection.",
      },
      { status: 503 },
    );
  }
}
export { handle as GET, handle as POST, handle as PUT, handle as DELETE };
