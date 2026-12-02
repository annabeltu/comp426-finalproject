import Link from "next/link";
export default function NotFound() {
  return (
    <section className="narrow">
      <span className="eyebrow">A LITTLE LOST?</span>
      <h1>This shelf is empty.</h1>
      <p>We couldn’t find that page.</p>
      <Link className="button" href="/">
        Back to discovery
      </Link>
    </section>
  );
}
