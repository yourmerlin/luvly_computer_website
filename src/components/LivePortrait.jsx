import { useEffect, useRef, useState } from "react";
import AsciiProfile from "./AsciiProfile.jsx";
import asset from "../asset.js";

const PHOTO = "main_imgs/me_wizard_profile.webp";
const SIZE = 800; // the photo is 800 x 800
// the stages it moves through, there and back again. px = how big each
// pixel is (1 = the plain photo); the last stage is the 0s-and-1s version
const STAGES = [
  { px: 1, label: "me_wizard.jpg" },
  { px: 6, label: "pixels × 6" },
  { px: 14, label: "pixels × 14" },
  { px: 28, label: "pixels × 28" },
  { px: 56, label: "pixels × 56" },
  { ascii: true, label: "binary" },
];
const LAST = STAGES.length - 1;
const STEP_MS = 700; // time on each in-between stage
const HOLD_MS = 3500; // time on the photo and on the binary version

// the about page portrait: slowly turns from a photo into bigger and
// bigger pixels, then into 0s and 1s, and back. hovering holds it still;
// clicking moves to the next stage. with reduce motion on it stays put
// and clicking switches between the photo and the binary version.
export default function LivePortrait() {
  const canvasRef = useRef(null);
  const photoRef = useRef(null);
  const [loaded, setLoaded] = useState(false);
  const [stage, setStage] = useState(0);
  const [forward, setForward] = useState(true);
  const [held, setHeld] = useState(false);
  // the binary version is only made once it's about to be needed
  const [asciiReady, setAsciiReady] = useState(false);
  const [reduce] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  useEffect(() => {
    const img = new Image();
    img.src = asset(PHOTO);
    img.onload = () => {
      photoRef.current = img;
      setLoaded(true);
    };
  }, []);

  // draw the current stage: the photo shrunk down, then stretched back up
  // without smoothing, so each tiny pixel becomes a big square
  useEffect(() => {
    const canvas = canvasRef.current;
    const img = photoRef.current;
    const { px } = STAGES[stage];
    if (!loaded || !canvas || !img || !px) return;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = px === 1;
    if (px === 1) {
      ctx.drawImage(img, 0, 0, SIZE, SIZE);
      return;
    }
    const small = document.createElement("canvas");
    small.width = small.height = Math.ceil(SIZE / px);
    small.getContext("2d").drawImage(img, 0, 0, small.width, small.height);
    ctx.drawImage(small, 0, 0, SIZE, SIZE);
  }, [loaded, stage]);

  const goTo = (next) => {
    if (next >= 3) setAsciiReady(true);
    setStage(next);
  };
  const step = () => {
    let dir = forward ? 1 : -1;
    if (stage === LAST) dir = -1;
    if (stage === 0) dir = 1;
    setForward(dir === 1);
    goTo(stage + dir);
  };

  // move along on its own (not while hovered, or with reduce motion on)
  useEffect(() => {
    if (reduce || held || !loaded) return;
    const hold = stage === 0 || stage === LAST;
    const timer = setTimeout(step, hold ? HOLD_MS : STEP_MS);
    return () => clearTimeout(timer);
  });

  const onClick = () => (reduce ? goTo(stage === LAST ? 0 : LAST) : step());
  const isAscii = !!STAGES[stage].ascii;

  return (
    <figure className="live-portrait">
      <button
        className="live-portrait-frame"
        onClick={onClick}
        onPointerEnter={() => setHeld(true)}
        onPointerLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)}
        onBlur={() => setHeld(false)}
        aria-label="merlin smiling in a blue velvet wizard hat and cape covered in gold stars and moons, slowly turning into pixels and then 0s and 1s. press to move to the next stage"
      >
        <canvas
          ref={canvasRef}
          width={SIZE}
          height={SIZE}
          className={isAscii ? "is-hidden" : undefined}
        />
        {asciiReady && (
          <span
            className={
              isAscii ? "live-portrait-ascii is-shown" : "live-portrait-ascii"
            }
          >
            <AsciiProfile active={isAscii} onCard />
          </span>
        )}
      </button>
      <figcaption aria-hidden="true">
        <span className="live-portrait-dot" /> {STAGES[stage].label}
        {held ? " · held" : ""}
      </figcaption>
    </figure>
  );
}
