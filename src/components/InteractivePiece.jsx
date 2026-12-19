import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import asset from "../asset.js";
import { openFrom } from "../windowOpen.js";

// a whole interactive web piece (its own built site in public/, like
// work_imgs/then_i_break/theni_visualization/index.html) shown on a project page.
// the page shows a small live preview of its first screen; the button opens
// the whole thing in a full-screen window.
//
// in the json: "interactive": { "title", "text", "src", "label" }
export default function InteractivePiece({ piece }) {
  const [open, setOpen] = useState(false);
  const src = asset(piece.src);
  const label = piece.label || "click to view + interact";
  const posterRef = useRef(null);
  const windowRef = useRef(null);

  // the window grows out of the preview
  useLayoutEffect(() => {
    if (open) openFrom(posterRef.current, windowRef.current);
  }, [open]);

  // the preview hides the wand cursor while hovered (see below). make sure
  // that never gets stuck: clear it when the full window opens or the
  // page changes
  useEffect(() => {
    document.documentElement.classList.remove("interactive-hover");
  }, [open]);
  useEffect(
    () => () => document.documentElement.classList.remove("interactive-hover"),
    [],
  );

  // while it's open: esc closes it, the page behind can't scroll, and the
  // wand cursor hides (it can't follow the mouse inside the piece anyway)
  useEffect(() => {
    if (!open) return;
    const onKey = (event) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    document.documentElement.classList.add("interactive-open");
    return () => {
      window.removeEventListener("keydown", onKey);
      document.documentElement.classList.remove("interactive-open");
    };
  }, [open]);

  const paragraphs = [].concat(piece.text || []).filter(Boolean);

  return (
    <section className="project-detail-row interactive-piece">
      <div className="project-detail-box project-detail-words">
        <h3>{piece.title || "interactive"}</h3>
        {paragraphs.map((text) => (
          <p key={text}>{text}</p>
        ))}
        <div className="interactive-actions">
          <button
            className="model-viewer-toggle interactive-open-button"
            onClick={() => setOpen(true)}
          >
            {label}
          </button>
        </div>
      </div>

      {/* the piece's real first screen, running live and small, so its
          animations and hover effects show right on the page. the wand
          cursor can't follow the mouse inside it, so it steps aside while
          the mouse is over the preview. */}
      <div
        ref={posterRef}
        className="interactive-poster"
        onMouseEnter={() =>
          document.documentElement.classList.add("interactive-hover")
        }
        onMouseLeave={() =>
          document.documentElement.classList.remove("interactive-hover")
        }
      >
        {!open && (
          <iframe
            src={src}
            title={`${piece.title || "interactive piece"} (preview)`}
            loading="lazy"
            tabIndex={-1}
          />
        )}
        <button
          className="interactive-poster-label"
          onClick={() => setOpen(true)}
        >
          ▶ {label}
        </button>
      </div>

      {/* drawn at the end of <body>, not inside the page: the page's paper
          shape (PageTurn.jsx) would otherwise trap a full-screen window */}
      {open &&
        createPortal(
          <div
            ref={windowRef}
            className="interactive-window"
            role="dialog"
            aria-modal="true"
            aria-label={piece.title || "interactive piece"}
          >
            <div className="interactive-window-bar">
              <span>{piece.title || "interactive"}</span>
              <button onClick={() => setOpen(false)} aria-label="close">
                × close
              </button>
            </div>
            <iframe
              src={src}
              title={piece.title || "interactive piece"}
              allow="fullscreen"
            />
          </div>,
          document.body,
        )}
    </section>
  );
}
