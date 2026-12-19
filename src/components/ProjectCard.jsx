import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import PopupWindow, { Media, altFor, mediaSrc } from "./PopupWindow.jsx";
import { readSection } from "./ProjectDetail.jsx";
import { isModel } from "./ModelViewer.jsx";
import ScrambleText from "./ScrambleText.jsx";
import { projectPath, saveListScroll } from "../projectPath.js";

const SCROLL_SPEED = 40; // px per second while a home card is hovered
const RAMP = 1.5; // how quickly it speeds up to that (higher = quicker)
const EASE_OUT = 1.2; // how quickly it slows to a stop afterwards (lower = longer glide)

// one picture or video on a card (videos play on their own like gifs,
// muted so browsers allow autoplay)
// hidden: a repeat copy, so screen readers skip it
function CardMedia({ path, hidden = false }) {
  const alt = hidden ? "" : altFor(path);
  return /\.(webm|mp4)$/i.test(path) ? (
    <video
      src={mediaSrc(path)}
      aria-label={hidden ? undefined : alt}
      aria-hidden={hidden || undefined}
      autoPlay
      muted
      loop
      playsInline
    />
  ) : (
    <img src={mediaSrc(path)} alt={alt} />
  );
}

// home cards: the main piece first, the reflection pieces lined up to its
// right. while `playing` (the card is hovered or focused) the row glides
// left at a steady pace, round and round without stopping: the row is there
// twice, so when the first copy has scrolled out the second looks the same
// and it wraps back without a jump. when the hover ends it glides to a stop
// where it is. no buttons, since the whole card is a link to the project page.
function CardCarousel({ items, playing }) {
  const trackRef = useRef(null);
  const pos = useRef(0); // how far it has scrolled, in px
  const speed = useRef(0);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!playing && speed.current === 0) return;

    let frame = 0;
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min(now - last, 50) / 1000;
      last = now;
      // one full set of pieces (where the copy starts)
      const loop = track.children[items.length]?.offsetLeft || 0;
      // speeds up gently to a steady pace while hovered; slows gently to a
      // stop when the hover ends
      const goal = playing ? SCROLL_SPEED : 0;
      const rate = playing ? RAMP : EASE_OUT;
      speed.current += (goal - speed.current) * Math.min(1, dt * rate);
      if (!playing && speed.current < 0.5) speed.current = 0;
      pos.current += speed.current * dt;
      if (loop > 0 && pos.current >= loop) pos.current -= loop;
      track.style.transform = `translateX(${-pos.current}px)`;
      if (playing || speed.current > 0) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [items.length, playing]);

  return (
    <div className="card-carousel">
      <div className="card-carousel-track" ref={trackRef}>
        {items.map((path) => (
          <CardMedia key={path} path={path} />
        ))}
        {items.map((path) => (
          <CardMedia key={`again-${path}`} path={path} hidden />
        ))}
      </div>
    </div>
  );
}

// detailed: the card links to the project's own page (<base>/<slug>, e.g.
// /work/computers-json). otherwise clicking it opens a small pop-up.
// compact: just the picture, title and tools (the home page), no description
export default function ProjectCard({
  project,
  detailed = false,
  compact = false,
  base = "/work",
}) {
  // the card shows "thumbnail" if there is one (needed when "media" is a 3D
  // model, which can't be a card picture), otherwise "media"
  const cardMedia = project.thumbnail || project.media;
  // compact (home) cards: the main piece, then the reflection pieces
  const slides = compact
    ? [
        ...new Set([
          cardMedia,
          ...readSection(project.reflection, "reflection").media,
        ]),
      ].filter((path) => path && !isModel(path))
    : [];
  const [open, setOpen] = useState(false);
  // the carousel slides while the card is hovered or focused. phones can't
  // hover, so there it just plays
  const [hovered, setHovered] = useState(false);
  const [canHover] = useState(() => window.matchMedia("(hover: hover)").matches);
  const hoverProps = {
    onMouseEnter: () => setHovered(true),
    onMouseLeave: () => setHovered(false),
    onFocus: () => setHovered(true),
    onBlur: () => setHovered(false),
  };

  // the description can be a string, a list of paragraphs, or
  // { description_text, description_media } in the json
  const paragraphs = readSection(project.description, "description").text;

  // keyboard users can open the card with enter or space
  const openOnKey = (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setOpen(true);
    }
  };

  const cardContents = (
    <>
        {/* media is optional: projects without an image yet just skip it */}
        {slides.length > 1 ? (
          <div className="project-card-media">
            <CardCarousel items={slides} playing={hovered || !canHover} />
          </div>
        ) : (
          cardMedia && (
            <div className="project-card-media">
              <CardMedia path={cardMedia} />
            </div>
          )
        )}

        <div className="project-card-text">
          <h3>
            <ScrambleText text={project.title} active={hovered} />
          </h3>
          {/* status and tools are optional */}
          {project.status && <p className="status">[{project.status}]</p>}
          {project.tools && (
            <ul className="tags">
              {project.tools.map((tag) => (
                <li className="tag" key={tag}>
                  {tag}
                </li>
              ))}
            </ul>
          )}
          {/* only the first few lines show here; the full write-up is on
              the project's page (or in the pop-up) */}
          {!compact && paragraphs.length > 0 && (
            <p className="project-card-description">{paragraphs.join(" ")}</p>
          )}
        </div>
    </>
  );

  // a real link: opens the project's page, and works with
  // ctrl/cmd-click (new tab) and right-click "copy link"
  if (detailed) {
    return (
      <Link
        className={compact ? "project-card project-card-compact" : "project-card"}
        to={projectPath(project, base)}
        aria-label={`open ${project.title}`}
        onClick={saveListScroll}
        {...hoverProps}
      >
        {cardContents}
      </Link>
    );
  }

  return (
    <>
      <article
        className="project-card"
        role="button"
        tabIndex={0}
        aria-label={`open ${project.title}`}
        onClick={() => setOpen(true)}
        onKeyDown={openOnKey}
        {...hoverProps}
      >
        {cardContents}
      </article>

      {/* kept outside the <article> so clicks inside the pop-up (like ×)
          don't bubble up to the card and open it again */}
      {open && (
        <PopupWindow
          title={project.title}
          onClose={() => setOpen(false)}
        >
          {(zoom) => (
            <div className="project-popup">
              <div className="project-popup-main">
                {project.media && (
                  <button
                    className="project-popup-media"
                    onClick={() => zoom(project.media, [project.media])}
                    aria-label={`see it bigger: ${altFor(project.media)}`}
                  >
                    <Media path={project.media} />
                  </button>
                )}
                <div className="project-popup-info">
                  {project.status && (
                    <p className="status">[{project.status}]</p>
                  )}
                  {project.tools && (
                    <ul className="tags">
                      {project.tools.map((tag) => (
                        <li className="tag" key={tag}>
                          {tag}
                        </li>
                      ))}
                    </ul>
                  )}
                  {paragraphs.map((text) => (
                    <p key={text}>{text}</p>
                  ))}
                  {project.links && (
                    <a
                      className="project-card-link"
                      href={project.links}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      visit the project -&gt;
                    </a>
                  )}
                </div>
              </div>

              {/* "gallery" in the json: the process pieces, in the order listed */}
              {project.gallery && (
                <>
                  <h4 className="project-popup-heading">the process</h4>
                  <div className="gallery-grid">
                    {project.gallery.map((path) => (
                      <button
                        key={path}
                        className="gallery-piece"
                        onClick={() => zoom(path, project.gallery)}
                      >
                        <Media path={path} />
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </PopupWindow>
      )}
    </>
  );
}
