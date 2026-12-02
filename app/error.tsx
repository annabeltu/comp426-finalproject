"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="narrow">
      <h1>Something interrupted the story.</h1>
      <p>Please try loading this page again.</p>
      <button className="button" onClick={reset}>
        Try again
      </button>
    </section>
  );
}
