/** Ratefolio schema, aligned with the existing Supabase public tables.
 * Preserves identity columns, indexes, foreign keys, RLS policies, and checks.
 * Supabase auth/storage schemas and signup triggers remain managed separately.
 * Run drizzle-kit push explicitly to synchronize; never on app startup/build.
 */
import { authUsers as users } from "drizzle-orm/supabase";
import {
  pgEnum,
  pgTable,
  bigint,
  uuid,
  text,
  integer,
  timestamp,
  smallint,
  boolean,
  index,
  uniqueIndex,
  foreignKey,
  primaryKey,
  unique,
  check,
  pgPolicy,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const mediaType = pgEnum("media_type", ["book", "movie", "tv", "game"]);
export const listKind = pgEnum("list_kind", [
  "custom",
  "backlog",
  "in_progress",
  "completed",
]);

export const comments = pgTable.withRLS(
  "comments",
  {
    id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    reviewId: bigint("review_id", { mode: "number" })
      .notNull()
      .references(() => reviews.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    body: text().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [
    index("comments_review_idx").using(
      "btree",
      table.reviewId.asc().nullsLast(),
    ),

    pgPolicy("comment as self", {
      for: "insert",
      to: ["authenticated"],
      withCheck: sql`(auth.uid() = user_id)`,
    }),

    pgPolicy("comments readable", { for: "select", using: sql`true` }),

    pgPolicy("delete own comment", {
      for: "delete",
      to: ["authenticated"],
      using: sql`(auth.uid() = user_id)`,
    }),
  ],
);

export const follows = pgTable.withRLS(
  "follows",
  {
    followerId: uuid("follower_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    followingId: uuid("following_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.followerId, table.followingId],
      name: "follows_pkey",
    }),
    index("follows_following_idx").using(
      "btree",
      table.followingId.asc().nullsLast(),
    ),

    pgPolicy("follow as self", {
      for: "insert",
      to: ["authenticated"],
      withCheck: sql`(auth.uid() = follower_id)`,
    }),

    pgPolicy("follows readable", { for: "select", using: sql`true` }),

    pgPolicy("unfollow as self", {
      for: "delete",
      to: ["authenticated"],
      using: sql`(auth.uid() = follower_id)`,
    }),
    check("follows_check", sql`(follower_id <> following_id)`),
  ],
);

export const listItems = pgTable.withRLS(
  "list_items",
  {
    listId: bigint("list_id", { mode: "number" })
      .notNull()
      .references(() => lists.id, { onDelete: "cascade" }),
    mediaId: bigint("media_id", { mode: "number" })
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    position: integer(),
    addedAt: timestamp("added_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.listId, table.mediaId],
      name: "list_items_pkey",
    }),
    index("list_items_media_idx").using(
      "btree",
      table.mediaId.asc().nullsLast(),
    ),

    pgPolicy("add to own list", {
      for: "insert",
      to: ["authenticated"],
      withCheck: sql`(EXISTS ( SELECT 1
   FROM lists l
  WHERE ((l.id = list_items.list_id) AND (l.user_id = auth.uid()))))`,
    }),

    pgPolicy("remove from own list", {
      for: "delete",
      to: ["authenticated"],
      using: sql`(EXISTS ( SELECT 1
   FROM lists l
  WHERE ((l.id = list_items.list_id) AND (l.user_id = auth.uid()))))`,
    }),

    pgPolicy("update own list items", {
      for: "update",
      to: ["authenticated"],
      using: sql`(EXISTS ( SELECT 1
   FROM lists l
  WHERE ((l.id = list_items.list_id) AND (l.user_id = auth.uid()))))`,
    }),

    pgPolicy("view list items", {
      for: "select",
      using: sql`(EXISTS ( SELECT 1
   FROM lists l
  WHERE ((l.id = list_items.list_id) AND (l.is_public OR (l.user_id = auth.uid())))))`,
    }),
  ],
);

