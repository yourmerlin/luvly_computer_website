import { useEffect, useState } from "react";

const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+=/<>_";
const DURATION = 550; // ms until every letter has settled
const FRAME_MS = 40; // how often the random letters change

// text that shuffles through random characters, settling left to right,
// each time `active` turns on (a card title on hover). screen readers
// only ever get the real text.
export default function ScrambleText({ text, active }) {
  // the random letters while it's scrambling; null = show the real text
  const [scrambled, setScrambled] = useState(null);

  useEffect(() => {
    if (!active) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const start = performance.now();
    const timer = setInterval(() => {
      const settled = ((performance.now() - start) / DURATION) * text.length;
      if (settled >= text.length) {
        setScrambled(null);
        clearInterval(timer);
        return;
      }
      setScrambled(
        [...text]
          .map((ch, i) =>
            i < settled || ch === " "
              ? ch
              : CHARS[Math.floor(Math.random() * CHARS.length)],
          )
          .join(""),
      );
    }, FRAME_MS);
    return () => {
      clearInterval(timer);
      setScrambled(null);
    };
  }, [active, text]);

  return (
    <>
      <span aria-hidden="true">{scrambled ?? text}</span>
      <span className="visually-hidden">{text}</span>
    </>
  );
}
