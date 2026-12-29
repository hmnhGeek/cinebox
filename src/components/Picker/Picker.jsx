import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search } from "lucide-react";
import "./Picker.css";

// Room for the list before it opens upwards instead.
const LIST_HEIGHT = 214;
const SEARCH_LIST_HEIGHT = 312;
// A searched list draws only this many at once; typing narrows the rest.
const MOST_SHOWN = 100;

/** Where the list floats: under the field, or over it near the foot of the window. */
function placeBy(field, height) {
  const { left, width, top, bottom } = field.getBoundingClientRect();
  const below = window.innerHeight - bottom;
  return below < height && top > below
    ? { left, width, bottom: window.innerHeight - top + 6 }
    : { left, width, top: bottom + 6 };
}

/**
 * A drop-down for use in a CineDialog. The list floats above the dialog, which keeps
 * its size. `options` are { id, title, hint?, image? }, or null while they load. With `searchable`
 * the list has a box that narrows it by title and hint.
 */
function Picker({
  label,
  icon: Icon,
  options,
  chosen,
  onChoose,
  emptyText = "Nothing to choose",
  searchable = false,
}) {
  const [query, setQuery] = useState("");
  const labelId = useId();
  // Where the open list sits; null while it is closed.
  const [place, setPlace] = useState(null);
  const open = place !== null;
  const triggerRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    (
      listRef.current.querySelector("input") ??
      listRef.current.querySelector('[aria-checked="true"]')
    )?.focus({ preventScroll: true });

    const outside = (target) =>
      !listRef.current.contains(target) && !triggerRef.current.contains(target);
    const onPointerDown = (event) => {
      if (outside(event.target)) setPlace(null);
    };
    // The list does not follow its field, so scrolling or resizing closes it.
    const onMove = (event) => {
      // A phone's keyboard resizes the window; that must not close what is being typed in.
      if (event.type === "resize" && listRef.current.contains(document.activeElement)) return;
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

  // Up and down move between the search box and the choices.
  const step = (event) => {
    const stops = [...listRef.current.querySelectorAll("input, .picker-option")];
    const at = stops.indexOf(document.activeElement);
    const next = stops[at + (event.key === "ArrowDown" ? 1 : -1)];
    event.preventDefault();
    next?.focus();
  };

  const onKeyDown = (event) => {
    if (open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      step(event);
      return;
    }
    if (!open || (event.key !== "Escape" && event.key !== "Tab")) return;
    // Closes the list only, not the dialog. Tab goes back to the field, not off the page.
    event.preventDefault();
    event.stopPropagation();
    close();
  };

  const title = options?.find((item) => item.id === chosen)?.title;

  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (options ?? []).filter((item) => {
    const text = `${item.title} ${item.hint ?? ""}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
  const shown = searchable ? matches.slice(0, MOST_SHOWN) : matches;

  const choose = (id) => {
    onChoose(id);
    close();
  };

  const items = shown.map((item) => (
    <li key={item.id}>
      <button
        type="button"
        role="radio"
        aria-checked={chosen === item.id}
        className="picker-option"
        onClick={() => choose(item.id)}
      >
        {item.image !== undefined && (
          <span className="picker-thumb" aria-hidden="true">
            {item.image && <img src={item.image} alt="" loading="lazy" />}
          </span>
        )}
        <span>
          {item.title}
          {item.hint && <small>{item.hint}</small>}
        </span>
        <Check size={15} strokeWidth={2} aria-hidden="true" />
      </button>
    </li>
  ));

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
        onClick={() => {
          setQuery("");
          const height = searchable ? SEARCH_LIST_HEIGHT : LIST_HEIGHT;
          setPlace(open ? null : placeBy(triggerRef.current, height));
        }}
      >
        {Icon && <Icon size={17} strokeWidth={1.6} aria-hidden="true" />}
        <span>{title ?? (options ? emptyText : "Loading...")}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>

      {open &&
        createPortal(
          searchable ? (
            <div
              ref={listRef}
              className="picker-options is-searchable"
              style={place}
            >
              <label className="picker-search">
                <Search size={15} aria-hidden="true" />
                <input
                  type="search"
                  aria-label={`Search ${label.toLowerCase()}`}
                  placeholder="Search"
                  autoComplete="off"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    // Enter takes the first match, and must not send the dialog.
                    if (event.key !== "Enter") return;
                    event.preventDefault();
                    if (shown.length) choose(shown[0].id);
                  }}
                />
              </label>
              <ul role="radiogroup" aria-labelledby={labelId}>
                {items}
              </ul>
              {shown.length === 0 && <p className="picker-none">No matches.</p>}
              {matches.length > shown.length && (
                <p className="picker-none">
                  Showing {shown.length} of {matches.length}. Type to narrow them.
                </p>
              )}
            </div>
          ) : (
            <ul
              ref={listRef}
              className="picker-options"
              style={place}
              role="radiogroup"
              aria-labelledby={labelId}
            >
              {items}
            </ul>
          ),
          document.body,
        )}
    </div>
  );
}

export default Picker;
