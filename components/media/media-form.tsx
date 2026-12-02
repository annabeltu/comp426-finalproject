"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ApiError,
  Media,
  MediaType,
  Session,
  request,
  useResource,
} from "./data";
import { Notice } from "./shared";
export default function MediaForm({
  media,
  onDone,
}: {
  media?: Media;
  onDone?: () => void;
}) {
  const { data: user, loading } = useResource<Session | null>("session");
  const router = useRouter();
  const [title, setTitle] = useState(media?.title || "");
  const [type, setType] = useState<MediaType>(media?.type || "book");
  const [year, setYear] = useState(media?.release_year?.toString() || "");
  const [creator, setCreator] = useState(media?.creator || "");
  const [cover, setCover] = useState(media?.cover_url || "");
  const [description, setDescription] = useState(media?.description || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [duplicate, setDuplicate] = useState<number>();
  if (loading) return <Notice>Loading…</Notice>;
  if (!user)
    return (
      <div className="narrow">
        <h1>Make room on the shelf.</h1>
        <p>Log in to add a media page for everyone to discover.</p>
        <Link href="/login" className="button">
          Log in
        </Link>
      </div>
    );
  return (
    <section className="narrow">
      <Link href="/" className="text-link">
        Back to discovery
      </Link>
      <span className="eyebrow">THE COLLECTION IS OURS TO BUILD</span>
      <h1>{media ? "Edit media" : "Add something good."}</h1>
      <p className="muted">
        A book, a film, a show, a game. Give it a home, then share your take.
      </p>
      <form
        className="panel form-stack"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          setDuplicate(undefined);
          try {
            const saved = await request<Media>(
              media ? `media/${media.id}` : "media",
              media ? "PUT" : "POST",
              {
                title,
                type,
                release_year: year ? Number(year) : null,
                creator,
                cover_url: cover,
                description,
              },
            );
            if (onDone) onDone();
            else router.push(`/media/${saved.id}`);
          } catch (e) {
            setError((e as Error).message);
            if (e instanceof ApiError) setDuplicate(e.details?.id);
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Title
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={200}
            required
          />
        </label>
        <div className="form-row">
          <label>
            Media type
            <select
              className="media-type-select"
              value={type}
              onChange={(e) => setType(e.target.value as MediaType)}
            >
              <option value="book">Book</option>
              <option value="movie">Movie</option>
              <option value="tv">TV show</option>
              <option value="game">Video game</option>
            </select>
          </label>
          <label>
            Release year
            <input
              type="number"
              min="0"
              max="2200"
              value={year}
              onChange={(e) => setYear(e.target.value)}
            />
          </label>
        </div>
        <label>
          Creator / author / studio
          <input
            value={creator}
            onChange={(e) => setCreator(e.target.value)}
            maxLength={200}
          />
        </label>
        <label>
          Cover image URL <small>(optional, HTTPS)</small>
          <input
            type="url"
            placeholder="https://…"
            value={cover}
            onChange={(e) => setCover(e.target.value)}
          />
        </label>
        <label>
          Description
          <textarea
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={10000}
          />
        </label>
        {error && (
          <Notice error>
            {error}
            {duplicate && (
              <>
                {" "}
                <Link href={`/media/${duplicate}`}>View the existing page</Link>
              </>
            )}
          </Notice>
        )}
        <div className="form-buttons">
          <button className="button" disabled={busy}>
            {busy ? "Saving…" : media ? "Save changes" : "Create media page"}
          </button>
          {onDone && (
            <button type="button" className="button secondary" onClick={onDone}>
              Cancel
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
