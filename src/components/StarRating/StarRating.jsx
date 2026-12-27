import { useState } from "react";
import { Star } from "lucide-react";
import "./StarRating.css";

const label = (halfStars) => `${halfStars / 2} of 5 stars`;

/* Five stars, filled up to `value` half stars. */
function Stars({ value, size }) {
  return [0, 1, 2, 3, 4].map((index) => (
    <span key={index} className="starrating-star">
      <Star size={size} strokeWidth={1.5} aria-hidden="true" />
      <span style={{ width: `${Math.min(Math.max(value - index * 2, 0), 2) * 50}%` }}>
        <Star size={size} strokeWidth={1.5} fill="currentColor" aria-hidden="true" />
      </span>
    </span>
  ));
}

/**
 * A rating in half stars (1 to 10). Without `onRate` it is only shown; with it, each half is
 * a button, and pressing the current rating again clears it.
 */
function StarRating({ value = 0, onRate, disabled = false, size = 22 }) {
  const [hover, setHover] = useState(0);

  if (!onRate) {
    if (!value) return null;
    return (
      <span className="starrating" role="img" aria-label={label(value)}>
        <Stars value={value} size={size} />
      </span>
    );
  }

  return (
    <span
      className="starrating starrating--input"
      role="group"
      aria-label="Your rating"
      onMouseLeave={() => setHover(0)}
    >
      <Stars value={hover || value} size={size} />
      <span className="starrating-halves">
        {Array.from({ length: 10 }, (_, index) => index + 1).map((half) => (
          <button
            key={half}
            type="button"
            disabled={disabled}
            aria-label={half === value ? `Clear rating of ${label(half)}` : `Rate ${label(half)}`}
            aria-pressed={half === value}
            title={half === value ? "Clear rating" : label(half)}
            onMouseEnter={() => setHover(half)}
            onFocus={() => setHover(half)}
            onBlur={() => setHover(0)}
            onClick={() => {
              setHover(0);
              onRate(half === value ? null : half);
            }}
          />
        ))}
      </span>
    </span>
  );
}

export default StarRating;
