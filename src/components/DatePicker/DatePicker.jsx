import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import "./DatePicker.css";

const two = (value) => String(value).padStart(2, "0");
const toDay = (date) => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
const fromDay = (day) => {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
};
const addDays = (day, amount) => {
  const date = fromDay(day);
  date.setDate(date.getDate() + amount);
  return toDay(date);
};
/* The same day in another month, or that month's last day when it is shorter. */
const addMonths = (day, amount) => {
  const date = fromDay(day);
  const target = new Date(date.getFullYear(), date.getMonth() + amount, 1);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(date.getDate(), last));
  return toDay(target);
};

const MIN = "1900-01-01";
const STEPS = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
// Monday first; 1 January 2024 was one.
const WEEKDAYS = Array.from({ length: 7 }, (_, index) =>
  new Date(2024, 0, 1 + index).toLocaleDateString(undefined, { weekday: "narrow" }),
);
const MONTHS = Array.from({ length: 12 }, (_, index) =>
  new Date(2024, index, 1).toLocaleDateString(undefined, { month: "short" }),
);

const WIDTH = 320;
const HEIGHT = 392;

/* Under the field, over it, or as low as it fits. It floats, so the dialog keeps its size. */
function placeBy(field) {
  const { left, top, bottom } = field.getBoundingClientRect();
  const width = Math.min(WIDTH, window.innerWidth - 16);
  let y = bottom + 8;
  if (y + HEIGHT > window.innerHeight) {
    y = top - HEIGHT - 8 >= 8 ? top - HEIGHT - 8 : Math.max(8, window.innerHeight - HEIGHT - 8);
  }
  return { left: Math.max(8, Math.min(left, window.innerWidth - width - 8)), top: y, width };
}

