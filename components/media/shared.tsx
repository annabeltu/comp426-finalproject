"use client";
import Link from "next/link";
import {
  BookOpen,
  Film,
  Gamepad2,
  Tv,
  Star,
  Heart,
  MessageCircle,
} from "lucide-react";
import { useState } from "react";
import { Media, MediaType, Profile, Review, request } from "./data";
export const icons = { book: BookOpen, movie: Film, tv: Tv, game: Gamepad2 };
export function Notice({
  children,
  error = false,
}: {
  children: React.ReactNode;
  error?: boolean;
}) {
  return (
    <div
      className={error ? "notice error" : "notice"}
      role={error ? "alert" : "status"}
    >
      {children}
    </div>
  );
}
export function Empty({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="empty">
      <BookOpen size={30} />
      <h3>{title}</h3>
      <p>{children}</p>
    </div>
  );
}
export function Avatar({
  profile,
}: {
  profile: Pick<Profile, "username" | "avatar_url">;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="user-avatar">
      {profile.avatar_url && !failed ? (
        <img src={profile.avatar_url} alt="" onError={() => setFailed(true)} />
      ) : (
        profile.username?.slice(0, 2).toUpperCase()
      )}
    </span>
  );
}
export function Cover({
  media,
  large = false,
}: {
  media: Media;
  large?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const Icon = icons[media.type] || BookOpen;
  return (
    <div className={`cover cover-${media.type}${large ? "large" : ""}`}>
      {media.cover_url && !failed ? (
        <img
          src={media.cover_url}
          alt={`${media.title} cover`}
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="cover-fallback">
          <Icon size={large ? 48 : 32} />
          <strong>{media.title}</strong>
          <span>{media.creator}</span>
        </div>
      )}
    </div>
  );
}
export function MediaCard({ media }: { media: Media }) {
  const Icon = icons[media.type] || BookOpen;
  return (
    <Link className="media-card" href={`/media/${media.id}`}>
      <div className="poster">
        <Cover media={media} />
        <span className="type-badge">
          <Icon size={13} />
          {media.type === "tv" ? "TV" : media.type}
        </span>
        {media.average_rating != null && (
          <span className="rating-badge">
            <Star size={13} fill="currentColor" />
            {Number(media.average_rating).toFixed(1)}
          </span>
        )}
      </div>
      <h3>{media.title}</h3>
      <p>
        {media.release_year || "Year unknown"}
        <span> · </span>
        {media.creator || "Creator unknown"}
      </p>
    </Link>
  );
}
export function TypeIcon({ type }: { type: MediaType }) {
  const Icon = icons[type];
  return <Icon size={18} />;
}
export function ReviewCard({
  review,
  userId,
  reload,
}: {
  review: Review;
  userId?: string;
  reload: () => void;
}) {
  const [comment, setComment] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const liked = review.review_likes?.some((l) => l.user_id === userId);
  const act = async (path: string, method: string, body?: unknown) => {
    setBusy(true);
    setError("");
    try {
      await request(path, method, body);
      setComment("");
      reload();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return (
    <article className="review-card">
      <div className="review-top">
        <Link className="person" href={`/profile/${review.user_id}`}>
          <Avatar profile={review.profiles} />
          <span>
            <strong>{review.profiles?.username || "Reader"}</strong>
            <small>
              {new Date(review.created_at).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </small>
          </span>
        </Link>
        <span className="review-rating">
          <Star size={17} fill="currentColor" />
          {review.rating}
          <small>/10</small>
        </span>
      </div>
      {review.media && (
        <Link className="review-media" href={`/media/${review.media_id}`}>
          {review.media.title} <span>· {review.media.release_year}</span>
        </Link>
      )}
      <p className="review-body">{review.body || "Left a rating."}</p>
      <div className="review-actions">
        <button
          disabled={busy || !userId}
          className={liked ? "liked" : ""}
          onClick={() =>
            act(`reviews/${review.id}/like`, liked ? "DELETE" : "PUT")
          }
          aria-label={liked ? "Unlike review" : "Like review"}
        >
          <Heart size={17} fill={liked ? "currentColor" : "none"} />
          {review.review_likes?.length || 0}
        </button>
        <button onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
          <MessageCircle size={17} />
          {review.comments?.length || 0} comments
        </button>
        {userId === review.user_id && (
          <button
            className="danger"
            disabled={busy}
            onClick={() => {
              if (confirm("Delete your review?"))
                void act(`reviews/${review.id}`, "DELETE");
            }}
          >
            Delete
          </button>
        )}
      </div>
      {expanded && (
        <div className="comments">
          {review.comments?.map((c) => (
            <Comment
              key={c.id}
              comment={c}
              own={userId === c.user_id}
              busy={busy}
              act={act}
            />
          ))}
          {userId ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void act(`reviews/${review.id}/comments`, "POST", {
                  body: comment,
                });
              }}
              className="comment-form"
            >
              <input
                aria-label="Write a comment"
                placeholder="Join the conversation…"
                value={comment}
                maxLength={2000}
                onChange={(e) => setComment(e.target.value)}
                required
              />
              <button
                className="button small"
                disabled={busy || !comment.trim()}
              >
                Post
              </button>
            </form>
          ) : (
            <p>
              <Link href="/login">Log in</Link> to join the conversation.
            </p>
          )}
        </div>
      )}
      {error && <Notice error>{error}</Notice>}
    </article>
  );
}

function Comment({
  comment,
  own,
  busy,
  act,
}: {
  comment: Review["comments"][number];
  own: boolean;
  busy: boolean;
  act: (path: string, method: string, body?: unknown) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(comment.body);
  return (
    <div className="comment">
      <Link href={`/profile/${comment.user_id}`}>
        <strong>{comment.profiles?.username || "Member"}</strong>
      </Link>
      {editing ? (
        <form
          className="form-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await act(`comments/${comment.id}`, "PUT", { body }))
              setEditing(false);
          }}
        >
          <textarea
            aria-label="Edit comment"
            value={body}
            maxLength={2000}
            required
            onChange={(e) => setBody(e.target.value)}
          />
          <div className="form-buttons">
            <button className="button small" disabled={busy || !body.trim()}>
              Save
            </button>
            <button
              type="button"
              className="text-button"
              onClick={() => setEditing(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <p>{comment.body}</p>
      )}
      {own && !editing && (
        <div className="form-buttons">
          <button
            className="text-button"
            disabled={busy}
            onClick={() => {
              setBody(comment.body);
              setEditing(true);
            }}
          >
            Edit
          </button>
          <button
            className="text-button danger"
            disabled={busy}
            onClick={() => act(`comments/${comment.id}`, "DELETE")}
          >
            Delete
          </button>
        </div>
      )}
    </div>
  );
}
