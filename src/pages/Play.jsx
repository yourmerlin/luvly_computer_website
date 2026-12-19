import { useState } from "react";
import Page from "../components/Page.jsx";
import PopupWindow, { Media } from "../components/PopupWindow.jsx";
import asset from "../asset.js";
import folders from "../data/play.json";

function webPoints(count) {
  if (count === 1) return [{ x: 50, y: 50 }];
  const outer = count > 9 ? Math.ceil(count * 0.6) : count;
  return Array.from({ length: count }, (_, i) => {
    const inner = i >= outer;
    const ringSize = inner ? count - outer : outer;
    const slot = inner ? i - outer : i;
    const angle =
      (slot / ringSize) * Math.PI * 2 + (inner ? 0.6 : -Math.PI / 2);
    const radius = inner ? 0.18 : 0.36;
    const wobble = Math.sin(i * 12.9898) * 0.04;
    return {
      x: 50 + Math.cos(angle) * (radius + wobble) * 100,
      y: 50 + Math.sin(angle) * (radius + wobble) * 100,
    };
  });
}

function webLines(points) {
  const seen = new Set();
  const lines = [];
  points.forEach((point, i) => {
    points
      .map((other, j) => ({
        j,
        d: Math.hypot(other.x - point.x, other.y - point.y),
      }))
      .filter(({ j }) => j !== i)
      .sort((a, b) => a.d - b.d)
      .slice(0, 3)
      .forEach(({ j }) => {
        const key = [Math.min(i, j), Math.max(i, j)].join("-");
        if (seen.has(key)) return;
        seen.add(key);
        lines.push([point, points[j]]);
      });
  });
  return lines;
}

function FolderWindow({ folder, onClose }) {
  const points = webPoints(folder.media.length);
  const lines = webLines(points);
  const size =
    folder.media.length <= 2
      ? "large"
      : folder.media.length <= 6
        ? "medium"
        : "small";

  return (
    <PopupWindow title={folder.name} items={folder.media} onClose={onClose}>
      {(zoom) => (
        <div className={`play-web play-web-${size}`}>
          <svg
            className="play-web-lines"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            {lines.map(([a, b], i) => (
              <line
                key={i}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                vectorEffect="non-scaling-stroke"
                style={{ animationDelay: `${i * 40}ms` }}
              />
            ))}
          </svg>

          {folder.media.map((path, i) => (
            <button
              key={path}
              className="play-piece"
              style={{
                left: `${points[i].x}%`,
                top: `${points[i].y}%`,
                animationDelay: `${i * 60}ms`,
              }}
              onClick={() => zoom(path)}
            >
              <Media path={path} />
            </button>
          ))}
        </div>
      )}
    </PopupWindow>
  );
}

export default function Play() {
  const [open, setOpen] = useState(null);

  return (
    <Page title="play" cloud>
      <main className="play-desktop">
        {folders.map((folder) => (
          <button
            key={folder.name}
            className="play-folder"
            style={{ left: `${folder.x}%`, top: `${folder.y}%` }}
            onClick={() => setOpen(folder)}
          >
            <img src={asset("play_imgs/mac_folder.webp")} alt="" />
            <span>{folder.name}</span>
          </button>
        ))}
      </main>
      {open && <FolderWindow folder={open} onClose={() => setOpen(null)} />}
    </Page>
  );
}
