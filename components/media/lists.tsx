"use client";
import Link from "next/link";
import { useState } from "react";
import { LockKeyhole, Globe, Plus, X } from "lucide-react";
import { MediaList, Session, useResource, request } from "./data";
import { MediaCard, Empty, Notice } from "./shared";
export default function Lists() {
  const user = useResource<Session | null>("session");
  const lists = useResource<MediaList[]>(user.data ? "lists" : null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [kind, setKind] = useState("custom");
  const [isPublic, setPublic] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const act = async (path: string, method: string, body?: unknown) => {
    setError("");
    setBusy(true);
    try {
      await request(path, method, body);
      lists.reload();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="page-section">
      <div className="section-heading">
        <div>
          <span className="eyebrow">A PLACE FOR EVERY FAVORITE</span>
          <h1>
            Your shelves, your way<span>.</span>
          </h1>
          <p className="page-lead">
            The next-up pile. The all-time favorites. A collection for every
            mood.
          </p>
        </div>
        {user.data && (
          <button className="button" onClick={() => setCreating(!creating)}>
            <Plus size={17} />
            Create a list
          </button>
        )}
      </div>
      {error && <Notice error>{error}</Notice>}
      {user.loading ? (
        <Notice>Loading…</Notice>
      ) : !user.data ? (
        <Empty title="Your collection is waiting">
          <Link href="/login">Log in</Link> to organize your media into lists.
        </Empty>
      ) : (
        <>
          {creating && (
            <form
              className="panel form-stack list-form"
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  await act("lists", "POST", {
                    name,
                    description,
                    kind,
                    is_public: isPublic,
                  })
                ) {
                  setCreating(false);
                  setName("");
                  setDescription("");
                }
              }}
            >
              <h2>A new shelf</h2>
              <label>
                List name
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={100}
                  required
                />
              </label>
              <label>
                Description
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={2000}
                />
              </label>
              <div className="form-row">
                <label>
                  Kind
                  <select
                    value={kind}
                    onChange={(e) => setKind(e.target.value)}
                  >
                    <option value="custom">Custom collection</option>
                    <option value="backlog">Backlog</option>
                    <option value="in_progress">In progress</option>
                    <option value="completed">Completed</option>
                  </select>
                </label>
                <label>
                  Visibility
                  <select
                    value={String(isPublic)}
                    onChange={(e) => setPublic(e.target.value === "true")}
                  >
                    <option value="true">Public</option>
                    <option value="false">Private</option>
                  </select>
                </label>
              </div>
              <div className="form-buttons">
                <button className="button" disabled={busy}>
                  Create list
                </button>
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => setCreating(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
          {lists.error ? (
            <Notice error>{lists.error}</Notice>
          ) : lists.loading ? (
            <Notice>Loading your shelves…</Notice>
          ) : lists.data?.length ? (
            lists.data.map((l) => (
              <section className="list-section" key={l.id}>
                <div className="section-heading">
                  <div>
                    <div className="list-meta">
                      {l.is_public ? (
                        <Globe size={14} />
                      ) : (
                        <LockKeyhole size={14} />
                      )}{" "}
                      {l.is_public ? "Public" : "Private"} ·{" "}
                      {l.kind.replace("_", " ")} · {l.list_items.length} items
                    </div>
                    <h2>{l.name}</h2>
                    <p className="muted">{l.description}</p>
                  </div>
                  <div className="form-buttons">
                    <button
                      className="text-button"
                      disabled={busy}
                      onClick={() =>
                        act(`lists/${l.id}`, "PUT", {
                          name: l.name,
                          description: l.description || "",
                          kind: l.kind,
                          is_public: !l.is_public,
                        })
                      }
                    >
                      Make {l.is_public ? "private" : "public"}
                    </button>
                    {l.kind === "custom" && (
                      <button
                        className="text-button danger"
                        disabled={busy}
                        onClick={() => {
                          if (confirm(`Delete “${l.name}” and its items?`))
                            void act(`lists/${l.id}`, "DELETE");
                        }}
                      >
                        Delete list
                      </button>
                    )}
                  </div>
                </div>
                {l.list_items.length ? (
                  <div className="media-grid">
                    {[...l.list_items]
                      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
                      .map((item) => (
                        <div key={item.media_id} className="list-media">
                          <MediaCard media={item.media} />
                          <button
                            className="remove-item"
                            aria-label={`Remove ${item.media.title} from ${l.name}`}
                            disabled={busy}
                            onClick={() =>
                              act(`lists/${l.id}/items`, "DELETE", {
                                media_id: item.media_id,
                              })
                            }
                          >
                            <X size={14} />
                            Remove
                          </button>
                        </div>
                      ))}
                  </div>
                ) : (
                  <div className="list-empty">
                    An open shelf, full of possibilities.{" "}
                    <Link href="/">Find something to add</Link>.
                  </div>
                )}
              </section>
            ))
          ) : (
            <Empty title="Start your first collection">
              Create a list, then open a media page to save something to it.
            </Empty>
          )}
        </>
      )}
    </section>
  );
}
