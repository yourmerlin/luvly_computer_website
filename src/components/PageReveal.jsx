import { useEffect, useRef, useState } from "react";

const CELL = 40; // square size in px
const WELCOME_MS = 2500; // the brackets opening and closing again
const DURATION = 1400; // ms for every square to clear afterwards
const EASE = "cubic-bezier(0.65, 0, 0.35, 1)"; // gentle start and stop

// when the site first loads, the whole screen starts blurry with
// welcome to my {"hello world"} in the middle: the brackets open, then
// close again. then square by square (in a random order) the sharp page
// shows through.
// one blurred layer over everything; clip-path keeps only the squares that
// haven't cleared yet. clicks go straight through it.
export default function PageReveal() {
  const [done, setDone] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const layerRef = useRef(null);
  const welcomeRef = useRef(null);
  const innerRef = useRef(null);

  useEffect(() => {
    if (done) return;
    const layer = layerRef.current;

    // the brackets: closed, open wide enough for "hello world", hold,
    // then closed again
    const width = innerRef.current.scrollWidth;
    innerRef.current.animate(
      [
        { width: "0px", offset: 0 },
        { width: "0px", offset: 0.12, easing: EASE },
        { width: `${width}px`, offset: 0.4 },
        { width: `${width}px`, offset: 0.74, easing: EASE },
        { width: "0px", offset: 1 },
      ],
      { duration: WELCOME_MS, fill: "forwards" },
    );
    welcomeRef.current.animate(
      [
        { opacity: 0 },
        { opacity: 1, offset: 0.08 },
        { opacity: 1, offset: 0.92 },
        { opacity: 0 },
      ],
      { duration: WELCOME_MS + 300, fill: "forwards" },
    );

    const cols = Math.ceil(window.innerWidth / CELL);
    const rows = Math.ceil(window.innerHeight / CELL);
    // each square gets a random moment to clear
    const clearAt = Array.from({ length: cols * rows }, () => Math.random());

    // the squares still blurry at progress t, as one path (squares next to
    // each other in a row are joined into one rectangle)
    const pathAt = (t) => {
      let d = "";
      for (let r = 0; r < rows; r++) {
        let run = -1;
        for (let c = 0; c <= cols; c++) {
          const blurry = c < cols && clearAt[r * cols + c] > t;
          if (blurry && run < 0) run = c;
          if (!blurry && run >= 0) {
            const w = (c - run) * CELL;
            d += `M${run * CELL} ${r * CELL}h${w}v${CELL}h${-w}z`;
            run = -1;
          }
        }
      }
      return d ? `path("${d}")` : "inset(50%)";
    };

    let frame = 0;
    const start = performance.now() + WELCOME_MS + 100;
    const tick = (now) => {
      const t = Math.max(0, Math.min(1, (now - start) / DURATION));
      const eased = t * t * (3 - 2 * t); // ease in and out
      layer.style.clipPath = pathAt(eased);
      if (t < 1) frame = requestAnimationFrame(tick);
      else setDone(true);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [done]);

  if (done) return null;
  return (
    <>
      <div className="page-reveal" ref={layerRef} aria-hidden="true" />
      <p className="page-welcome" ref={welcomeRef} aria-hidden="true">
        welcome to my {"{"}
        <span className="page-welcome-inner" ref={innerRef}>
          "hello world"
        </span>
        {"}"}
      </p>
    </>
  );
}
