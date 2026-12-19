import { useEffect, useState } from "react";

// a small "↑ top" button in the corner of long pages. it shows up once
// you've scrolled about a screen down.
export default function BackToTop() {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const onScroll = () => setShown(window.scrollY > window.innerHeight);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const toTop = () => {
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <button
      className={shown ? "back-to-top is-shown" : "back-to-top"}
      onClick={toTop}
      aria-label="back to top"
      tabIndex={shown ? 0 : -1}
    >
      ↑ top
    </button>
  );
}
