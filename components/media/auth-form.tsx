"use client";
import Link from "next/link";
import { useState } from "react";
import { Library } from "lucide-react";
import { createSupabaseComponentClient } from "@/utils/supabase/clients/component";
import { Notice } from "./shared";
export default function AuthForm({ signup = false }: { signup?: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="auth-layout">
      <div className="auth-intro">
        <Library size={36} />
        <h1>
          A home for
          <br />
          your <em>favorites.</em>
        </h1>
        <p>
          Keep track of what moves you.
          <br />
          Find more of it, together.
        </p>
        <div className="eyebrow">BOOKS · MOVIES · TV · GAMES</div>
      </div>
      <section className="auth-form panel">
        <span className="eyebrow">WELCOME TO RATEFOLIO</span>
        <h2>
          {signup ? "Start your next chapter." : "Good to see you again."}
        </h2>
        <p className="muted">
          {signup
            ? "Create your account and make the shelf your own."
            : "Log in to pick up where you left off."}
        </p>
        <form
          className="form-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            setMessage("");
            try {
              const supabase = createSupabaseComponentClient();
              if (signup) {
                const { data, error } = await supabase.auth.signUp({
                  email,
                  password,
                  options: { data: { username } },
                });
                if (error) throw error;
                if (!data.session) {
                  setMessage(
                    "Check your email to confirm your account, then log in.",
                  );
                  return;
                }
              } else {
                const { error } = await supabase.auth.signInWithPassword({
                  email,
                  password,
                });
                if (error) throw error;
              }
              window.location.assign("/");
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          {signup && (
            <label htmlFor="username">
              Username
              <input
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                minLength={3}
                maxLength={30}
                pattern="[a-zA-Z0-9_]+"
                title="3–30 letters, numbers, or underscores"
                autoComplete="username"
                required
              />
            </label>
          )}
          <label htmlFor="email">
            Email
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </label>
          <label htmlFor="password">
            Password
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={signup ? 8 : 1}
              autoComplete={signup ? "new-password" : "current-password"}
              required
            />
          </label>
          {error && <Notice error>{error}</Notice>}
          {message && <Notice>{message}</Notice>}
          <button className="button" disabled={busy}>
            {busy ? "Please wait…" : signup ? "Create account" : "Log in"}
          </button>
        </form>
        <p className="auth-switch">
          {signup ? "Already a member?" : "New around here?"}{" "}
          <Link href={signup ? "/login" : "/signup"}>
            {signup ? "Log in" : "Create an account"}
          </Link>
        </p>
      </section>
    </div>
  );
}
