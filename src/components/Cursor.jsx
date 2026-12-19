import { useEffect, useRef } from "react";

// the magic wand that follows your mouse
export default function Cursor() {
  const ref = useRef(null);

  useEffect(() => {
    // moving with transform (not left/top) skips page layout entirely, so the
    // wand stays smooth and doesn't slow down anything else on the page.
    // the second translate is the wand-tip offset from styles/effects.css.
    const move = (e) => {
      ref.current.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(-2.3125rem, -1.25rem)`;
    };
    window.addEventListener("mousemove", move);
    return () => window.removeEventListener("mousemove", move);
  }, []);

  return <div id="customCursor" ref={ref} />;
}
