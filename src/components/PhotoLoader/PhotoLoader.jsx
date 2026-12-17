import "./PhotoLoader.css";

// Row layouts for the photo skeleton: each number is a tile's relative width.
const PHOTO_ROWS = [
  [3, 2, 4, 2],
  [2, 4, 3],
  [4, 2, 3, 2],
];

/**
 * Skeleton loading states for Photos, in the same style as the movie pages.
 * "grid" mirrors the photo grid, and "more" is one extra row for endless scrolling.
 */
function PhotoLoader({ variant = "grid", label = "Loading" }) {
  if (variant === "more") {
    return (
      <div className="photoloader photoloader-more" role="status">
        <span className="photoloader-sr">{label}</span>
        <div className="photoloader-row is-more" aria-hidden="true">
          {[3, 2, 4, 2].map((grow, index) => (
            <span
              className="photoloader-tile"
              key={index}
              style={{ flexGrow: grow }}
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="photoloader" role="status" aria-live="polite">
      <span className="photoloader-sr">{label}</span>

      <div className="photoloader-shapes" aria-hidden="true">
        {PHOTO_ROWS.map((row, rowIndex) => (
          <div className="photoloader-row" key={rowIndex}>
            {row.map((grow, index) => (
              <span
                className="photoloader-tile"
                key={index}
                style={{ flexGrow: grow }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export default PhotoLoader;
