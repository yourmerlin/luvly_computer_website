import { useCallback, useEffect, useRef, useState } from "react";
import Page from "../components/Page.jsx";
import { useTheme } from "../theme.jsx";
import { cardSvg, drawCard, punch, sample } from "../punchcard.js";

const FRAME_MS = 80; // how often the live card redraws (~12 times a second)
const DITHERS = [0, 8, 16, 32, 64]; // bayer sizes (0 = no dither)
const HOLES = [
  ["clear", "see-through"],
  ["color", "color"],
  ["photo", "photo pixels"],
];

// the heading printed on the card: your name, if you typed one
const labelFor = (name) =>
  name.trim()
    ? `${name.trim().toUpperCase()} · WEBCAM PUNCH CARD`
    : "WEBCAM PUNCH CARD";

// how full a slider is (0 to 1), for the filled part of its bar
const fill = (value, min, max) => ({
  "--fill": (value - min) / (max - min),
});

// a row of buttons where one is picked (dither size, what fills the holes)
function Choice({ label, options, value, onChange }) {
  return (
    <div className="punch-choice" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} aria-pressed={value === v} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  );
}

const COLORS = {
  dark: { paper: "#ffffff", ink: "#0005d0" },
  light: { paper: "#0005d0", ink: "#ffffff" },
};

const today = () =>
  new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

