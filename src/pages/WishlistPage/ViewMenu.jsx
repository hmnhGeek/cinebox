import { useEffect, useRef, useState } from "react";
import { SlidersHorizontal } from "lucide-react";

/* How the wishlist is arranged and narrowed, behind one button. */
function ViewMenu({ layout, onLayout, past, freeOnly, onFreeOnly }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (event.type === "keydown") {
        if (event.key !== "Escape") return;
        root.current.querySelector("button").focus();
      } else if (root.current.contains(event.target)) {
        return;
      }
      setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const layouts = [
    ["wall", "Poster wall"],
    ["where", past ? "By library" : "By where to watch"],
    ["genre", "By genre"],
  ];
  const narrowed = freeOnly && !past;

  return (
    <div className="wishlist-view" ref={root}>
      <button type="button" className="wishlist-view-button" aria-expanded={open}
        onClick={() => setOpen(!open)}>
        <SlidersHorizontal size={15} aria-hidden="true" />
        {narrowed ? "Free only" : "View"}
      </button>
      {open && (
        <div className="wishlist-menu">
          <fieldset>
            <legend>Arrange</legend>
            {layouts.map(([value, label]) => (
              <label key={value}>
                <input type="radio" name="wishlist-layout" checked={layout === value}
                  onChange={() => onLayout(value)} />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>
          {!past && (
            <label className="wishlist-menu-free">
              <input type="checkbox" checked={freeOnly}
                onChange={(event) => onFreeOnly(event.target.checked)} />
              <span>Only free to watch</span>
            </label>
          )}
        </div>
      )}
    </div>
  );
}

export default ViewMenu;
