import { useEffect, useState } from "react";

const TYPE_MS = 70; // per letter while typing
const DELETE_MS = 35; // per letter while backspacing
const HOLD_MS = 1800; // how long each word stays up
const START_MS = 600; // wait before the first word starts

// cycles through `words` in one spot like someone retyping it: types a
// word, holds it, backspaces it, types the next. whatever comes after it
// (like a closing bracket) follows the letters. screen readers get the
// whole list once; with reduce motion on, the list just shows.
export default function RetypeText({ words, separator = ", " }) {
  const [reduce] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [index, setIndex] = useState(0); // which word
  const [count, setCount] = useState(0); // how many of its letters show
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (reduce) return;
    const word = words[index];
    let wait;
    let next;
    if (!deleting && count < word.length) {
      wait = count === 0 && index === 0 ? START_MS : TYPE_MS;
      next = () => setCount(count + 1);
    } else if (!deleting) {
      wait = HOLD_MS;
      next = () => setDeleting(true);
    } else if (count > 0) {
      wait = DELETE_MS;
      next = () => setCount(count - 1);
    } else {
      wait = TYPE_MS;
      next = () => {
        setDeleting(false);
        setIndex((index + 1) % words.length);
      };
    }
    const timer = setTimeout(next, wait);
    return () => clearTimeout(timer);
  }, [reduce, words, index, count, deleting]);

  if (reduce) return <>{words.join(separator)}</>;

  const typing = count < words[index].length || deleting;
  return (
    <>
      <span className="retype" aria-hidden="true">
        {words[index].slice(0, count)}
        <span className={typing ? "retype-cursor is-typing" : "retype-cursor"}>
          _
        </span>
      </span>
      <span className="visually-hidden">{words.join(separator)}</span>
    </>
  );
}
