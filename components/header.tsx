"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Library, Plus, LogOut, UserRound } from "lucide-react";
import { useResource, Session } from "./media/data";
import { createSupabaseComponentClient } from "@/utils/supabase/clients/component";
export default function Header() {
  const path = usePathname();
  const { data: user } = useResource<Session | null>("session");
  return (
    <header className="site-header">
      <div className="header-inner">
        <Link href="/" className="brand">
          <span className="brand-icon">
            <Library size={23} />
          </span>
          Ratefolio<span className="brand-dot">.</span>
        </Link>
        <nav aria-label="Main navigation">
          {[
            ["/", "Discover"],
            ["/feed", "Following"],
            ["/lists", "My lists"],
            ["/people", "People"],
          ].map(([href, label]) => (
            <Link
              key={href}
              href={href}
              className={path === href ? "active" : ""}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="header-actions">
          <Link className="button small add-media" href="/media/new">
            <Plus size={16} />
            Add media
          </Link>
          {user ? (
            <>
              <Link
                className="profile-link"
                href={`/profile/${user.id}`}
                aria-label="My profile"
                title="My profile"
              >
                <UserRound size={21} aria-hidden="true" />
              </Link>
              <button
                className="icon-button"
                aria-label="Log out"
                onClick={async () => {
                  await createSupabaseComponentClient().auth.signOut();
                  window.location.assign("/");
                }}
              >
                <LogOut size={18} />
              </button>
            </>
          ) : (
            <Link className="account-link" href="/login">
              Log in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
