import { useEffect, useState } from "react";
import Page from "../components/Page.jsx";
import PopupWindow, { useZoom } from "../components/PopupWindow.jsx";
import FolderWeb from "../components/FolderWeb.jsx";
import TypeText from "../components/TypeText.jsx";
import Terminal from "../components/Terminal.jsx";
import FileDrawer from "../components/FileDrawer.jsx";
import folders from "../data/play.json";

// a folder opened from the terminal: its web in a pop-up window
function FolderWindow({ folder, onClose }) {
  return (
    <PopupWindow title={folder.name} items={folder.media} onClose={onClose}>
      {(zoom) => <FolderWeb folder={folder} zoom={zoom} />}
    </PopupWindow>
  );
}

// first thing on the play page: pick how to explore.
// buttons, or press s / r
function ModeQuestion({ onPick }) {
  const [asked, setAsked] = useState(false); // the question shows once typed

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.("input, textarea")) return;
      if (e.key.toLowerCase() === "s") onPick("software");
      if (e.key.toLowerCase() === "r") onPick("regular");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onPick]);

  return (
    <section className="play-question" aria-labelledby="play-question-text">
      <p className="play-question-line">
        <TypeText
          text="> entering my terminal..."
          speed={45}
          delay={200}
          onDone={() => setAsked(true)}
        />
      </p>
      <div
        className={asked ? "play-question-ask is-shown" : "play-question-ask"}
      >
        <h2 id="play-question-text">software mode or regular?</h2>
        <div className="play-question-buttons">
          <button onClick={() => onPick("software")}>
            [ <u>s</u>oftware ]
          </button>
          <button onClick={() => onPick("regular")}>
            [ <u>r</u>egular ]
          </button>
        </div>
        <p className="play-question-hint">
          software: type commands to find things. regular: click the folders.
        </p>
      </div>
    </section>
  );
}

// switch between the two modes once one is picked
function ModeSwitch({ mode, onPick }) {
  return (
    <div className="play-mode-switch" role="group" aria-label="mode">
      {["software", "regular"].map((m) => (
        <button key={m} aria-pressed={mode === m} onClick={() => onPick(m)}>
          {m}
        </button>
      ))}
    </div>
  );
}

export default function Play() {
  const [open, setOpen] = useState(null); // folder opened from the terminal
  const [mode, setMode] = useState(null); // null = still asking
  // a single piece opened from the terminal, shown big on its own over
  // the blurred page (just that piece: no back / next arrows)
  const { zoom, zoomLayer } = useZoom([], { page: true, blur: true });

  return (
    <Page title="play" className="play-page" dither>
      <main className="play-main">
        {!mode ? (
          <ModeQuestion onPick={setMode} />
        ) : (
          <>
            <ModeSwitch mode={mode} onPick={setMode} />
            {mode === "software" ? (
              <Terminal
                folders={folders}
                onOpenFolder={setOpen}
                onOpenPiece={(path) => zoom(path)}
                onExit={() => setMode("regular")}
              />
            ) : (
              <FileDrawer folders={folders} />
            )}
          </>
        )}
      </main>
      {open && <FolderWindow folder={open} onClose={() => setOpen(null)} />}
      {zoomLayer}
    </Page>
  );
}
