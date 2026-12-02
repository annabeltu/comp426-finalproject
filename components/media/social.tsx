"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Session,
  Profile,
  Review,
  MediaList,
  request,
  useResource,
} from "./data";
import { Avatar, ReviewCard, Empty, Notice, MediaCard } from "./shared";
export function People() {
  const [q, setQ] = useState("");
  const { data, error, loading } = useResource<Profile[]>(
    `users?q=${encodeURIComponent(q)}`,
  );
  return (
    <section className="page-section">
      <span className="eyebrow">GOOD COMPANY</span>
      <h1>
        Find your kind of people<span>.</span>
      </h1>
      <p className="page-lead">
        Different perspectives. Shared favorites. See what everyone’s into.
      </p>
      <input
        className="people-search"
        aria-label="Search usernames"
        placeholder="Find a username…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      {error ? (
        <Notice error>{error}</Notice>
      ) : loading ? (
        <Notice>Loading people…</Notice>
      ) : data?.length ? (
        <div className="people-grid">
          {data.map((p) => (
            <Link
              href={`/profile/${p.id}`}
              className="person-card panel"
              key={p.id}
            >
              <Avatar profile={p} />
              <h3>{p.username}</h3>
              <p>{p.bio || "A new perspective on the shared shelf."}</p>
              <span className="text-link">View profile</span>
            </Link>
          ))}
        </div>
      ) : (
        <Empty title="No people found">
          Try a different username, or invite a friend to join.
        </Empty>
      )}
    </section>
  );
}
export function Following() {
  const user = useResource<Session | null>("session");
  const [page, setPage] = useState(1);
  const feed = useResource<Review[]>(user.data ? `feed?page=${page}` : null);
  return (
    <section className="page-section">
      <span className="eyebrow">FROM YOUR PEOPLE</span>
      <h1>
        Your circle’s latest<span>.</span>
      </h1>
      <p className="page-lead">
        The reviews and discoveries from people you follow.
      </p>
      {user.loading ? (
        <Notice>Loading…</Notice>
      ) : !user.data ? (
        <Empty title="A little connection goes a long way">
          <Link href="/login">Log in</Link> to see your friends’ reviews.
        </Empty>
      ) : feed.error ? (
        <Notice error>{feed.error}</Notice>
      ) : feed.loading ? (
        <Notice>Loading your feed…</Notice>
      ) : feed.data?.length ? (
        feed.data.map((r) => (
          <ReviewCard
            key={r.id}
            review={r}
            userId={user.data?.id}
            reload={feed.reload}
          />
        ))
      ) : (
        <Empty title="Build your circle">
          <Link href="/people">Find people to follow</Link> and their reviews
          will appear here.
        </Empty>
      )}
      {user.data && (
        <div className="pagination">
          <button
            className="button secondary small"
            disabled={page === 1 || feed.loading}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </button>
          <span>Page {page}</span>
          <button
            className="button secondary small"
            disabled={feed.loading || !feed.data || feed.data.length < 25}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </button>
        </div>
      )}
    </section>
  );
}
export function PublicProfile({ id }: { id: string }) {
  const user = useResource<Session | null>("session");
  const profile = useResource<Profile>(`profiles/${id}`);
  const reviews = useResource<Review[]>(`profiles/${id}/reviews`);
  const lists = useResource<MediaList[]>(`lists?user_id=${id}`);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("reviews");
  if (profile.error) return <Notice error>{profile.error}</Notice>;
  if (!profile.data) return <Notice>Loading profile…</Notice>;
  const p = profile.data;
  return (
    <section className="page-section">
      <div className="profile-header panel">
        <Avatar profile={p} />
        <div>
          <span className="eyebrow">A TASTE OF THEIR WORLD</span>
          <h1>{p.username}</h1>
          <p>{p.bio || "Every shelf tells a story."}</p>
          <div className="profile-stats">
            <span>
              <strong>{reviews.data?.length || 0}</strong> reviews
            </span>
            <span>
              <strong>{p.followers}</strong> followers
            </span>
            <span>
              <strong>{p.following}</strong> following
            </span>
          </div>
        </div>
        {user.data?.id === id ? (
          <Link href="/settings" className="button secondary">
            Edit profile
          </Link>
        ) : user.data ? (
          <button
            className="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError("");
              try {
                await request("follows", p.is_following ? "DELETE" : "PUT", {
                  following_id: id,
                });
                profile.reload();
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {p.is_following ? "Unfollow" : "Follow"}
          </button>
        ) : (
          <Link href="/login" className="button">
            Log in to follow
          </Link>
        )}
      </div>
      {error && <Notice error>{error}</Notice>}
      <div className="category-tabs profile-tabs">
        <button
          className={tab === "reviews" ? "selected" : ""}
          onClick={() => setTab("reviews")}
        >
          Reviews
        </button>
        <button
          className={tab === "lists" ? "selected" : ""}
          onClick={() => setTab("lists")}
        >
          Lists
        </button>
      </div>
      {tab === "reviews" ? (
        <div className="reading-width">
          {reviews.error ? (
            <Notice error>{reviews.error}</Notice>
          ) : reviews.loading ? (
            <Notice>Loading reviews…</Notice>
          ) : reviews.data?.length ? (
            reviews.data.map((r) => (
              <ReviewCard
                key={r.id}
                review={r}
                userId={user.data?.id}
                reload={reviews.reload}
              />
            ))
          ) : (
            <Empty title="A story waiting to start">No reviews yet.</Empty>
          )}
        </div>
      ) : lists.error ? (
        <Notice error>{lists.error}</Notice>
      ) : lists.data?.length ? (
        lists.data.map((l) => (
          <div className="list-section" key={l.id}>
            <h2>{l.name}</h2>
            <p className="muted">{l.description}</p>
            <div className="media-grid">
              {l.list_items.map((i) => (
                <MediaCard media={i.media} key={i.media_id} />
              ))}
            </div>
            {!l.list_items.length && (
              <p className="muted">Nothing on this list yet.</p>
            )}
          </div>
        ))
      ) : (
        <Empty title="No visible lists">Public lists will appear here.</Empty>
      )}
    </section>
  );
}
export function Settings() {
  const user = useResource<Session | null>("session");
  const profile = useResource<Profile>(user.data ? "profile" : null);
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [avatar, setAvatar] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (profile.data) {
      setUsername(profile.data.username);
      setBio(profile.data.bio || "");
      setAvatar(profile.data.avatar_url || "");
    }
  }, [profile.data]);
  if (user.loading || profile.loading) return <Notice>Loading profile…</Notice>;
  if (!user.data)
    return (
      <Empty title="Make this space your own">
        <Link href="/login">Log in</Link> to edit your profile.
      </Empty>
    );
  if (profile.error) return <Notice error>{profile.error}</Notice>;
  return (
    <section className="narrow">
      <span className="eyebrow">YOUR LITTLE CORNER</span>
      <h1>
        Edit your profile<span>.</span>
      </h1>
      <form
        className="panel form-stack"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setMessage("");
          setError("");
          try {
            await request("profile", "PUT", {
              username,
              bio,
              avatar_url: avatar,
            });
            setMessage("Your profile has been updated.");
            profile.reload();
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Username
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            minLength={3}
            maxLength={30}
            pattern="[a-zA-Z0-9_]+"
            required
          />
        </label>
        <label>
          Bio
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            rows={5}
            maxLength={2000}
            placeholder="What’s on your shelf?"
          />
        </label>
        <label>
          Avatar URL <small>(optional, HTTPS)</small>
          <input
            type="url"
            value={avatar}
            onChange={(e) => setAvatar(e.target.value)}
            placeholder="https://…"
          />
        </label>
        {error && <Notice error>{error}</Notice>}
        {message && <Notice>{message}</Notice>}
        <div className="form-buttons">
          <button className="button" disabled={busy}>
            {busy ? "Saving…" : "Save profile"}
          </button>
          <Link className="button secondary" href={`/profile/${user.data.id}`}>
            View profile
          </Link>
        </div>
      </form>
    </section>
  );
}
