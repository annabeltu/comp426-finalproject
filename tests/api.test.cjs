// Exercise the real handler with isolated Auth/PostgreSQL transports. No network or writes.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const uid = "00000000-0000-4000-8000-000000000001";
const other = "00000000-0000-4000-8000-000000000002";
function app({ user = null, rows = [], resolve } = {}) {
  const calls = [];
  function sql(strings, ...args) {
    if (!Array.isArray(strings) || !strings.raw) return { helper: strings };
    let text = "";
    const values = [];
    strings.forEach((s, i) => {
      text += s;
      if (i < args.length) {
        const v = args[i];
        if (v?.sql) {
          text += v.text;
          values.push(...v.values);
        } else if (v?.helper) {
          if (typeof v.helper === "string") text += v.helper;
          else {
            text += "[fields]";
            values.push(v.helper);
          }
        } else {
          text += "?";
          values.push(v);
        }
      }
    });
    return {
      sql: true,
      text,
      values,
      then(ok, fail) {
        const call = { text, values };
        calls.push(call);
        return Promise.resolve(resolve ? resolve(call) : rows).then(ok, fail);
      },
    };
  }
  const db = { auth: { getUser: async () => ({ data: { user } }) } };
  const code = ts.transpileModule(
    fs.readFileSync("app/api/[...path]/route.ts", "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  const exports = {};
  vm.runInNewContext(code, {
    exports,
    require: (name) =>
      name === "@/utils/supabase/clients/server"
        ? { createSupabaseServerClient: async () => db }
        : name === "@/server/db"
          ? { db: sql }
          : require(name),
    Response,
    URL,
    console,
    Date,
  });
  return {
    calls,
    call: (path, method = "GET", body) =>
      exports[method](
        new Request("http://localhost/api/" + path, {
          method,
          headers: { "Content-Type": "application/json" },
          body: body === undefined ? undefined : JSON.stringify(body),
        }),
        { params: Promise.resolve({ path: path.split("?")[0].split("/") }) },
      ),
  };
}
test("anonymous users cannot mutate media", async () => {
  const a = app();
  assert.equal((await a.call("media", "POST", {})).status, 401);
  assert.equal(a.calls.length, 0);
});
test("ratings outside 1–10 are rejected before insertion", async () => {
  const a = app({ user: { id: uid } });
  assert.equal(
    (await a.call("media/1/reviews", "POST", { rating: 11, body: "hello" }))
      .status,
    400,
  );
  assert.equal(a.calls.length, 0);
});
test("fractional ratings are rejected", async () => {
  assert.equal(
    (
      await app({ user: { id: uid } }).call("media/1/reviews", "POST", {
        rating: 7.5,
        body: null,
      })
    ).status,
    400,
  );
});
test("review ownership is enforced before edit", async () => {
  const a = app({ user: { id: uid }, rows: [{ owner: other }] });
  assert.equal(
    (await a.call("reviews/1", "PUT", { rating: 9, body: "new" })).status,
    403,
  );
  assert.equal(
    a.calls.some((c) => /update reviews/.test(c.text)),
    false,
  );
});
test("authorship comes from session, ignoring a forged user_id", async () => {
  const a = app({ user: { id: uid }, rows: [{ id: "8" }] });
  assert.equal(
    (
      await a.call("media/1/reviews", "POST", {
        rating: 9,
        body: "Favorite",
        user_id: other,
      })
    ).status,
    200,
  );
  const v = a.calls[0].values.find((v) => v && typeof v === "object");
  assert.equal(v.user_id, uid);
});
test("media edits enforce creator ownership", async () => {
  const a = app({ user: { id: uid }, rows: [{ owner: other }] });
  const r = await a.call("media/1", "PUT", {
    title: "Dune",
    type: "book",
    release_year: 1965,
    creator: "Frank Herbert",
    cover_url: "",
    description: "",
  });
  assert.equal(r.status, 403);
  assert.equal(
    a.calls.some((c) => /update media/.test(c.text)),
    false,
  );
});
test("self-follow is rejected", async () => {
  assert.equal(
    (
      await app({ user: { id: uid } }).call("follows", "PUT", {
        following_id: uid,
      })
    ).status,
    400,
  );
});
test("current user lists require authentication", async () => {
  assert.equal((await app().call("lists")).status, 401);
});
test("public list queries enforce visibility in SQL", async () => {
  const a = app();
  await a.call("lists?user_id=" + other);
  assert.match(a.calls[0].text, /l.is_public=true or l.user_id=/);
  assert.ok(a.calls[0].values.includes(null));
});
test("direct private list reads are also filtered", async () => {
  const a = app();
  assert.equal((await a.call("lists/1")).status, 404);
  assert.match(a.calls[0].text, /l.is_public=true or l.user_id=/);
});
test("nonowners cannot add items to lists", async () => {
  const a = app({ user: { id: uid }, rows: [{ owner: other }] });
  assert.equal(
    (await a.call("lists/1/items", "PUT", { media_id: 1 })).status,
    403,
  );
  assert.equal(
    a.calls.some((c) => /insert/.test(c.text)),
    false,
  );
});
test("invalid pagination and media types are rejected", async () => {
  const a = app();
  assert.equal((await a.call("media?page=-2")).status, 400);
  assert.equal((await a.call("media?type=music")).status, 400);
  assert.equal(a.calls.length, 0);
});
test("SQL injection in a search remains a bound parameter", async () => {
  const a = app();
  const payload = "'; drop table media; --";
  await a.call("media?q=" + encodeURIComponent(payload));
  assert.equal(a.calls[0].text.includes(payload), false);
  assert.ok(a.calls[0].values.includes(payload));
});
test("safe bigint IDs normalize to numeric JSON IDs", async () => {
  const a = app({ rows: [{ id: "42", average_rating: 9, review_count: 2 }] });
  const r = await a.call("media");
  assert.equal((await r.json())[0].id, 42);
});
test("invalid IDs fail before querying", async () => {
  const a = app();
  assert.equal((await a.call("media/nope")).status, 400);
  assert.equal(a.calls.length, 0);
});
test("duplicate media links to the existing page", async () => {
  const a = app({ user: { id: uid }, rows: [{ id: "14" }] });
  const r = await a.call("media", "POST", {
    title: "Dune",
    type: "book",
    release_year: 1965,
    creator: "Frank Herbert",
    cover_url: "",
    description: "",
  });
  assert.equal(r.status, 409);
  assert.equal((await r.json()).details.id, 14);
  assert.equal(a.calls.length, 1);
});
test("feed requires login", async () => {
  assert.equal((await app().call("feed")).status, 401);
});
test("feed is scoped to the authenticated viewer", async () => {
  const a = app({ user: { id: uid } });
  await a.call("feed");
  assert.match(a.calls[0].text, /f.follower_id=\?/);
  assert.ok(a.calls[0].values.includes(uid));
});
test("unknown paths return 404", async () => {
  assert.equal((await app().call("unknown")).status, 404);
});
