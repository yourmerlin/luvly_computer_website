import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Media, altFor, mediaSrc, useZoom } from "./PopupWindow.jsx";
import ModelViewer, { isModel } from "./ModelViewer.jsx";
import ModelGallery from "./ModelGallery.jsx";
import InteractivePiece from "./InteractivePiece.jsx";

const asList = (value) => [].concat(value || []).filter(Boolean);

// a section is { <name>_text, <name>_media } (plain text also works),
// or { <name>_steps: [{ text, media }] } where each paragraph goes with
// its own pieces. stepOf[i] says which step media piece i belongs to.
export function readSection(value, name) {
  if (!value) return { text: [], media: [], stepOf: null };
  if (typeof value === "string" || Array.isArray(value)) {
    return { text: asList(value), media: [], stepOf: null };
  }
  const steps = value[`${name}_steps`];
  if (Array.isArray(steps)) {
    const text = [];
    const media = [];
    const stepOf = [];
    steps.forEach((step, s) => {
      text.push(step.text || "");
      asList(step.media).forEach((path) => {
        media.push(path);
        stepOf.push(s);
      });
    });
    return { text, media, stepOf };
  }
  return {
    text: asList(value[`${name}_text`]),
    media: asList(value[`${name}_media`]),
    stepOf: null,
  };
}

function fullUrl(url) {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

// one clickable piece: hover scales it up with a shadow.
// group: the pieces the zoom arrows flip through (just this one if left out)
function Piece({ path, zoom, group = [path] }) {
  // a 3D model is played with in place (dragging it spins it), so it
  // doesn't open the zoomed view on click
  if (isModel(path)) {
    return (
      <section className="project-detail-model">
        <ModelViewer path={path} alt={altFor(path)} />
      </section>
    );
  }
  return (
    <section
      className="project-detail-piece"
      onClick={(event) => zoom(path, group, event.currentTarget)}
      aria-label={`zoom in: ${altFor(path)}`}
    >
      <Media path={path} />
    </section>
  );
}

// where the track has to scroll so slide i sits in its middle
function centerOf(track, i) {
  const slide = track.children[i];
  const trackBox = track.getBoundingClientRect();
  const slideBox = slide.getBoundingClientRect();
  return (
    track.scrollLeft +
    (slideBox.left - trackBox.left) -
    (trackBox.width - slideBox.width) / 2
  );
}

// whichever slide is closest to the middle of the track
function closestToMiddle(track) {
  const trackBox = track.getBoundingClientRect();
  const middle = trackBox.left + trackBox.width / 2;
  let best = 0;
  let bestDistance = Infinity;
  [...track.children].forEach((slide, i) => {
    const box = slide.getBoundingClientRect();
    const distance = Math.abs(box.left + box.width / 2 - middle);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = i;
    }
  });
  return best;
}

