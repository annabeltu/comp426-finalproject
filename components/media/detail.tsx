"use client";
import Link from "next/link";
import { useState } from "react";
import { Star, BookmarkPlus, Pencil } from "lucide-react";
import {
  Media,
  MediaList,
  Review,
  Session,
  useResource,
  request,
} from "./data";
import { Cover, Notice, Empty, ReviewCard, TypeIcon } from "./shared";
import MediaForm from "./media-form";
export default function MediaDetail({ id }: { id: string }) {
  const media = useResource<Media>(`media/${id}`);
  const reviews = useResource<Review[]>(`media/${id}/reviews`);
  const { data: user } = useResource<Session | null>("session");
  const lists = useResource<MediaList[]>(user ? "lists" : null);
  const [rating, setRating] = useState(8);
  const [body, setBody] = useState("");
  const [editingReview, setEditingReview] = useState(false);
  const [editingMedia, setEditingMedia] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [listId, setListId] = useState("");
  const mine = reviews.data?.find((r) => r.user_id === user?.id);
  const reload = () => {
    reviews.reload();
    media.reload();
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await request(
        mine ? `reviews/${mine.id}` : `media/${id}/reviews`,
        mine ? "PUT" : "POST",
        { rating, body },
      );
      setEditingReview(false);
      setMessage("Your review has been saved.");
      reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  if (media.error)
    return (
      <Notice error>
        {media.error} <Link href="/">Back to discovery</Link>
      </Notice>
    );
  if (!media.data) return <Notice>Loading media…</Notice>;
  const m = media.data;
  if (editingMedia)
    return (
      <MediaForm
        media={m}
        onDone={() => {
          setEditingMedia(false);
          media.reload();
        }}
      />
    );
  return (
    <>
      <div className="breadcrumbs">
        <Link href="/">Discover</Link>
        <span>/</span>
        <span>{m.title}</span>
      </div>
      <section className="media-detail">
        <Cover media={m} large />
        <div className="media-info">
          <span className="pill">
            <TypeIcon type={m.type} />
            {m.type === "tv" ? "TV show" : m.type}
          </span>
          <h1>{m.title}</h1>
          <p className="media-byline">
            {m.creator}
            {m.release_year ? ` · ${m.release_year}` : ""}
          </p>
          <div className="rating-summary">
            <Star size={24} fill="currentColor" />
            <strong>
              {m.average_rating === null
                ? "—"
                : Number(m.average_rating).toFixed(1)}
            </strong>
            <span>
              / 10{" "}
              <small>
                {m.review_count} {m.review_count === 1 ? "review" : "reviews"}
              </small>
            </span>
          </div>
          <p className="description">
            {m.description || "No description yet."}
          </p>
          {user ? (
            <div className="save-row">
              <label className="sr-only" htmlFor="save-list">
                Choose a list
              </label>
              <select
                id="save-list"
                value={listId}
                onChange={(e) => setListId(e.target.value)}
              >
                <option value="">Save to a list…</option>
                {lists.data?.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
              <button
                className="button secondary"
                disabled={!listId || busy}
                onClick={async () => {
                  setBusy(true);
                  setError("");
                  try {
                    await request(`lists/${listId}/items`, "PUT", {
                      media_id: m.id,
                    });
                    setMessage("Added to your list.");
                  } catch (e) {
                    setError((e as Error).message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <BookmarkPlus size={17} />
                Save
              </button>
              <Link href="/lists" className="text-link">
                Manage lists
              </Link>
            </div>
          ) : (
            <Link className="button" href="/login">
              Log in to rate & save
            </Link>
          )}
          {m.created_by === user?.id && (
            <button
              className="text-button edit-media"
              onClick={() => setEditingMedia(true)}
            >
              <Pencil size={15} />
              Edit media details
            </button>
          )}
        </div>
      </section>
      {message && <Notice>{message}</Notice>}
      {error && <Notice error>{error}</Notice>}
      <section className="reviews-layout">
        <div>
          <div className="section-heading">
            <h2>
              The conversation<span>.</span>
            </h2>
            <span className="muted">{m.review_count} reviews</span>
          </div>
          {reviews.error ? (
            <Notice error>{reviews.error}</Notice>
          ) : reviews.loading ? (
            <Notice>Loading reviews…</Notice>
          ) : reviews.data?.length ? (
            reviews.data.map((r) => (
              <ReviewCard
                key={r.id}
                review={r}
                userId={user?.id}
                reload={reload}
              />
            ))
          ) : (
            <Empty title="Be the first to weigh in">
              What did you think? Your take could be someone else’s next great
              discovery.
            </Empty>
          )}
        </div>
        <aside className="review-composer">
          <span className="eyebrow">YOUR TAKE</span>
          <h3>
            {mine && !editingReview
              ? "You’ve reviewed this"
              : "Leave a little perspective."}
          </h3>
          {!user ? (
            <p>
              <Link href="/login">Log in</Link> to share your rating and review.
            </p>
          ) : mine && !editingReview ? (
            <>
              <p>
                Your rating: <strong>{mine.rating}/10</strong>
              </p>
              <p>{mine.body}</p>
              <button
                className="button secondary"
                onClick={() => {
                  setRating(mine.rating);
                  setBody(mine.body || "");
                  setEditingReview(true);
                }}
              >
                Edit your review
              </button>
            </>
          ) : (
            <form onSubmit={submit}>
              <label htmlFor="rating">
                Your rating <strong>{rating}/10</strong>
              </label>
              <input
                id="rating"
                type="range"
                min="1"
                max="10"
                step="1"
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
              />
              <div className="range-labels">
                <span>Not for me</span>
                <span>A favorite</span>
              </div>
              <label htmlFor="review-body">Your review</label>
              <textarea
                id="review-body"
                rows={6}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                maxLength={10000}
                placeholder="What stayed with you?"
              />
              <button className="button" disabled={busy}>
                {busy ? "Saving…" : mine ? "Save changes" : "Publish review"}
              </button>
              {editingReview && (
                <button
                  type="button"
                  className="text-button"
                  onClick={() => setEditingReview(false)}
                >
                  Cancel
                </button>
              )}
            </form>
          )}
        </aside>
      </section>
    </>
  );
}
