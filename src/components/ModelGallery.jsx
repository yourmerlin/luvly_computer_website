import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ModelViewer from "./ModelViewer.jsx";
import { Media, altFor } from "./PopupWindow.jsx";
import { openFrom } from "../windowOpen.js";

// a project's main picture that opens a full-screen window of 3D models to
// flip through (then i <br/>: one glitched body scan per hour).
//
// in the json: "models": { "label", "title", "items": [{ "path", "name", "caption" }] }
export default function ModelGallery({ poster, gallery }) {
  const items = gallery.items;
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState(0);
  const label = gallery.label || "click to see 3D models!";
  const title = gallery.title || "3D models";
  const item = items[current];
  const step = (by) =>
    setCurrent((i) => (i + by + items.length) % items.length);
  const posterRef = useRef(null);
  const windowRef = useRef(null);

  // the window grows out of the picture that was clicked
  useLayoutEffect(() => {
    if (open) openFrom(posterRef.current, windowRef.current);
  }, [open]);

  // while it's open: esc closes it, the arrow keys flip through the models,
  // and the page behind can't scroll
  useEffect(() => {
    if (!open) return;
    const onKey = (event) => {
      if (event.key === "Escape") setOpen(false);
      if (event.key === "ArrowLeft") step(-1);
      if (event.key === "ArrowRight") step(1);
    };
    window.addEventListener("keydown", onKey);
    document.documentElement.classList.add("model-gallery-open");
    return () => {
      window.removeEventListener("keydown", onKey);
      document.documentElement.classList.remove("model-gallery-open");
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <>
      <button
        ref={posterRef}
        className="model-gallery-poster"
        onClick={() => setOpen(true)}
        aria-label={`${label} ${altFor(poster)}`}
      >
        <Media path={poster} />
        <span className="interactive-poster-label">▶ {label}</span>
      </button>

      {/* drawn at the end of <body>, not inside the page: the page's paper
          shape (PageTurn.jsx) would otherwise trap a full-screen window */}
      {open &&
        createPortal(
          <div
            ref={windowRef}
            className="interactive-window model-gallery"
            role="dialog"
            aria-modal="true"
            aria-label={title}
          >
            <div className="interactive-window-bar">
              <span>{title}</span>
              <button onClick={() => setOpen(false)} aria-label="close">
                × close
              </button>
            </div>

            <div className="model-gallery-stage">
              <ModelViewer
                key={item.path}
                path={item.path}
                alt={altFor(item.path)}
              />
            </div>

            <div className="model-gallery-controls">
              <button onClick={() => step(-1)} aria-label="previous model">
                ← prev
              </button>
              <p className="model-gallery-caption" aria-live="polite">
                <strong>{item.name}</strong> {item.caption}
              </p>
              <button onClick={() => step(1)} aria-label="next model">
                next →
              </button>
            </div>
            <ol className="model-gallery-picker">
              {items.map((it, i) => (
                <li key={it.path}>
                  <button
                    className={i === current ? "is-active" : undefined}
                    onClick={() => setCurrent(i)}
                    aria-label={it.name}
                    aria-current={i === current}
                  >
                    {i + 1}
                  </button>
                </li>
              ))}
            </ol>
          </div>,
          document.body,
        )}
    </>
  );
}