// a sideways-scrolling row of pieces with dots underneath. move it by
// swiping, the scroll wheel, the dots, or clicking either side.
// it loops: the pieces are drawn three times in a row and we stay in the
// middle copy. whenever the scroll stops in the first or last copy, it jumps
// (instantly, no animation) to the same piece in the middle copy.
// onChange(i): told which piece (0..n-1) is in the middle whenever it changes
function Carousel({ items, zoom, single = false, onChange }) {
  const trackRef = useRef(null);
  const settleTimer = useRef(null);
  const touching = useRef(false); // finger on the track (phones)
  const n = items.length;
  const [current, setCurrent] = useState(n); // first piece of the middle copy

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  useEffect(() => {
    if (n > 0) onChangeRef.current?.(current % n);
  }, [current, n]);

  // jump without animating (no smooth scroll, no blur fade)
  const jumpTo = (i) => {
    const track = trackRef.current;
    if (!track) return;
    track.classList.add("is-jumping");
    flushSync(() => setCurrent(i));
    track.scrollTo({ left: centerOf(track, i), behavior: "instant" });
    void track.offsetWidth; // apply the styles before turning transitions back on
    requestAnimationFrame(() => track.classList.remove("is-jumping"));
  };

  // start with the first piece in the middle
  useLayoutEffect(() => {
    const track = trackRef.current;
    if (n > 1 && track) {
      track.scrollTo({ left: centerOf(track, n), behavior: "instant" });
    }
    return () => clearTimeout(settleTimer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);

  // scrolling in any direction (wheel up/down, trackpad up/down/sideways)
  // moves the carousel one piece at a time while you're hovering it, instead
  // of scrolling the page. down or right = next, up or left = back.
  // the glide is animated by hand (requestAnimationFrame) with snapping off,
  // because the browser's own smooth scroll gets cancelled by snapping when
  // the wheel is over the track.
  const carouselRef = useRef(null);
  useEffect(() => {
    const box = carouselRef.current;
    const track = trackRef.current;
    if (n < 2 || !box || !track) return;
    let lastStep = 0;
    let frame = null; // the running animation, if any
    let target = null; // the slide it's heading to

    const glideTo = (i) => {
      cancelAnimationFrame(frame);
      target = i;
      const from = track.scrollLeft;
      const to = centerOf(track, i);
      const start = performance.now();
      const duration = 350;
      track.classList.add("is-gliding"); // no snapping mid-glide
      const tick = (now) => {
        const t = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - t, 3); // ease-out
        track.scrollLeft = from + (to - from) * eased;
        if (t < 1) {
          frame = requestAnimationFrame(tick);
        } else {
          frame = null;
          target = null;
          track.classList.remove("is-gliding");
        }
      };
      frame = requestAnimationFrame(tick);
    };

    const onWheel = (event) => {
      // whichever way the scroll mostly went
      const delta =
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
          ? event.deltaX
          : event.deltaY;
      if (delta === 0) return;
      event.preventDefault(); // keep the page (and the track) from scrolling too
      // one wheel flick fires lots of events: only step once per 300ms
      const now = Date.now();
      if (now - lastStep < 300) return;
      lastStep = now;
      // start from where it's heading (mid-glide) or where it is now
      let from = target ?? closestToMiddle(track);
      // drifted into the first/last copy? hop back to the middle copy first
      // so non-stop scrolling can't run off the end of the row
      if (from < n || from >= 2 * n) {
        cancelAnimationFrame(frame);
        track.classList.remove("is-gliding");
        from = (from % n) + n;
        jumpTo(from);
      }
      glideTo(from + (delta > 0 ? 1 : -1));
    };
    // passive: false is what lets preventDefault stop the page scroll
    box.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      box.removeEventListener("wheel", onWheel);
      cancelAnimationFrame(frame);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);

  if (n === 0) return null;
  // one piece needs no carousel
  if (n === 1) {
    return (
      <div className="project-detail-single">
        <Piece path={items[0]} zoom={zoom} />
      </div>
    );
  }

  const slides = [...items, ...items, ...items];

  const goTo = (i) => {
    const track = trackRef.current;
    track.scrollTo({ left: centerOf(track, i), behavior: "smooth" });
  };

  // once scrolling stops, move back into the middle copy if needed
  const settle = () => {
    const track = trackRef.current;
    if (!track) return;
    const i = closestToMiddle(track);
    if (i < n || i >= 2 * n) jumpTo((i % n) + n);
  };


  const onScroll = () => {
    setCurrent(closestToMiddle(trackRef.current));
    clearTimeout(settleTimer.current);
    // never jump while a finger is still dragging (a pause mid-swipe
    // would otherwise yank the row out from under it)
    if (!touching.current) settleTimer.current = setTimeout(settle, 150);
  };

  const onTouchStart = () => {
    touching.current = true;
    clearTimeout(settleTimer.current);
  };
  // after letting go, the row may still glide (momentum); onScroll restarts
  // the timer while it does, so the jump only happens once it really stops
  const onTouchEnd = () => {
    touching.current = false;
    clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(settle, 150);
  };

  return (
    <div
      className={single ? "carousel carousel-single" : "carousel"}
      ref={carouselRef}
    >
      <div className="carousel-row">
        {/* invisible click areas on each side: no arrow drawn, but clicking
            the left/right edge still moves the carousel */}
        <button
          className="carousel-side"
          aria-label="previous"
          onClick={() => goTo(current - 1)}
        />
        <div
          className="carousel-track"
          ref={trackRef}
          onScroll={onScroll}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          onTouchCancel={onTouchEnd}
        >
          {slides.map((path, i) => (
            <div
              className={
                i === current ? "carousel-slide is-current" : "carousel-slide"
              }
              key={`${i}-${path}`}
            >
              <Piece path={path} zoom={zoom} group={items} />
            </div>
          ))}
        </div>
        <button
          className="carousel-side"
          aria-label="next"
          onClick={() => goTo(current + 1)}
        />
      </div>
      <div className="carousel-dots">
        {items.map((path, i) => (
          <button
            key={path}
            className={
              i === current % n ? "carousel-dot is-active" : "carousel-dot"
            }
            aria-label={`go to piece ${i + 1}`}
            onClick={() => goTo(current - (current % n) + i)}
          />
        ))}
      </div>
    </div>
  );
}

// one section of the write-up: the label on the left, the writing on the
// right, and the section's pieces full width underneath
function Section({ heading, children, media }) {
  return (
    <section className="project-detail-section">
      <div className="project-detail-split">
        {heading}
        <div className="project-detail-text">{children}</div>
      </div>
      {media}
    </section>
  );
}

// a section made of steps: only the text for the piece in the middle of the
// carousel shows, and it swaps as you scroll through the pieces
function StepSection({ heading, section, zoom }) {
  const [piece, setPiece] = useState(0);
  const step = section.stepOf[piece] ?? 0;
  return (
    <Section
      heading={heading}
      media={<Carousel items={section.media} zoom={zoom} onChange={setPiece} />}
    >
      {/* every step's text sits in the same spot and only the current one
          is visible, so the box is always as tall as the longest step and
          the carousel doesn't jump up and down while you scroll it */}
      <div className="project-detail-steps" aria-live="polite">
        {section.text.map((text, s) => (
          <p
            key={s}
            className={
              s === step ? "project-detail-step is-active" : "project-detail-step"
            }
            aria-hidden={s !== step}
          >
            {text}
          </p>
        ))}
      </div>
    </Section>
  );
}

// the write-up for one project, shown on its own page (pages/ProjectPage.jsx)
export default function ProjectDetail({ project }) {
  const { zoom, zoomLayer } = useZoom([], { page: true });
  // work.json calls them "tools", experiments.json calls them "tags"
  const tools = asList(project.tools || project.tags);
  // work.json calls it "links", research.json calls it "link".
  // "github" (optional) adds a second button for the code
  const link = project.links || project.link;
  const description = readSection(project.description, "description");

  const context = readSection(project.context, "context");
  const process = readSection(project.process, "process");
  const reflection = readSection(project.reflection, "reflection");
  // "gallery": a plain list of pieces, shown as one more carousel.
  // "galleries": several, each { title, media, text (optional) }, and each
  // gets its own section with the title as its heading
  const gallery = { text: [], media: asList(project.gallery), stepOf: null };
  // a gallery's "link" (or "link-1", "link-2"...) makes its title clickable:
  // a web address, or a file in public/ like a slideshow pdf
  const galleryLink = (g) => {
    const key = Object.keys(g).find((k) => k === "link" || k.startsWith("link-"));
    const url = key && asList(g[key])[0];
    if (!url) return null;
    return /^https?:\/\//i.test(url) ? url : mediaSrc(url);
  };
  const galleries = asList(project.galleries).map((g) => [
    g.title || "gallery",
    { text: asList(g.text), media: asList(g.media), stepOf: null },
    galleryLink(g),
  ]);
  const has = (s) => s.text.length > 0 || s.media.length > 0;

  const paragraphs = (list) => list.map((text) => <p key={text}>{text}</p>);

  return (
    <>
        <article className="project-detail project-page">
          <div className="project-detail-scroll">
            {/* main media, full width on top */}
            {project.media && (
              <div className="project-detail-media project-detail-hero">
                {/* "models" in the json: the picture opens a window of 3D
                    models to flip through instead of zooming in */}
                {project.models ? (
                  <ModelGallery poster={project.media} gallery={project.models} />
                ) : (
                  <Piece path={project.media} zoom={zoom} />
                )}
              </div>
            )}
            {/* row 1 (under the media): title | timeline | tools.
             */}
            <header className="project-detail-header">
              <div className="project-detail-box">
                <span className="project-detail-label">title</span>
                <h2>{project.title}</h2>
                {(link || project.github) && (
                  <div className="project-detail-links">
                    {link && (
                      <a
                        className="project-detail-link"
                        href={fullUrl(link)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        visit the project ↗
                      </a>
                    )}
                    {project.github && (
                      <a
                        className="project-detail-link"
                        href={fullUrl(project.github)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        view the code ↗
                      </a>
                    )}
                  </div>
                )}
              </div>
              {/* experiments have a status ("in-progress", "done")
                  instead of a timeline */}
              {!project.timeline && project.status ? (
                <div className="project-detail-box">
                  <span className="project-detail-label">status</span>
                  <p>{project.status}</p>
                </div>
              ) : (
                <div className="project-detail-box">
                  <span className="project-detail-label">timeline</span>
                  <p>{project.timeline || "—"}</p>
                </div>
              )}
              <div className="project-detail-box">
                <span className="project-detail-label">tools</span>
                {tools.length > 0 ? (
                  <ul className="tags">
                    {tools.map((tool) => (
                      <li className="tag" key={tool}>
                        {tool}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>—</p>
                )}
              </div>
            </header>

            {/* each section: label | writing, then its pieces full width
                underneath. description + context show one piece at a time,
                process + reflection (+ galleries) three across */}
            {[
              ["description", description, null, true],
              ["context", context, null, true],
              ["interactive"],
              ["process", process],
              ["reflection", reflection],
              ["gallery", gallery],
              ...galleries,
            ].map(([name, s, href, single]) => {
              // an interactive piece (its own little site) people can open
              // and play with: after the context, so the page explains how
              // it works before you try it
              if (name === "interactive") {
                return (
                  project.interactive && (
                    <InteractivePiece key={name} piece={project.interactive} />
                  )
                );
              }
              if (!has(s)) return null;
              const heading = href ? (
                <h3>
                  <a
                    className="project-detail-title-link"
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {name} ↗
                  </a>
                </h3>
              ) : (
                <h3>{name}</h3>
              );
              if (s.stepOf && s.media.length > 0) {
                return (
                  <StepSection
                    key={name}
                    heading={heading}
                    section={s}
                    zoom={zoom}
                  />
                );
              }
              return (
                <Section
                  key={name}
                  heading={heading}
                  media={
                    s.media.length > 0 && (
                      <Carousel items={s.media} zoom={zoom} single={single} />
                    )
                  }
                >
                  {paragraphs(s.text)}
                </Section>
              );
            })}
          </div>
        </article>
        {/* click a piece to see it big, click around it to go back */}
        {zoomLayer}
    </>
  );
}
