"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Search,
  SlidersHorizontal,
  Plus,
  Sparkles,
  Library,
} from "lucide-react";
import { labels, Media, MediaType, useResource } from "./data";
import { MediaCard, TypeIcon, Empty, Notice } from "./shared";
export default function Catalog() {
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(q);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [q]);
  const { data, error, loading, reload } = useResource<Media[]>(
    `media?q=${encodeURIComponent(search)}&type=${type}&sort=${sort}&page=${page}`,
  );
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <h1>
            Your taste.
            <br />
            All in <em>one place.</em>
          </h1>
          <p>
            The books you couldn’t put down. The films you’re still thinking
            about. Keep them close, share your take, and find your next
            favorite.
          </p>
          <div className="hero-actions">
            <a className="button" href="#catalog">
              Explore the collection
            </a>
          </div>
          <div className="hero-categories">
            {(Object.keys(labels) as MediaType[]).map((t) => (
              <span key={t}>
                <TypeIcon type={t} />
                {labels[t]}
              </span>
            ))}
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="orbit" />
          <div className="art-card art-book">
            <div className="art-line" />
            <small>A WORLD BETWEEN PAGES</small>
            <strong>
              The art
              <br />
              of getting
              <br />
              <i>lost.</i>
            </strong>
            <span>BOOKS / STORIES / POSSIBILITIES</span>
          </div>
          <div className="art-card art-film">
            <small>STAY FOR THE CREDITS</small>
            <div className="sun" />
            <strong>
              Another
              <br />
              <i>perspective.</i>
            </strong>
            <span>A FILM WORTH TALKING ABOUT</span>
          </div>
          <div className="floating-note">
            <Sparkles size={17} />
            <span>
              Find your next <strong>10/10.</strong>
            </span>
          </div>
          <div className="art-caption">GOOD STORIES DESERVE GOOD COMPANY.</div>
        </div>
      </section>
      <section id="catalog" className="catalog-section">
        <div className="section-heading">
          <div className="section-title">
            <span className="eyebrow">THE SHARED SHELF</span>
            <h2>
              A world to get into<span>.</span>
            </h2>
          </div>
          <Link className="text-link" href="/media/new">
            <Plus size={16} />
            Something missing? Add it
          </Link>
        </div>
        <div className="catalog-tools">
          <div
            className="category-tabs"
            role="group"
            aria-label="Filter media type"
          >
            <button
              className={!type ? "selected" : ""}
              onClick={() => {
                setType("");
                setPage(1);
              }}
            >
              <Library size={17} />
              Everything
            </button>
            {(Object.keys(labels) as MediaType[]).map((t) => (
              <button
                key={t}
                className={type === t ? "selected" : ""}
                onClick={() => {
                  setType(t);
                  setPage(1);
                }}
              >
                <TypeIcon type={t} />
                {labels[t]}
              </button>
            ))}
          </div>
          <div className="search-sort">
            <label className="search-box">
              <Search size={18} />
              <input
                placeholder="Find a title…"
                aria-label="Search media titles"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </label>
            <label className="sort-box">
              <SlidersHorizontal size={16} />
              <select
                aria-label="Sort catalog"
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(1);
                }}
              >
                <option value="newest">Recently added</option>
                <option value="rating">Highest rated</option>
                <option value="title">Title A–Z</option>
              </select>
            </label>
          </div>
        </div>
        {error ? (
          <Notice error>
            {error}{" "}
            <button className="text-button" onClick={reload}>
              Try again
            </button>
          </Notice>
        ) : loading ? (
          <div className="media-grid" aria-label="Loading catalog">
            {Array.from({ length: 6 }, (_, i) => (
              <div className="skeleton" key={i} />
            ))}
          </div>
        ) : data?.length ? (
          <div className="media-grid">
            {data.map((m) => (
              <MediaCard key={m.id} media={m} />
            ))}
          </div>
        ) : (
          <Empty
            title={
              search ? "No matching titles" : "Your shared shelf starts here"
            }
          >
            {search ? (
              "Try another title or category."
            ) : (
              <>
                Be the first to{" "}
                <Link href="/media/new">add a book, movie, show, or game</Link>.
              </>
            )}
          </Empty>
        )}
        <div className="pagination">
          <button
            className="button secondary small"
            disabled={page === 1 || loading}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </button>
          <span>Page {page}</span>
          <button
            className="button secondary small"
            disabled={loading || !data || data.length < 24}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </button>
        </div>
      </section>
      <section className="community-banner">
        <div>
          <span className="eyebrow">BETTER WITH COMPANY</span>
          <h2>Good taste is meant to be shared.</h2>
          <p>Find your people. Follow their reviews. Go beyond your usual.</p>
        </div>
        <Link className="button" href="/people">
          Meet the community
        </Link>
      </section>
    </>
  );
}
