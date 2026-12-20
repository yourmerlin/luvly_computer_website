import { useEffect, useRef, useState } from "react";
import { HexColorInput, HexColorPicker } from "react-colorful";

// a color swatch that opens a react-colorful picker (a saturation square,
// a hue bar and a hex field) underneath it. closes on a click outside or
// on Escape. `children` is the text beside the swatch, if any
export default function ColorPick({ color, onChange, label, children }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const swatchRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (!wrapRef.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        swatchRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="color-pick" ref={wrapRef}>
      <button
        ref={swatchRef}
        type="button"
        className="color-pick-swatch"
        style={{ backgroundColor: color }}
        aria-label={`${label}: ${color}`}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      />
      {children && (
        <span className="color-pick-name" onClick={() => setOpen((o) => !o)}>
          {children}
        </span>
      )}
      {open && (
        <div className="color-pick-popover" role="dialog" aria-label={label}>
          <HexColorPicker color={color} onChange={onChange} />
          <label className="color-pick-hex">
            #
            <HexColorInput
              color={color}
              onChange={onChange}
              aria-label={`${label} hex code`}
            />
          </label>
        </div>
      )}
    </div>
  );
}
