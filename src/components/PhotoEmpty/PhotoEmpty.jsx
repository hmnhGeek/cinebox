import "./PhotoEmpty.css";

const FORMATS = ["JPG", "PNG", "WebP", "GIF", "BMP"];

/** A calm, illustrated empty state for Photos. Put the action buttons in `children`. */
function PhotoEmpty({
  title,
  text,
  showFormats = false,
  tone = "default",
  children,
}) {
  const isError = tone === "error";
  const accent = isError ? "#d9847c" : "#c4a66a";

  return (
    <section
      className={`photoempty${isError ? " is-error" : ""}`}
      aria-label={title}
      role={isError ? "alert" : undefined}
    >
      <div className="photoempty-art" aria-hidden="true">
        <span className="photoempty-glow" />

        <svg viewBox="0 0 220 170" className="photoempty-frames">
          <defs>
            <linearGradient id="photoempty-fill" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#262420" />
              <stop offset="1" stopColor="#191816" />
            </linearGradient>
            <linearGradient id="photoempty-edge" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={accent} stopOpacity="0.7" />
              <stop offset="1" stopColor={accent} stopOpacity="0.12" />
            </linearGradient>
          </defs>

          <g transform="rotate(-9 110 90)">
            <rect x="48" y="34" width="112" height="86" rx="9" fill="url(#photoempty-fill)" stroke="#35332e" />
          </g>
          <g transform="rotate(8 110 90)">
            <rect x="60" y="30" width="112" height="86" rx="9" fill="url(#photoempty-fill)" stroke="#35332e" />
          </g>
          <g>
            <rect x="54" y="40" width="112" height="90" rx="10" fill="url(#photoempty-fill)" stroke="url(#photoempty-edge)" />
            {isError ? (
              <>
                <path
                  d="M72 62 h22 l8 10 h42 a4 4 0 0 1 4 4 v36 a4 4 0 0 1 -4 4 h-72 a4 4 0 0 1 -4 -4 v-46 a4 4 0 0 1 4 -4 z"
                  fill="none"
                  stroke={accent}
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                  opacity="0.85"
                />
                <path
                  d="M70 124 L150 50"
                  stroke={accent}
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </>
            ) : (
              <>
                <circle cx="136" cy="68" r="8" fill="none" stroke={accent} strokeWidth="1.5" opacity="0.85" />
                <path
                  d="M62 120 L92 84 L111 106 L127 91 L158 120 Z"
                  fill="none"
                  stroke={accent}
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                  opacity="0.85"
                />
              </>
            )}
          </g>
        </svg>
      </div>

      <h2>{title}</h2>
      <p>{text}</p>

      {showFormats && (
        <ul className="photoempty-formats" aria-label="Supported formats">
          {FORMATS.map((format) => (
            <li key={format}>{format}</li>
          ))}
        </ul>
      )}

      {children && <div className="photoempty-actions">{children}</div>}
    </section>
  );
}

export default PhotoEmpty;