/** A day (yyyy-MM-dd) up to `max`, chosen from a CineBox calendar. */
function DatePicker({ id, label, value, max, onChange }) {
  // Where the open calendar sits; null while it is closed.
  const [place, setPlace] = useState(null);
  // The day the keyboard is on, which also decides the month shown.
  const [cursor, setCursor] = useState(value);
  const [months, setMonths] = useState(false);
  const triggerRef = useRef(null);
  const panelRef = useRef(null);
  const focusDay = useRef(false);
  const open = place !== null;

  useEffect(() => {
    if (!open) return undefined;

    const outside = (target) =>
      !panelRef.current.contains(target) && !triggerRef.current.contains(target);
    const onPointerDown = (event) => {
      if (outside(event.target)) setPlace(null);
    };
    // It does not follow its field, so scrolling or resizing closes it.
    const onMove = (event) => {
      if (!panelRef.current.contains(event.target)) setPlace(null);
    };

    // Heard before the dialog's own Escape, wherever the focus is: this closes first.
    const onEscape = (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      setPlace(null);
      triggerRef.current.focus();
    };

    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onEscape, true);
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onEscape, true);
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [open]);

  useLayoutEffect(() => {
    // A pressed button may have gone or been disabled; the focus stays in the calendar.
    const lost = document.activeElement === document.body;
    if (!open || !(focusDay.current || lost)) return;
    focusDay.current = false;
    (panelRef.current.querySelector('[tabindex="0"]') ?? panelRef.current.querySelector(".datepicker-title"))?.focus();
  });

  const clamp = (day) => (day > max ? max : day < MIN ? MIN : day);

  const show = () => {
    setCursor(value);
    setMonths(false);
    focusDay.current = true;
    setPlace(placeBy(triggerRef.current));
  };

  const close = () => {
    setPlace(null);
    triggerRef.current.focus();
  };

  const choose = (day) => {
    onChange(day);
    close();
  };

  const onKeyDown = (event) => {
    if (!open || !panelRef.current.contains(event.target)) return;

    if (event.key === "Tab") {
      // Stays in the calendar: it sits outside the dialog's own focus trap.
      event.preventDefault();
      event.stopPropagation();
      const items = [...panelRef.current.querySelectorAll('button:not([disabled]):not([tabindex="-1"])')];
      const next = items.indexOf(event.target) + (event.shiftKey ? -1 : 1);
      items[(next + items.length) % items.length]?.focus();
      return;
    }

    if (months || !event.target.dataset.day) return;

    const moved =
      event.key in STEPS
        ? addDays(cursor, STEPS[event.key])
        : event.key === "PageUp"
          ? addMonths(cursor, -1)
          : event.key === "PageDown"
            ? addMonths(cursor, 1)
            : null;

    if (moved) {
      event.preventDefault();
      focusDay.current = true;
      setCursor(clamp(moved));
    }
  };

  const shown = fromDay(cursor);
  const year = shown.getFullYear();
  const month = shown.getMonth();
  // Six weeks, starting on the Monday on or before the first of the month.
  const first = new Date(year, month, 1);
  const start = toDay(new Date(year, month, 1 - ((first.getDay() + 6) % 7)));
  const days = Array.from({ length: 42 }, (_, index) => addDays(start, index));
  const step = months ? 12 : 1;
  const monthKey = `${year}-${two(month + 1)}`;
  const atStart = months ? year <= 1900 : monthKey <= MIN.slice(0, 7);
  const atEnd = months ? year >= fromDay(max).getFullYear() : monthKey >= max.slice(0, 7);

  return (
    <div onKeyDown={onKeyDown}>
      <button
        type="button"
        id={id}
        ref={triggerRef}
        className="datepicker-field"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${label}: ${fromDay(value).toLocaleDateString(undefined, { dateStyle: "full" })}`}
        onClick={() => (open ? setPlace(null) : show())}
      >
        <CalendarDays size={18} strokeWidth={1.6} aria-hidden="true" />
        <span>
          {fromDay(value).toLocaleDateString(undefined, {
            weekday: "short",
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>

      {open &&
        createPortal(
          <div
            ref={panelRef}
            className="datepicker"
            style={place}
            role="dialog"
            aria-label={label}
            tabIndex={-1}
          >
            <div className="datepicker-head">
              <button
                type="button"
                className="datepicker-arrow"
                aria-label={months ? "Previous year" : "Previous month"}
                disabled={atStart}
                onClick={() => setCursor(clamp(addMonths(cursor, -step)))}
              >
                <ChevronLeft size={18} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="datepicker-title"
                aria-live="polite"
                title={months ? "Back to days" : "Choose month and year"}
                onClick={() => setMonths((current) => !current)}
              >
                {!months && <strong>{shown.toLocaleDateString(undefined, { month: "long" })}</strong>}
                <span>{year}</span>
                <ChevronDown size={14} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="datepicker-arrow"
                aria-label={months ? "Next year" : "Next month"}
                disabled={atEnd}
                onClick={() => setCursor(clamp(addMonths(cursor, step)))}
              >
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </div>

            {months ? (
              <div className="datepicker-months">
                {MONTHS.map((name, index) => {
                  const key = `${year}-${two(index + 1)}`;
                  return (
                    <button
                      key={name}
                      type="button"
                      className={key === value.slice(0, 7) ? "is-chosen" : ""}
                      disabled={key > max.slice(0, 7)}
                      onClick={() => {
                        setCursor(clamp(addMonths(cursor, index - month)));
                        setMonths(false);
                      }}
                    >
                      {name}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="datepicker-grid">
                {WEEKDAYS.map((name, index) => (
                  <span key={index} className="datepicker-weekday" aria-hidden="true">
                    {name}
                  </span>
                ))}
                {days.map((day) => (
                  <button
                    key={day}
                    type="button"
                    data-day={day}
                    tabIndex={day === cursor ? 0 : -1}
                    className={[
                      "datepicker-day",
                      day.startsWith(monthKey) ? "" : "is-outside",
                      day === max ? "is-today" : "",
                      day === value ? "is-chosen" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    aria-pressed={day === value}
                    aria-label={fromDay(day).toLocaleDateString(undefined, { dateStyle: "full" })}
                    disabled={day > max || day < MIN}
                    onClick={() => choose(day)}
                  >
                    {Number(day.slice(8))}
                  </button>
                ))}
              </div>
            )}

            <div className="datepicker-foot">
              <button type="button" onClick={() => choose(max)}>
                Today
              </button>
              <button type="button" onClick={() => choose(addDays(max, -1))}>
                Yesterday
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

export default DatePicker;
