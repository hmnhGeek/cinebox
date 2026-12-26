import { X } from "lucide-react";
import Poster from "./Poster";
import "./PosterRail.css";

/** A wrapping grid of posters or landscape cards, each with an optional remove button. */
function PosterGrid({ label, items, removeLabel, onRemove, landscape }) {
  return (
    <ul
      className={`postergrid${landscape ? " is-landscape" : ""}`}
      aria-label={label}
    >
      {items.map((item) => (
        <Poster item={item} key={item.id}>
          {onRemove && (
            <button
              type="button"
              className="postergrid-remove"
              aria-label={`${removeLabel}: ${item.title}`}
              title={removeLabel}
              onClick={() => onRemove(item.id)}
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </Poster>
      ))}
    </ul>
  );
}

export default PosterGrid;
