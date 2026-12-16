import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, Library } from "lucide-react";

/**
 * Chooses which collections the statistics cover. `selected` is null for all
 * of them, otherwise the chosen ids; at least one always stays selected.
 */
export default function StatisticsFilter({ options, selected, onChange }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return undefined;

    rootRef.current?.querySelector('[role="checkbox"]')?.focus();

    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const all = options.map((option) => option.id);
  const chosen = selected ?? all;

  const toggle = (id) => {
    const next = chosen.includes(id)
      ? chosen.filter((item) => item !== id)
      : all.filter((item) => item === id || chosen.includes(item));
    if (next.length === 0) return;
    onChange(next.length === all.length ? null : next);
  };

  let label = "All collections";
  if (selected) {
    label =
      selected.length === 1
        ? (options.find((option) => option.id === selected[0])?.title ??
          "1 collection")
        : `${selected.length} of ${options.length} collections`;
  }

  const row = (key, title, checked, onClick, only) => (
    <li key={key}>
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        className={`statistics-filter-option${checked ? " is-checked" : ""}`}
        onClick={onClick}
      >
        <span className="statistics-filter-box" aria-hidden="true">
          <Check size={13} strokeWidth={2.6} />
        </span>
        <span className="statistics-filter-title">{title}</span>
      </button>
      {only && (
        <button
          type="button"
          className="statistics-filter-only"
          onClick={only}
          aria-label={`Show only ${title}`}
        >
          Only
        </button>
      )}
    </li>
  );

  return (
    <div className="statistics-filter" ref={rootRef}>
      <button
        type="button"
        ref={triggerRef}
        className={`statistics-filter-trigger${open ? " is-open" : ""}${selected ? " is-filtered" : ""}`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        <Library size={17} strokeWidth={1.6} aria-hidden="true" />
        <span>{label}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>

      {open && (
        <div
          id={panelId}
          className="statistics-filter-panel"
          role="group"
          aria-label="Collections to include"
        >
          <span className="statistics-filter-eyebrow">Show statistics for</span>
          <ul>
            {row("all", "All collections", !selected, () => onChange(null))}
            <li className="statistics-filter-divider" aria-hidden="true" />
            {options.map((option) =>
              row(
                option.id,
                option.title,
                chosen.includes(option.id),
                () => toggle(option.id),
                options.length > 1
                  ? () => onChange(options.length === 1 ? null : [option.id])
                  : null,
              ),
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