export const lists = pgTable.withRLS(
  "lists",
  {
    id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    name: text().notNull(),
    description: text(),
    isPublic: boolean("is_public").default(true).notNull(),
    kind: listKind().default("custom").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [
    uniqueIndex("lists_one_system_list_per_user")
      .using(
        "btree",
        table.userId.asc().nullsLast(),
        table.kind.asc().nullsLast(),
      )
      .where(sql`(kind <> 'custom'::list_kind)`),

    pgPolicy("delete own custom list", {
      for: "delete",
      to: ["authenticated"],
      using: sql`((auth.uid() = user_id) AND (kind = 'custom'::list_kind))`,
    }),

    pgPolicy("insert own list", {
      for: "insert",
      to: ["authenticated"],
      withCheck: sql`(auth.uid() = user_id)`,
    }),

    pgPolicy("update own list", {
      for: "update",
      to: ["authenticated"],
      using: sql`(auth.uid() = user_id)`,
      withCheck: sql`(auth.uid() = user_id)`,
    }),

    pgPolicy("view lists", {
      for: "select",
      using: sql`(is_public OR (auth.uid() = user_id))`,
    }),
  ],
);

export const media = pgTable.withRLS(
  "media",
  {
    id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    type: mediaType().notNull(),
    title: text().notNull(),
    releaseYear: integer("release_year"),
    creator: text(),
    coverUrl: text("cover_url"),
    description: text(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
    createdBy: uuid("created_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
  },
  (table) => [
    uniqueIndex("media_unique_title").using(
      "btree",
      table.type.asc().nullsLast(),
      sql`lower(title)`,
      sql`COALESCE(release_year, 0)`,
    ),

    pgPolicy("create own media", {
      for: "insert",
      to: ["authenticated"],
      withCheck: sql`(auth.uid() = created_by)`,
    }),

    pgPolicy("delete own unreviewed media", {
      for: "delete",
      to: ["authenticated"],
      using: sql`((auth.uid() = created_by) AND (NOT (EXISTS ( SELECT 1
   FROM reviews r
  WHERE ((r.media_id = media.id) AND (r.user_id <> auth.uid()))))))`,
    }),

    pgPolicy("media readable", { for: "select", using: sql`true` }),

    pgPolicy("update own media", {
      for: "update",
      to: ["authenticated"],
      using: sql`(auth.uid() = created_by)`,
      withCheck: sql`(auth.uid() = created_by)`,
    }),
  ],
);

export const profiles = pgTable.withRLS(
  "profiles",
  {
    id: uuid()
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    username: text().notNull(),
    bio: text(),
    avatarUrl: text("avatar_url"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [
    unique("profiles_username_key").on(table.username),
    pgPolicy("profiles readable", { for: "select", using: sql`true` }),

    pgPolicy("update own profile", {
      for: "update",
      to: ["authenticated"],
      using: sql`(auth.uid() = id)`,
      withCheck: sql`(auth.uid() = id)`,
    }),
    check(
      "profiles_username_check",
      sql`((char_length(username) >= 1) AND (char_length(username) <= 30))`,
    ),
  ],
);

export const reviewLikes = pgTable.withRLS(
  "review_likes",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    reviewId: bigint("review_id", { mode: "number" })
      .notNull()
      .references(() => reviews.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.userId, table.reviewId],
      name: "review_likes_pkey",
    }),

    pgPolicy("like as self", {
      for: "insert",
      to: ["authenticated"],
      withCheck: sql`(auth.uid() = user_id)`,
    }),

    pgPolicy("likes readable", { for: "select", using: sql`true` }),

    pgPolicy("unlike as self", {
      for: "delete",
      to: ["authenticated"],
      using: sql`(auth.uid() = user_id)`,
    }),
  ],
);

export const reviews = pgTable.withRLS(
  "reviews",
  {
    id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    mediaId: bigint("media_id", { mode: "number" })
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    rating: smallint().notNull(),
    body: text(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [
    index("reviews_media_idx").using("btree", table.mediaId.asc().nullsLast()),
    index("reviews_user_idx").using(
      "btree",
      table.userId.asc().nullsLast(),
      table.createdAt.desc().nullsFirst(),
    ),
    unique("reviews_user_id_media_id_key").on(table.userId, table.mediaId),
    pgPolicy("delete own review", {
      for: "delete",
      to: ["authenticated"],
      using: sql`(auth.uid() = user_id)`,
    }),

    pgPolicy("insert own review", {
      for: "insert",
      to: ["authenticated"],
      withCheck: sql`(auth.uid() = user_id)`,
    }),

    pgPolicy("reviews readable", { for: "select", using: sql`true` }),

    pgPolicy("update own review", {
      for: "update",
      to: ["authenticated"],
      using: sql`(auth.uid() = user_id)`,
      withCheck: sql`(auth.uid() = user_id)`,
    }),
    check("reviews_rating_check", sql`((rating >= 1) AND (rating <= 10))`),
  ],
);
