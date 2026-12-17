import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

import "./SortDropdown.css";

// Room kept between the menu and the window edge, and under the sticky navbar.
const EDGE_MARGIN = 12;
// The floating assistant button sits in the bottom-right corner. On screens
// narrow enough for the menu to reach it, keep the menu clear of that corner.
const LAUNCHER_CLEARANCE = 96;
const LAUNCHER_MAX_WIDTH = 900;
const NAVBAR_CLEARANCE = 64;
const MENU_GAP = 8;

const DEFAULT_PLACEMENT = { up: false, maxHeight: null };

/**
 * A custom, keyboard-accessible sort menu (ARIA listbox pattern).
 *
 * `options` are `{ key, group, label }`. Options that share a `group` are
 * shown together on one row, so they must be adjacent.
 *
 * Keys: Up/Down move between rows, Left/Right move within a row, Home/End
 * jump to the first/last option, Enter or Space choose, Esc closes.
 */
const SortDropdown = ({
  options,
  value,
  onChange,
  labelId,
  disabled = false,
}) => {
  const baseId = useId();
  const listId = `${baseId}-list`;
  const valueId = `${baseId}-value`;
  const optionId = (index) => `${baseId}-option-${index}`;

  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const listRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [placement, setPlacement] = useState(DEFAULT_PLACEMENT);

  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.key === value),
  );
  const selected = options[selectedIndex];

  // Rows: one per group, holding each option with its flat index.
  const rows = useMemo(() => {
    const result = [];

    options.forEach((option, index) => {
      const last = result[result.length - 1];

      if (last && last.group === option.group) {
        last.items.push({ option, index });
      } else {
        result.push({ group: option.group, items: [{ option, index }] });
      }
    });

    return result;
  }, [options]);

  const openList = useCallback(() => {
    if (disabled) return;

    setActiveIndex(selectedIndex);
    setPlacement(DEFAULT_PLACEMENT);
    setOpen(true);
  }, [disabled, selectedIndex]);

  const closeList = useCallback((returnFocus) => {
    setOpen(false);

    if (returnFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  const choose = useCallback(
    (index) => {
      const option = options[index];

      if (option && option.key !== value) {
        onChange(option.key);
      }

      closeList(true);
    },
    [options, value, onChange, closeList],
  );

  // Runs when the menu mounts: opens it upward, or limits its height, when
  // there is not enough room below the control.
  const attachList = useCallback((node) => {
    listRef.current = node;

    if (!node || !triggerRef.current) return;

    const rect = triggerRef.current.getBoundingClientRect();
    const bottomMargin =
      window.innerWidth <= LAUNCHER_MAX_WIDTH
        ? LAUNCHER_CLEARANCE
        : EDGE_MARGIN;
    const below = window.innerHeight - rect.bottom - MENU_GAP - bottomMargin;
    const above = rect.top - MENU_GAP - NAVBAR_CLEARANCE;
    const needed = node.scrollHeight + 2;

    if (needed <= below) {
      setPlacement({ up: false, maxHeight: null });
    } else if (needed <= above) {
      setPlacement({ up: true, maxHeight: null });
    } else {
      // Neither side has enough room. Scroll the page just far enough to
      // open the menu below, keeping the control clear of the navbar.
      const pageRoom = Math.max(
        0,
        document.documentElement.scrollHeight -
          window.innerHeight -
          window.scrollY,
      );
      const keepVisible = Math.max(0, rect.top - NAVBAR_CLEARANCE);
      const shift = Math.min(needed - below, pageRoom, keepVisible);

      if (shift > 0) {
        window.scrollBy({
          top: shift,
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
            .matches
            ? "auto"
            : "smooth",
        });
      }

      if (below + shift >= needed - 1) {
        setPlacement({ up: false, maxHeight: null });
      } else if (above > below + shift) {
        setPlacement({ up: true, maxHeight: above });
      } else {
        setPlacement({ up: false, maxHeight: Math.max(below + shift, 160) });
      }
    }
  }, []);

  // Move focus into the list when it opens, so arrow keys work at once.
  useEffect(() => {
    if (open) {
      listRef.current?.focus({ preventScroll: true });
    }
  }, [open]);

  // Keep the highlighted option visible if the menu has to scroll. Only the
  // menu scrolls here, never the page behind it.
  useEffect(() => {
    if (!open) return;

    const list = listRef.current;
    const option = document.getElementById(`${baseId}-option-${activeIndex}`);

    if (!list || !option) return;

    const top = option.offsetTop;
    const bottom = top + option.offsetHeight;

    if (top < list.scrollTop) {
      list.scrollTop = top - 8;
    } else if (bottom > list.scrollTop + list.clientHeight) {
      list.scrollTop = bottom - list.clientHeight + 8;
    }
  }, [open, activeIndex, baseId]);

  // Close on a press anywhere outside the control.
  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [open]);

  const handleTriggerKeyDown = (event) => {
    if (
      event.key === "ArrowDown" ||
      event.key === "ArrowUp" ||
      event.key === "Enter" ||
      event.key === " "
    ) {
      event.preventDefault();
      openList();
    }
  };

  // Moves to the same column in the next or previous row.
  const moveRow = (step) => {
    const rowIndex = rows.findIndex((row) =>
      row.items.some((item) => item.index === activeIndex),
    );
    const column = rows[rowIndex].items.findIndex(
      (item) => item.index === activeIndex,
    );
    const target = rows[rowIndex + step];

    if (target) {
      setActiveIndex(target.items[Math.min(column, target.items.length - 1)].index);
    }
  };

  const handleListKeyDown = (event) => {
    const last = options.length - 1;

    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        moveRow(1);
        break;
      case "ArrowUp":
        event.preventDefault();
        moveRow(-1);
        break;
      case "ArrowRight":
        event.preventDefault();
        setActiveIndex((index) => Math.min(index + 1, last));
        break;
      case "ArrowLeft":
        event.preventDefault();
        setActiveIndex((index) => Math.max(index - 1, 0));
        break;
      case "Home":
        event.preventDefault();
        setActiveIndex(0);
        break;
      case "End":
        event.preventDefault();
        setActiveIndex(last);
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        choose(activeIndex);
        break;
      case "Escape":
        event.preventDefault();
        event.stopPropagation();
        closeList(true);
        break;
      case "Tab":
        closeList(false);
        break;
      default:
        break;
    }
  };

  return (
    <div className="sortdropdown" ref={rootRef}>
      <button
        type="button"
        ref={triggerRef}
        className={`sortdropdown-trigger${open ? " is-open" : ""}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-labelledby={`${labelId} ${valueId}`}
        disabled={disabled}
        onClick={() => (open ? closeList(false) : openList())}
        onKeyDown={handleTriggerKeyDown}
      >
        <span className="sortdropdown-value" id={valueId}>
          <span className="sortdropdown-value-group">{selected?.group}</span>
          <span className="sortdropdown-value-label">{selected?.label}</span>
        </span>

        <ChevronDown
          className="sortdropdown-chevron"
          size={14}
          strokeWidth={1.6}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          id={listId}
          ref={attachList}
          className={`sortdropdown-list${placement.up ? " is-up" : ""}`}
          role="listbox"
          tabIndex={-1}
          aria-labelledby={labelId}
          aria-activedescendant={optionId(activeIndex)}
          style={
            placement.maxHeight ? { maxHeight: placement.maxHeight } : undefined
          }
          onKeyDown={handleListKeyDown}
        >
          {rows.map((row) => (
            <div key={row.group} className="sortdropdown-row" role="presentation">
              <span className="sortdropdown-group" aria-hidden="true">
                {row.group}
              </span>

              <div className="sortdropdown-choices" role="presentation">
                {row.items.map(({ option, index }) => {
                  const isSelected = index === selectedIndex;

                  return (
                    <div
                      key={option.key}
                      id={optionId(index)}
                      role="option"
                      aria-selected={isSelected}
                      aria-label={`${option.group}, ${option.label}`}
                      className={`sortdropdown-option${
                        index === activeIndex ? " is-active" : ""
                      }${isSelected ? " is-selected" : ""}`}
                      onMouseMove={() => setActiveIndex(index)}
                      onClick={() => choose(index)}
                    >
                      {isSelected && (
                        <Check
                          className="sortdropdown-check"
                          size={13}
                          strokeWidth={1.9}
                          aria-hidden="true"
                        />
                      )}

                      <span>{option.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default SortDropdown;
