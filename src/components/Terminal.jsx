import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import work from "../data/work.json";
import research from "../data/research.json";
import { projectPath, slugFor } from "../projectPath.js";

// the play page's "software mode": a pretend terminal for finding things.
// it's a tiny made-up file system:
//   ~/work/       case studies (open one to go to its page)
//   ~/research/   research projects
//   ~/<folder>/   the play folders (open one to see its pieces)
// every name it prints can also be clicked, for people who'd rather not type.

const HOME = "~";
const dirName = (name) => name.replace(/\s+/g, "_"); // "creative tech" -> creative_tech
const fileName = (path) => path.split("/").pop();

// what's in each folder: { name, dir?, folder?, open?: { to | piece } }
function buildTree(folders) {
  const projectFiles = (list, base) =>
    list.map((p) => ({
      name: slugFor(p),
      title: p.title,
      tags: p.tools || p.tags || [],
      open: { to: projectPath(p, base) },
    }));
  const tree = {
    [HOME]: [
      { name: "work", dir: true },
      { name: "research", dir: true },
      // the webcam punch card page
      {
        name: "punchcard.exe",
        title: "webcam punch card",
        tags: ["webcam", "punch card", "download"],
        open: { to: "/play/punchcard" },
      },
      ...folders.map((f) => ({ name: dirName(f.name), dir: true, folder: f })),
    ],
    work: projectFiles(work, "/work"),
    research: projectFiles(research, "/research"),
  };
  folders.forEach((f) => {
    tree[dirName(f.name)] = f.media.map((path) => ({
      name: fileName(path),
      // opens just this piece (big), not its whole folder
      open: { piece: path },
    }));
  });
  return tree;
}

const HELP = [
  "ls [folder]      list what's here (or in a folder)",
  "cd <folder>      go into a folder   (cd .. to go back)",
  "open <name>      open a project, a folder or a piece",
  "find <word>      search everything by name or tag",
  "whoami           who made this",
  "clear            clear the screen",
  "regular          switch to regular mode (the folders)",
];

