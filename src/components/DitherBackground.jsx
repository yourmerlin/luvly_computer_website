import { useEffect, useRef } from "react";
import { useTheme } from "../theme.jsx";

// the background pixels on the play page. each pixel has a life:
//   born blurry (a soft 3x3 glow) -> sharpens -> fades out -> deleted.
// new ones are born where a slowly drifting cloud is "dense", checked
// against an 8x8 bayer matrix, so together they look like a moving
// ordered dither. only a capped number live at once, and only the live
// ones get drawn, so it stays cheap.

const CELL = 8; // one canvas pixel = one 8x8 block on screen (css scales up)
const MAX_PIXELS = 700; // never more than this many alive
const SPAWN_TRIES = 45; // spots tried each frame for a new pixel
const LIFE = [1800, 4200]; // how long a pixel lives, ms (random in range)
const FPS = 30; // plenty for this, and half the work of 60
const BLURRY = 0.22; // first 22% of its life: soft / out of focus
const FADING = 0.7; // last 30%: fading out

// 8x8 bayer matrix, 0..1
const BAYER = (() => {
  let m = [[0]];
  while (m.length < 8) {
    const n = m.length;
    m = Array.from({ length: n * 2 }, (_, y) =>
      Array.from({ length: n * 2 }, (_, x) => {
        const b = m[y % n][x % n] * 4;
        return b + [0, 2, 3, 1][(y < n ? 0 : 2) + (x < n ? 0 : 1)];
      }),
    );
  }
  return m.map((row) => row.map((v) => (v + 0.5) / 64));
})();

// cheap smooth noise: a few sine waves drifting over time (0..1)
function cloud(x, y, t) {
  const v =
    Math.sin(x * 0.07 + t * 0.21) +
    Math.sin(y * 0.09 - t * 0.17) +
    Math.sin((x + y) * 0.05 + t * 0.13) +
    Math.sin(Math.hypot(x - 60, y - 40) * 0.08 - t * 0.25);
  return v / 8 + 0.5;
}

export default function DitherBackground() {
  const canvasRef = useRef(null);
  const { theme } = useTheme();
  const colorRef = useRef("#fff");

  // the pixels use the text color, read again when the theme flips
  useEffect(() => {
    colorRef.current =
      getComputedStyle(document.documentElement)
        .getPropertyValue("--text-color")
        .trim() || "#fff";
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    let w = 0;
    let h = 0;
    let taken = new Uint8Array(0); // which cells have a live pixel
    let pixels = [];

    function resize() {
      // the visible area (not counting a scrollbar), so the canvas never
      // pokes past the edge and makes the page scroll sideways. css
      // stretches it to fill (width / height 100%)
      w = Math.ceil(document.documentElement.clientWidth / CELL);
      h = Math.ceil(window.innerHeight / CELL);
      canvas.width = w;
      canvas.height = h;
      taken = new Uint8Array(w * h);
      pixels = []; // start fresh at the new size
    }

    function spawn(now) {
      const t = now / 1000;
      for (let i = 0; i < SPAWN_TRIES && pixels.length < MAX_PIXELS; i++) {
        const x = (Math.random() * w) | 0;
        const y = (Math.random() * h) | 0;
        const cell = y * w + x;
        if (taken[cell]) continue;
        // dense part of the cloud + bayer threshold = born here
        if (cloud(x, y, t) - 0.25 < BAYER[y % 8][x % 8]) continue;
        taken[cell] = 1;
        pixels.push({
          x,
          y,
          born: now,
          life: LIFE[0] + Math.random() * (LIFE[1] - LIFE[0]),
        });
      }
    }

    function draw(now) {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = colorRef.current;
      for (let i = pixels.length - 1; i >= 0; i--) {
        const p = pixels[i];
        const age = (now - p.born) / p.life;
        if (age >= 1) {
          // too old: delete it (swap with the last one, no array shifting)
          taken[p.y * w + p.x] = 0;
          pixels[i] = pixels[pixels.length - 1];
          pixels.pop();
          continue;
        }
        if (age < BLURRY) {
          // out of focus: a faint 3x3 glow around a dim center
          const k = age / BLURRY;
          ctx.globalAlpha = 0.18 * (1 - k);
          ctx.fillRect(p.x - 1, p.y - 1, 3, 3);
          ctx.globalAlpha = 0.25 + 0.75 * k;
          ctx.fillRect(p.x, p.y, 1, 1);
        } else {
          // sharp, then fading out in steps (stepped = more "pixel")
          const fade = age < FADING ? 1 : 1 - (age - FADING) / (1 - FADING);
          ctx.globalAlpha = Math.ceil(fade * 4) / 4;
          ctx.fillRect(p.x, p.y, 1, 1);
        }
      }
      ctx.globalAlpha = 1;
    }

    resize();
    window.addEventListener("resize", resize);

    // reduce motion: fill once and draw a still frame, no loop
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const now = performance.now();
      for (let i = 0; i < 40; i++) spawn(now);
      pixels.forEach((p) => (p.born = now - p.life * 0.5));
      draw(now);
      return () => window.removeEventListener("resize", resize);
    }

    let frame;
    let last = 0;
    function tick(now) {
      frame = requestAnimationFrame(tick);
      if (document.hidden || now - last < 1000 / FPS) return;
      last = now;
      spawn(now);
      draw(now);
    }
    frame = requestAnimationFrame(tick);

    // stop everything when you leave the page
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas id="ditherCanvas" ref={canvasRef} aria-hidden="true" />;
}
