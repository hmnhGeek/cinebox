import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

import "./SortDropdown.css";

/**
 * A custom, keyboard-accessible sort menu (ARIA listbox pattern).
 *
 * `options` are `{ key, group, label }`. Options that share a `group` are
 * shown together under one small heading, so they must be adjacent.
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

  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.key === value),
  );
  const selected = options[selectedIndex];

  const openList = useCallback(() => {
    if (disabled) return;

    setActiveIndex(selectedIndex);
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

  // Move focus into the list when it opens, so arrow keys work at once.
  useEffect(() => {
    if (open) {
      listRef.current?.focus({ preventScroll: true });
    }
  }, [open]);

  // Keep the highlighted option visible in a long or scrolled list.
  useEffect(() => {
    if (!open) return;

    document
      .getElementById(`${baseId}-option-${activeIndex}`)
      ?.scrollIntoView({ block: "nearest" });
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

  const handleListKeyDown = (event) => {
    const last = options.length - 1;

    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        setActiveIndex((index) => Math.min(index + 1, last));
        break;
      case "ArrowUp":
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
        <ul
          id={listId}
          ref={listRef}
          className="sortdropdown-list"
          role="listbox"
          tabIndex={-1}
          aria-labelledby={labelId}
          aria-activedescendant={optionId(activeIndex)}
          onKeyDown={handleListKeyDown}
        >
          {options.map((option, index) => {
            const startsGroup =
              index === 0 || options[index - 1].group !== option.group;
            const isSelected = index === selectedIndex;

            return (
              <li key={option.key} role="presentation">
                {startsGroup && (
                  <span className="sortdropdown-group" aria-hidden="true">
                    {option.group}
                  </span>
                )}

                <div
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
                  <span>{option.label}</span>

                  {isSelected && (
                    <Check
                      className="sortdropdown-check"
                      size={14}
                      strokeWidth={1.8}
                      aria-hidden="true"
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default SortDropdown;