export default function Terminal({
  folders,
  onOpenFolder,
  onOpenPiece,
  onExit,
}) {
  const navigate = useNavigate();
  const [tree] = useState(() => buildTree(folders));
  const [cwd, setCwd] = useState(HOME);
  const [lines, setLines] = useState(() => [
    { text: "luvly computer terminal v1.0" },
    { text: "type help to see what you can do, or click any name." },
  ]);
  const [input, setInput] = useState("");
  const history = useRef([]);
  const historyAt = useRef(0);
  const inputRef = useRef(null);
  const endRef = useRef(null);
  const nextId = useRef(0);

  const prompt = (dir) => `merlin@luvly:${dir === HOME ? HOME : `~/${dir}`}$`;

  // the folder a path points at ("work", "~/work/", "..", "~"), or null.
  // folders only go one level deep, so ".." is always home
  const resolveDir = (path) => {
    const clean = path.replace(/^~\/?/, "").replace(/\/+$/, "");
    if (clean === "" || clean === "..") return HOME;
    return tree[clean] ? clean : null;
  };

  // an entry by name: in the current folder, or a path like work/computers-json
  const findEntry = (name, from) => {
    const parts = name.replace(/^~\//, "").split("/").filter(Boolean);
    const dir = parts.length > 1 ? parts[0] : from;
    const leaf = parts[parts.length - 1];
    const entry = tree[dir]?.find(
      (e) => e.name.toLowerCase() === leaf?.toLowerCase(),
    );
    return entry ? { entry, dir } : null;
  };

  // a list of names that run a command when clicked
  const listOf = (entries, dir) => ({
    list: entries.map((e) => ({
      label: e.dir ? `${e.name}/` : e.name,
      cmd: e.dir
        ? `cd ${dir === HOME ? e.name : `~/${e.name}`}`
        : `open ${dir === HOME ? e.name : `~/${dir}/${e.name}`}`,
      title: e.title,
    })),
  });

  const openEntry = (entry) => {
    if (entry.dir) {
      if (entry.folder) {
        onOpenFolder(entry.folder);
        return [{ text: `opening ${entry.name}/ ...` }];
      }
      return [{ text: `${entry.name}/ is a folder: try cd ${entry.name}` }];
    }
    if (entry.open?.to) {
      setTimeout(() => navigate(entry.open.to), 350);
      return [{ text: `opening ${entry.title} ...` }];
    }
    if (entry.open?.piece) {
      onOpenPiece(entry.open.piece);
      return [{ text: `opening ${entry.name} ...` }];
    }
    return [{ text: `can't open ${entry.name}` }];
  };

  // runs one command, returns { out: lines to print, cwd: new folder }
  const run = (raw, dir) => {
    const [cmd = "", ...rest] = raw.trim().split(/\s+/);
    const arg = rest.join(" ");
    switch (cmd.toLowerCase()) {
      case "":
        return { out: [] };
      case "help":
        return { out: HELP.map((text) => ({ text })) };
      case "ls": {
        const target = arg ? resolveDir(arg) : dir;
        if (!target) return { out: [{ text: `ls: no folder called ${arg}` }] };
        return { out: [listOf(tree[target], target)] };
      }
      case "cd": {
        const target = resolveDir(arg || "~");
        if (!target) return { out: [{ text: `cd: no folder called ${arg}` }] };
        return { out: [listOf(tree[target], target)], cwd: target };
      }
      case "open": {
        if (!arg) return { out: [{ text: "open what? try: ls" }] };
        const found = findEntry(arg, dir);
        if (!found) return { out: [{ text: `open: nothing called ${arg}` }] };
        return { out: openEntry(found.entry) };
      }
      case "find": {
        if (!arg) return { out: [{ text: "find what? e.g. find webgl" }] };
        const word = arg.toLowerCase();
        const hits = [];
        Object.entries(tree).forEach(([d, entries]) =>
          entries.forEach((e) => {
            const text = [e.name, e.title, ...(e.tags || [])]
              .filter(Boolean)
              .join(" ")
              .toLowerCase();
            if (text.includes(word)) hits.push({ ...e, at: d });
          }),
        );
        if (!hits.length)
          return { out: [{ text: `nothing found for ${arg}` }] };
        return {
          out: [
            { text: `${hits.length} found:` },
            {
              list: hits.map((e) => ({
                label: e.at === HOME ? `~/${e.name}/` : `~/${e.at}/${e.name}`,
                cmd:
                  e.at === HOME ? `cd ~/${e.name}` : `open ~/${e.at}/${e.name}`,
                title: e.title,
              })),
            },
          ],
        };
      }
      case "pwd":
        return { out: [{ text: dir === HOME ? "~" : `~/${dir}` }] };
      case "whoami":
        return {
          out: [
            {
              text: "merlin enriquez: creative technologist, researcher, educator.",
            },
          ],
        };
      case "regular":
      case "exit":
        onExit();
        return { out: [] };
      default:
        return {
          out: [{ text: `command not found: ${cmd}. type help for the list` }],
        };
    }
  };

  const submit = (raw) => {
    const result = run(raw, cwd);
    if (raw.trim().toLowerCase() === "clear") {
      setLines([]);
    } else {
      const id = () => nextId.current++;
      setLines((old) => [
        ...old,
        { id: id(), cmd: raw, at: cwd },
        ...result.out.map((line) => ({ ...line, id: id() })),
      ]);
    }
    if (result.cwd) setCwd(result.cwd);
    if (raw.trim()) history.current.push(raw);
    historyAt.current = history.current.length;
    setInput("");
  };

  // tab: finish the name being typed (if only one thing matches)
  const complete = () => {
    const parts = input.split(" ");
    const last = parts.pop();
    const slash = last.lastIndexOf("/");
    const dirPart = slash >= 0 ? last.slice(0, slash) : "";
    const dir = dirPart ? resolveDir(dirPart) : cwd;
    if (!dir) return;
    const start = last.slice(slash + 1).toLowerCase();
    const matches = tree[dir].filter((e) =>
      e.name.toLowerCase().startsWith(start),
    );
    if (matches.length === 1) {
      const e = matches[0];
      const done =
        (dirPart ? `${dirPart}/` : "") + e.name + (e.dir ? "/" : " ");
      setInput([...parts, done].join(" "));
    } else if (matches.length > 1) {
      setLines((old) => [
        ...old,
        { id: nextId.current++, cmd: input, at: cwd },
        { ...listOf(matches, dir), id: nextId.current++ },
      ]);
    }
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter") {
      submit(input);
    } else if (e.key === "Tab") {
      e.preventDefault();
      complete();
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const h = history.current;
      if (!h.length) return;
      const step = e.key === "ArrowUp" ? -1 : 1;
      historyAt.current = Math.min(
        Math.max(historyAt.current + step, 0),
        h.length,
      );
      setInput(h[historyAt.current] ?? "");
    } else if (e.key === "l" && e.ctrlKey) {
      e.preventDefault();
      setLines([]);
    }
  };

  // keep the newest line in view
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [lines]);

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <section className="terminal" aria-label="terminal">
      <div className="terminal-bar">
        <span>terminal: merlin@luvly</span>
        <button onClick={onExit}>regular mode →</button>
      </div>
      {/* clicking anywhere in the screen puts the cursor back in the input */}
      <div
        className="terminal-screen"
        onClick={(e) => {
          if (!e.target.closest("button") && !window.getSelection()?.toString())
            inputRef.current?.focus();
        }}
      >
        <div className="terminal-lines" aria-live="polite">
          {lines.map((line, i) =>
            line.cmd !== undefined ? (
              <p key={line.id ?? i} className="terminal-cmd">
                <span className="terminal-prompt">{prompt(line.at)}</span>{" "}
                {line.cmd}
              </p>
            ) : line.list ? (
              <ul key={line.id ?? i} className="terminal-list">
                {line.list.map((item) => (
                  <li key={item.label}>
                    <button
                      title={item.title}
                      onClick={() => {
                        submit(item.cmd);
                        inputRef.current?.focus({ preventScroll: true });
                      }}
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p key={line.id ?? i}>{line.text}</p>
            ),
          )}
        </div>
        <div className="terminal-input-row" ref={endRef}>
          <label htmlFor="terminal-input" className="terminal-prompt">
            {prompt(cwd)}
          </label>
          <input
            id="terminal-input"
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck="false"
            aria-describedby="terminal-hint"
          />
        </div>
        <p id="terminal-hint" className="visually-hidden">
          type a command and press enter. type help for the list of commands.
        </p>
      </div>
    </section>
  );
}
