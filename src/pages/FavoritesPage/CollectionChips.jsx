import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";

// Above this many collections, chips would push the page down.
const MAX_CHIPS = 6;

/* Shown only when there is something to choose between. */
export default function CollectionChips({ collections, value, onChange }) {
  if (collections.length < 2) return null;

  const all = collections.reduce((sum, entry) => sum + entry.count, 0);
  const options = [
    { collectionId: "", name: "All", count: all },
    ...collections,
  ];

  if (collections.length > MAX_CHIPS) {
    return (
      <CollectionMenu options={options} value={value} onChange={onChange} />
    );
  }

  return (
    <div
      className="favorites-chips"
      role="group"
      aria-label="Filter by collection"
    >
      {options.map((entry) => (
        <button
          key={entry.collectionId || "all"}
          type="button"
          aria-pressed={value === entry.collectionId}
          className={`favorites-chip${value === entry.collectionId ? " is-active" : ""}`}
          onClick={() => onChange(entry.collectionId)}
        >
          {entry.name}
          <span>{entry.count}</span>
        </button>
      ))}
    </div>
  );
}

/* One line however many collections there are: a searchable list. */
function CollectionMenu({ options, value, onChange }) {
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const selected =
    options.find((entry) => entry.collectionId === value) ?? options[0];
  const needle = query.trim().toLowerCase();
  const matches = options.filter((entry) =>
    entry.name.toLowerCase().includes(needle),
  );

  useEffect(() => {
    if (!open) return undefined;

    const closeOutside = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    rootRef.current
      ?.querySelector(".favorites-menu-option.is-current")
      ?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  function show() {
    setQuery("");
    setActive(Math.max(0, options.indexOf(selected)));
    setOpen(true);
  }

  function close() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  function choose(entry) {
    close();
    if (entry.collectionId !== value) onChange(entry.collectionId);
  }

  function onKeyDown(event) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((current) =>
        Math.min(matches.length - 1, Math.max(0, current + step)),
      );
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (matches[active]) choose(matches[active]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "Tab") {
      setOpen(false);
    }
  }

  return (
    <div className="favorites-menu" ref={rootRef}>
      <button
        type="button"
        ref={triggerRef}
        className="favorites-menu-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : show())}
      >
        <small>Collection</small>
        <strong>{selected.name}</strong>
        <span>{selected.count}</span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>

      {open && (
        <div className="favorites-menu-panel">
          <label className="favorites-menu-search">
            <Search size={14} aria-hidden="true" />
            <input
              autoFocus
              type="text"
              role="combobox"
              aria-expanded="true"
              aria-controls="favorites-menu-list"
              aria-activedescendant={
                matches[active] ? `favorites-menu-option-${active}` : undefined
              }
              aria-label="Search collections"
              placeholder="Search collections"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              onKeyDown={onKeyDown}
            />
          </label>

          <ul id="favorites-menu-list" role="listbox" aria-label="Collections">
            {matches.map((entry, index) => (
              <li
                key={entry.collectionId || "all"}
                id={`favorites-menu-option-${index}`}
                role="option"
                aria-selected={entry.collectionId === value}
                className={`favorites-menu-option${index === active ? " is-current" : ""}`}
                onPointerMove={() => setActive(index)}
                onClick={() => choose(entry)}
              >
                <Check size={14} aria-hidden="true" />
                <strong>{entry.name}</strong>
                <span>{entry.count}</span>
              </li>
            ))}
          </ul>

          {matches.length === 0 && (
            <p className="favorites-menu-empty" role="status">
              No collection matches “{query.trim()}”.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
