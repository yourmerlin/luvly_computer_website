import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router";
import PopupWindow, { Media, altFor, mediaSrc } from "./PopupWindow.jsx";
import { readSection } from "./ProjectDetail.jsx";
import { isModel } from "./ModelViewer.jsx";
import ScrambleText from "./ScrambleText.jsx";
import { projectPath, saveListScroll } from "../projectPath.js";

const SLIDE_MS = 5500; // time between slides on a home card (includes the 3s slide)
const FIRST_SLIDE_MS = 300; // wait before the first slide after hovering

// one picture or video on a card (videos play on their own like gifs,
// muted so browsers allow autoplay)
function CardMedia({ path }) {
  return /\.(webm|mp4)$/i.test(path) ? (
    <video
      src={mediaSrc(path)}
      aria-label={altFor(path)}
      autoPlay
      muted
      loop
      playsInline
    />
  ) : (
    <img src={mediaSrc(path)} alt={altFor(path)} />
  );
}

// home cards: the main piece first, the reflection pieces lined up to its
// right. while `playing` (the card is hovered or focused) the row slides
// along one piece at a time, and slides back to the start when it stops.
// no buttons, since the whole card is a link to the project page.
function CardCarousel({ items, playing }) {
  const boxRef = useRef(null);
  const trackRef = useRef(null);
  const [current, setCurrent] = useState(0);
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    if (!playing) {
      setCurrent(0);
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const next = () => setCurrent((i) => (i + 1) % items.length);
    // first slide starts soon after hovering, then the slow pace
    let timer = setTimeout(function step() {
      next();
      timer = setTimeout(step, SLIDE_MS);
    }, FIRST_SLIDE_MS);
    return () => clearTimeout(timer);
  }, [items.length, playing]);

  // slide so the current piece sits at the left edge, but never past the
  // point where the last piece lines up with the right edge
  useLayoutEffect(() => {
    const box = boxRef.current;
    const track = trackRef.current;
    const slide = track?.children[current];
    if (!box || !slide) return;
    const end = Math.max(0, track.scrollWidth - box.clientWidth);
    setOffset(Math.min(slide.offsetLeft, end));
  }, [current]);

  return (
    <div className="card-carousel" ref={boxRef}>
      <div
        className="card-carousel-track"
        ref={trackRef}
        style={{ transform: `translateX(${-offset}px)` }}
      >
        {items.map((path) => (
          <CardMedia key={path} path={path} />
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
