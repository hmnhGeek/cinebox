import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import "./Picker.css";

// Room for the list before it opens upwards instead.
const LIST_HEIGHT = 214;

/** Where the list floats: under the field, or over it near the foot of the window. */
function placeBy(field) {
  const { left, width, top, bottom } = field.getBoundingClientRect();
  const below = window.innerHeight - bottom;
  return below < LIST_HEIGHT && top > below
    ? { left, width, bottom: window.innerHeight - top + 6 }
    : { left, width, top: bottom + 6 };
}

/**
 * A drop-down for use in a CineDialog. The list floats above the dialog, which keeps
 * its size. `options` are { id, title }, or null while they load.
 */
function Picker({ label, icon: Icon, options, chosen, onChoose, emptyText = "Nothing to choose" }) {
  const labelId = useId();
  // Where the open list sits; null while it is closed.
  const [place, setPlace] = useState(null);
  const open = place !== null;
  const triggerRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    listRef.current.querySelector('[aria-checked="true"]')?.focus();

    const outside = (target) =>
      !listRef.current.contains(target) && !triggerRef.current.contains(target);
    const onPointerDown = (event) => {
      if (outside(event.target)) setPlace(null);
    };
    // The list does not follow its field, so scrolling or resizing closes it.
    const onMove = (event) => {
      if (!listRef.current.contains(event.target)) setPlace(null);
    };

    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [open]);

  const close = () => {
    setPlace(null);
    triggerRef.current.focus();
  };

  const onKeyDown = (event) => {
    if (!open || (event.key !== "Escape" && event.key !== "Tab")) return;
    // Closes the list only, not the dialog. Tab goes back to the field, not off the page.
    event.preventDefault();
    event.stopPropagation();
    close();
  };

  const title = options?.find((item) => item.id === chosen)?.title;

  return (
    <div className="picker" onKeyDown={onKeyDown}>
      <span className="picker-label" id={labelId}>
        {label}
      </span>
      <button
        type="button"
        ref={triggerRef}
        className="picker-select"
        aria-expanded={open}
        aria-describedby={labelId}
        disabled={!options?.length}
        onClick={() => setPlace(open ? null : placeBy(triggerRef.current))}
      >
        {Icon && <Icon size={17} strokeWidth={1.6} aria-hidden="true" />}
        <span>{title ?? (options ? emptyText : "Loading...")}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>

      {open &&
        createPortal(
          <ul
            ref={listRef}
            className="picker-options"
            style={place}
            role="radiogroup"
            aria-labelledby={labelId}
          >
            {options.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={chosen === item.id}
                  className="picker-option"
                  onClick={() => {
                    onChoose(item.id);
                    close();
                  }}
                >
                  <span>{item.title}</span>
                  <Check size={15} strokeWidth={2} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>,
          document.body,
        )}
    </div>
  );
}

export default Picker;