export default function PunchCard() {
  const { theme } = useTheme();
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const lumRef = useRef(null); // the latest picture, as brightness values
  // the frozen picture itself (a photo, or a copy of the last camera
  // frame), kept so zoom can re-crop it after punching
  const stillRef = useRef(null);
  const zoomRef = useRef(1.4);
  const [status, setStatus] = useState("idle"); // idle, starting, live, frozen, error
  const [error, setError] = useState("");
  const [threshold, setThreshold] = useState(0.5);
  const [dither, setDither] = useState(32); // bayer size, 0 = none
  const [invert, setInvert] = useState(false);
  const [zoom, setZoom] = useState(1.4); // crops in, so a face fills more holes
  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);
  const [hole, setHole] = useState("clear"); // what fills the holes
  const [holeColor, setHoleColor] = useState("#0005d0");
  const [name, setName] = useState("");
  const [date, setDate] = useState(today);

  // the settings + colors in one place, read by the drawing loop
  const settings = useRef({});
  useEffect(() => {
    settings.current = {
      threshold,
      dither,
      invert,
      hole,
      holeColor,
      theme,
      date,
      name,
    };
  }, [threshold, dither, invert, hole, holeColor, theme, date, name]);

  // everything drawCard / cardSvg need, from the current settings
  const cardOptions = () => {
    const s = settings.current;
    return {
      ...(COLORS[s.theme] || COLORS.dark),
      label: labelFor(s.name),
      date: s.date,
      hole: s.hole,
      holeColor: s.holeColor,
      rgb: lumRef.current?.rgb,
    };
  };
  const currentHoles = () =>
    lumRef.current ? punch(lumRef.current, settings.current) : null;

  const draw = useCallback(() => {
    drawCard(canvasRef.current, currentHoles(), cardOptions());
  }, []);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const startCamera = async () => {
    setError("");
    setStatus("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 } },
        audio: false,
      });
      streamRef.current = stream;
      const video = videoRef.current;
      video.srcObject = stream;
      // live as soon as the camera's size is known (waiting on play()
      // can hang in some browsers even though frames are coming in)
      await new Promise((resolve) => {
        if (video.readyState >= 1) resolve();
        else video.addEventListener("loadedmetadata", resolve, { once: true });
      });
      video.play().catch(() => {});
      setDate(today());
      setStatus("live");
    } catch (err) {
      stopCamera();
      setStatus("error");
      setError(
        err?.name === "NotAllowedError"
          ? "the camera is blocked. allow it in your browser's address bar, or use a photo instead."
          : "couldn't find a camera. you can use a photo instead.",
      );
    }
  };

  // live: keep turning the newest frame into a card
  useEffect(() => {
    if (status !== "live") return;
    const video = videoRef.current;
    let raf = 0;
    let last = 0;
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      if (now - last < FRAME_MS || !video.videoWidth) return;
      last = now;
      lumRef.current = sample(
        video,
        video.videoWidth,
        video.videoHeight,
        true,
        zoomRef.current,
      );
      draw();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [status, draw]);

  // not live: redraw when a setting or the theme changes
  useEffect(() => {
    if (status !== "live") draw();
  }, [
    status,
    threshold,
    dither,
    invert,
    hole,
    holeColor,
    theme,
    date,
    name,
    draw,
  ]);

  // zooming a frozen card: re-crop the kept picture
  useEffect(() => {
    const still = stillRef.current;
    if (status !== "frozen" || !still) return;
    const { source, mirror } = still;
    const w = source.naturalWidth || source.width;
    const h = source.naturalHeight || source.height;
    lumRef.current = sample(source, w, h, mirror, zoom);
    draw();
  }, [zoom, status, draw]);

  // leaving the page turns the camera off
  useEffect(() => stopCamera, []);

  // "punch it": keep this card and turn the camera off
  const capture = () => {
    // keep a copy of this frame before the camera turns off
    const video = videoRef.current;
    const still = document.createElement("canvas");
    still.width = video.videoWidth;
    still.height = video.videoHeight;
    still.getContext("2d").drawImage(video, 0, 0);
    stillRef.current = { source: still, mirror: true };
    stopCamera();
    setStatus("frozen");
  };

  const usePhoto = (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // so picking the same photo again still works
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      stopCamera();
      stillRef.current = { source: img, mirror: false };
      lumRef.current = sample(
        img,
        img.naturalWidth,
        img.naturalHeight,
        false,
        zoomRef.current,
      );
      setError("");
      setDate(today());
      setStatus("frozen");
    };
    img.src = URL.createObjectURL(file);
  };

  const save = (blob, ext) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const who = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    a.download = `punchcard-${who ? `${who}-` : ""}${date.replace(/\//g, "-")}.${ext}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // vector: the card is one shape with the corner + holes cut out of it
  const downloadSvg = () => {
    const svg = cardSvg(currentHoles(), cardOptions());
    save(new Blob([svg], { type: "image/svg+xml" }), "svg");
  };

  // picture: the holes + corner are see-through pixels
  const downloadPng = () => {
    canvasRef.current.toBlob((blob) => save(blob, "png"), "image/png");
  };

  return (
    <Page title="webcam punch card">
      <main className="punch-main">
        <header className="punch-header">
          <h2>webcam punch card</h2>
          {/* <p>
            your camera, punched into a card like the ones people used to write
            code on. dark spots get punched out. when you like it, punch it and
            download it (the holes are see-through).
          </p> */}
        </header>

        <figure className="punch-figure">
          <canvas
            ref={canvasRef}
            className="punch-canvas"
            role="img"
            aria-label={
              status === "idle" || status === "error"
                ? "a blank punch card"
                : "your picture as a punch card"
            }
          />
          <video ref={videoRef} className="punch-video" playsInline muted />
        </figure>

        <div className="punch-controls">
          {status === "live" ? (
            <button className="punch-main-button" onClick={capture}>
              ● punch it
            </button>
          ) : (
            <button
              className="punch-main-button"
              onClick={startCamera}
              disabled={status === "starting"}
            >
              {status === "frozen"
                ? "↺ retake"
                : status === "starting"
                  ? "starting camera..."
                  : "start camera"}
            </button>
          )}
          <label className="punch-file">
            or use a photo
            <input type="file" accept="image/*" onChange={usePhoto} />
          </label>
          {status === "frozen" && (
            <>
              <button className="punch-main-button" onClick={downloadSvg}>
                ↓ download svg
              </button>
              <button className="punch-main-button" onClick={downloadPng}>
                ↓ png
              </button>
            </>
          )}
        </div>

        <div className="punch-settings">
          <label className="punch-setting">
            <span>your name</span>
            <input
              type="text"
              value={name}
              maxLength={28}
              placeholder="printed on the card"
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className="punch-setting">
            <span>punch amount</span>
            <input
              type="range"
              className="punch-slider"
              min="0.15"
              max="0.85"
              step="0.01"
              value={threshold}
              style={fill(threshold, 0.15, 0.85)}
              onChange={(e) => setThreshold(Number(e.target.value))}
            />
          </label>
          <label className="punch-setting">
            <span>zoom</span>
            <input
              type="range"
              className="punch-slider"
              min="1"
              max="3"
              step="0.05"
              value={zoom}
              style={fill(zoom, 1, 3)}
              onChange={(e) => setZoom(Number(e.target.value))}
            />
          </label>
          <div className="punch-setting">
            <span>bayer dither</span>
            <Choice
              label="bayer dither size"
              options={DITHERS.map((d) => [d, d ? `${d}×${d}` : "none"])}
              value={dither}
              onChange={setDither}
            />
          </div>
          <div className="punch-setting">
            <span>holes</span>
            <Choice
              label="what fills the holes"
              options={HOLES}
              value={hole}
              onChange={setHole}
            />
            {hole === "color" && (
              <input
                type="color"
                className="punch-color"
                aria-label="hole color"
                value={holeColor}
                onChange={(e) => setHoleColor(e.target.value)}
              />
            )}
          </div>
          <label className="punch-setting punch-check">
            <input
              type="checkbox"
              checked={invert}
              onChange={(e) => setInvert(e.target.checked)}
            />
            <span>invert (punch the light spots)</span>
          </label>
        </div>

        <p className="punch-status" role="status">
          {error ||
            "everything happens in your browser. nothing is uploaded or saved."}
        </p>
        <p className="punch-learn">
          learn more:{" "}
          <a
            href="https://en.wikipedia.org/wiki/Punched_card"
            target="_blank"
            rel="noopener noreferrer"
          >
            the history of punch cards ↗
          </a>{" "}
          ·{" "}
          <a
            href="https://en.wikipedia.org/wiki/Ordered_dithering"
            target="_blank"
            rel="noopener noreferrer"
          >
            the bayer matrix (ordered dithering) ↗
          </a>
        </p>
      </main>
    </Page>
  );
}
