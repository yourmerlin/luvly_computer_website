import { useEffect, useRef, useState } from "react";
import { useZoom } from "./PopupWindow.jsx";
import FolderWeb from "./FolderWeb.jsx";

// regular mode on the play page: the folders stacked like file folders,
// each a box with its name on a wide tab. hover, scroll or ↑ / ↓ flips
// through them (the current one lifts and glows pink). click one and it opens right
// there: its box grows to fit its pieces, pushing the folders below it
// down. click its tab again (or esc) to close it.

const WHEEL_STEP = 60; // how much scrolling flips one file

const pad = (n) => String(n).padStart(3, "0");

export default function FileDrawer({ folders }) {
  const [active, setActive] = useState(0); // the current one (index)
  const [openIndex, setOpenIndex] = useState(null); // the opened one
  const buttons = useRef([]);
  const files = useRef([]);
  const drawerRef = useRef(null);
  const activeRef = useRef(0); // the same as active, for the wheel listener
  const isOpenRef = useRef(false);
  useEffect(() => {
    activeRef.current = active;
    isOpenRef.current = openIndex !== null;
  }, [active, openIndex]);

  // pieces in an open folder can still be clicked to see them big
  const { zoom, isZoomed, zoomLayer } = useZoom([], { page: true });

  const go = (i, focus = false) => {
    const next = Math.max(0, Math.min(folders.length - 1, i));
    setActive(next);
    if (focus) buttons.current[next]?.focus();
  };

  const toggle = (i) => {
    setActive(i);
    setOpenIndex((open) => (open === i ? null : i));
  };

  // once a folder opens, bring it into view (after it has grown)
  useEffect(() => {
    if (openIndex === null) return;
    const file = files.current[openIndex];
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const timer = setTimeout(
      () =>
        file?.scrollIntoView({
          behavior: still.matches ? "auto" : "smooth",
          block: "nearest",
        }),
      still.matches ? 0 : 350,
    );
    return () => clearTimeout(timer);
  }, [openIndex]);

  // esc closes the open folder (unless a piece is zoomed: esc closes that)
  useEffect(() => {
    if (openIndex === null || isZoomed) return;
    const onKey = (e) => {
      if (e.key === "Escape") {
        buttons.current[openIndex]?.focus();
        setOpenIndex(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openIndex, isZoomed]);

  // scrolling over the drawer flips files; at either end, or while a
  // folder is open, the page scrolls like normal. (a real listener with
  // passive: false, since react's onWheel can't stop the page scrolling)
  useEffect(() => {
    const box = drawerRef.current;
    const last = folders.length - 1;
    let total = 0;
    const onWheel = (e) => {
      if (isOpenRef.current) return;
      const current = activeRef.current;
      const atEnd =
        (e.deltaY < 0 && current === 0) || (e.deltaY > 0 && current === last);
      if (atEnd) return;
      e.preventDefault();
      total += e.deltaY;
      if (Math.abs(total) < WHEEL_STEP) return;
      const next = current + Math.sign(total);
      total = 0;
      activeRef.current = next;
      setActive(next);
    };
    box.addEventListener("wheel", onWheel, { passive: false });
    return () => box.removeEventListener("wheel", onWheel);
  }, [folders.length]);

  const onKey = (e) => {
    if (!e.target.classList.contains("drawer-tab")) return;
    if (e.key === "ArrowDown" || e.key === "ArrowRight") {
      e.preventDefault();
      go(active + 1, true);
    } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
      e.preventDefault();
      go(active - 1, true);
    }
  };

  return (
    <div className="drawer" ref={drawerRef} onKeyDown={onKey}>
      <div className="drawer-files" role="list" aria-label="folders">
        {folders.map((folder, i) => {
          const isOpen = i === openIndex;
          // later folders sit in front (their tab covers the one behind)
          const style = { zIndex: i };
          const classes = ["drawer-file"];
          if (isOpen) classes.push("is-open");
          if (i === active) classes.push("is-active");
          return (
            <div
              key={folder.name}
              ref={(el) => (files.current[i] = el)}
              className={classes.join(" ")}
              style={style}
              role="listitem"
            >
              <button
                ref={(el) => (buttons.current[i] = el)}
                className="drawer-tab"
                onMouseEnter={() => go(i)}
                onFocus={() => go(i)}
                onClick={() => toggle(i)}
                aria-expanded={isOpen}
                aria-label={`${folder.name}, ${folder.media.length} pieces`}
              >
                <span className="drawer-tab-name">{folder.name}</span>
                {/* filed in order: 001, 002, ... */}
                <span className="drawer-tab-num">{pad(i + 1)}</span>
              </button>
              {/* the folder's front panel (just its top edge shows); clicking
                  it opens the folder too */}
              {!isOpen && (
                <div
                  className="drawer-front"
                  aria-hidden="true"
                  onClick={() => toggle(i)}
                />
              )}
              {/* what's inside: only drawn while it's open */}
              {isOpen && (
                <div className="drawer-body">
                  <FolderWeb folder={folder} zoom={zoom} />
                </div>
              )}
            </div>
          );
        })}
      </div>
      <p className="drawer-hint">
        {openIndex === null
          ? "scroll or ↑ ↓ to flip through · click a file to open it"
          : "click its tab again (or esc) to close it"}
      </p>
      {zoomLayer}
    </div>
  );
}
