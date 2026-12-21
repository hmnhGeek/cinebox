import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Ellipsis } from "lucide-react";
import "./ActionMenu.css";

const MENU_GAP = 8;
const VIEWPORT_MARGIN = 10;

/*
 * A quiet "..." button that opens a small menu of secondary actions.
 * items: [{ key, label, icon, onSelect, disabled, active }]
 */
export default function ActionMenu({
  items,
  label = "More actions",
  variant = "button",
  className = "",
}) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const close = useCallback((returnFocus = false) => {
    setOpen(false);
    setPosition(null);
    if (returnFocus) triggerRef.current?.focus();
  }, []);

  const place = useCallback(() => {
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    if (!trigger || !menu) return;

    const rect = trigger.getBoundingClientRect();
    const height = menu.offsetHeight;
    const width = menu.offsetWidth;

    const below = rect.bottom + MENU_GAP;
    const fitsBelow = below + height + VIEWPORT_MARGIN <= window.innerHeight;
    const top = fitsBelow
      ? below
      : Math.max(VIEWPORT_MARGIN, rect.top - MENU_GAP - height);

    const left = Math.min(
      Math.max(VIEWPORT_MARGIN, rect.right - width),
      window.innerWidth - width - VIEWPORT_MARGIN,
    );

    setPosition({ top, left });
  }, []);

  useEffect(() => {
    if (!open) return undefined;

    const frame = requestAnimationFrame(() => {
      place();
      menuRef.current
        ?.querySelector('[role="menuitem"]:not(:disabled)')
        ?.focus();
    });

    function onPointerDown(event) {
      if (
        menuRef.current?.contains(event.target) ||
        triggerRef.current?.contains(event.target)
      ) {
        return;
      }
      close();
    }

    function onKeyDown(event) {
      if (event.key === "Escape") {
        event.stopPropagation();
        close(true);
        return;
      }

      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const entries = [
          ...menuRef.current.querySelectorAll(
            '[role="menuitem"]:not(:disabled)',
          ),
        ];
        if (entries.length === 0) return;
        const current = entries.indexOf(document.activeElement);
        const step = event.key === "ArrowDown" ? 1 : -1;
        entries[(current + step + entries.length) % entries.length].focus();
      }
    }

    const dismiss = () => close();

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("resize", dismiss);
    window.addEventListener("scroll", dismiss, true);

    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("scroll", dismiss, true);
    };
  }, [open, place, close]);

  function stop(event) {
    // Menus can sit inside clickable cards; never trigger the card.
    event.stopPropagation();
  }

  return (
    <span className={`action-menu ${className}`} onClick={stop}>
      <button
        ref={triggerRef}
        type="button"
        className={`action-menu__trigger action-menu__trigger--${variant}${open ? " is-open" : ""}`}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(event) => {
          event.stopPropagation();
          if (open) close();
          else setOpen(true);
        }}
      >
        <Ellipsis size={variant === "card" ? 18 : 20} strokeWidth={1.8} />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            className="action-menu__panel"
            role="menu"
            aria-label={label}
            style={
              position
                ? { top: position.top, left: position.left }
                : { top: 0, left: 0, visibility: "hidden" }
            }
            onClick={stop}
          >
            {items.map((item) => {
              const Icon = item.icon;

              return (
                <button
                  key={item.key}
                  type="button"
                  role="menuitem"
                  className={`action-menu__item${item.active ? " is-active" : ""}`}
                  disabled={item.disabled}
                  onClick={() => {
                    close(true);
                    item.onSelect?.();
                  }}
                >
                  {Icon && (
                    <Icon size={16} strokeWidth={1.6} aria-hidden="true" />
                  )}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </span>
  );
}
