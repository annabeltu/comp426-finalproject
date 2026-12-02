"use client";
import { useCallback, useEffect, useState } from "react";
export type MediaType = "book" | "movie" | "tv" | "game";
export type Media = {
  id: number;
  type: MediaType;
  title: string;
  release_year: number | null;
  creator: string;
  cover_url: string;
  description: string;
  created_by: string;
  average_rating: number | null;
  review_count: number;
};
export type Profile = {
  id: string;
  username: string;
  bio: string;
  avatar_url: string;
  followers?: number;
  following?: number;
  is_following?: boolean;
};
export type Review = {
  id: number;
  user_id: string;
  media_id: number;
  rating: number;
  body: string | null;
  created_at: string;
  profiles: Profile;
  media: Media;
  review_likes: { user_id: string }[];
  comments: { id: number; user_id: string; body: string; profiles: Profile }[];
};
export type MediaList = {
  id: number;
  name: string;
  description: string;
  is_public: boolean;
  kind: string;
  user_id: string;
  list_items: { media_id: number; position: number | null; media: Media }[];
};
export type Session = { id: string; email: string };
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public details?: { id?: number },
  ) {
    super(message);
  }
}
export async function request<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const response = await fetch(`/api/${path}`, {
    method,
    headers:
      body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok)
    throw new ApiError(
      data.error || "Something went wrong.",
      response.status,
      data.details,
    );
  return data as T;
}
export function useResource<T>(path: string | null) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(!!path);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    let active = true;
    if (!path) {
      setData(undefined);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    request<T>(path)
      .then((v) => {
        if (active) setData(v);
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [path, version]);
  return { data, error, loading, reload };
}
export const labels: Record<MediaType, string> = {
  book: "Books",
  movie: "Movies",
  tv: "TV shows",
  game: "Games",
};
