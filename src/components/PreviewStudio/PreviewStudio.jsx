import { useId, useState } from "react";
import { Clapperboard, ChevronDown, Square, RefreshCw } from "lucide-react";
import { usePreviews } from "../../context/PreviewContext";
import "./PreviewStudio.css";

const RING_RADIUS = 24;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

function describe(status) {
  const {
    state,
    totalMovies,
    withPreview,
    missing,
    toCreate,
    created,
    failed,
    running,
  } = status;

  if (state === "UNAVAILABLE") {
    return {
      headline: "Collection folder unavailable",
      detail:
        status.message ||
        "Connect the drive or unlock the vault, then try again.",
      tone: "warning",
    };
  }

  if (state === "RUNNING") {
    const done = created + failed;
    const names = running.slice(0, 2).map((item) => item.title);
    const more = running.length - names.length;

    return {
      headline: `Creating previews · ${done} of ${toCreate}`,
      detail: names.length
        ? `Now: ${names.join(", ")}${more > 0 ? ` and ${more} more` : ""}`
        : "Getting ready…",
      tone: "active",
    };
  }

  if (state === "CANCELLING") {
    return {
      headline: "Stopping…",
      detail: "Finishing the movie in progress.",
      tone: "active",
    };
  }

  if (state === "FAILED") {
    return {
      headline: "No previews could be created",
      detail: status.message || "Check the details below, then try again.",
      tone: "error",
    };
  }

  if (failed > 0 && missing > 0) {
    return {
      headline: `${plural(created, "preview")} created`,
      detail: `${plural(failed, "movie")} could not be processed.`,
      tone: "warning",
    };
  }

  if (state === "CANCELLED" && missing > 0) {
    return {
      headline: "Stopped",
      detail: `${withPreview} of ${totalMovies} movies have a preview.`,
      tone: "neutral",
    };
  }

  if (missing === 0 && totalMovies > 0) {
    return {
      headline: "All previews are ready",
      detail: `Hover any of your ${plural(totalMovies, "movie")} to see its preview.`,
      tone: "success",
    };
  }

  return {
    headline:
      withPreview === 0
        ? "No previews yet"
        : `${withPreview} of ${totalMovies} previews ready`,
    detail:
      withPreview === 0
        ? `Create short previews so your ${plural(totalMovies, "movie")} come alive on hover.`
        : `${plural(missing, "movie")} still without a preview.`,
    tone: "neutral",
  };
}

function PreviewStudio({ collectionId, collectionTitle }) {
  const { status, error, refresh, start, cancel } = usePreviews(collectionId);
  const [showDetails, setShowDetails] = useState(false);
  const [busy, setBusy] = useState(false);
  const detailsId = useId();

  if (!status) {
    return (
      <section
        className="previewstudio previewstudio--loading"
        aria-label="Hover previews"
        aria-busy={!error}
      >
        <div className="previewstudio-ring previewstudio-skeleton" />
        <div className="previewstudio-body">
          {error ? (
            <>
              <p className="previewstudio-headline">
                Preview status unavailable
              </p>
              <p className="previewstudio-detail" role="alert">
                {error}
              </p>
            </>
          ) : (
            <>
              <span className="previewstudio-skeleton previewstudio-skeleton-line" />
              <span className="previewstudio-skeleton previewstudio-skeleton-line previewstudio-skeleton-short" />
            </>
          )}
        </div>
        {error && (
          <div className="previewstudio-actions">
            <button
              type="button"
              className="previewstudio-button"
              onClick={refresh}
            >
              <RefreshCw size={16} strokeWidth={1.7} aria-hidden="true" />
              Try again
            </button>
          </div>
        )}
      </section>
    );
  }

  const active = status.active;
  const { headline, detail, tone } = describe(status);

  const coverage =
    status.totalMovies > 0 ? status.withPreview / status.totalMovies : 0;
  const ringFraction = active ? status.percent / 100 : coverage;
  const percentText = Math.round(ringFraction * 100);

  const hasFailures = status.failures.length > 0 && !active;
  const nothingToDo =
    status.missing === 0 && status.state !== "UNAVAILABLE" && !active;
  const unavailable = status.state === "UNAVAILABLE";

  const startLabel =
    status.failed > 0 && status.missing > 0
      ? "Try again"
      : status.missing === 1
        ? "Create 1 preview"
        : `Create ${status.missing} previews`;

  const handleStart = async () => {
    setBusy(true);
    setShowDetails(false);
    await start(collectionTitle);
    setBusy(false);
  };

  const handleCancel = async () => {
    setBusy(true);
    await cancel();
    setBusy(false);
  };

  return (
    <section
      className={`previewstudio previewstudio--${tone}`}
      aria-label="Hover previews"
    >
      <div className="previewstudio-main">
        <div
          className={`previewstudio-ring ${active ? "is-active" : ""}`}
          role="progressbar"
          aria-label={
            active
              ? "Preview creation progress"
              : "Previews ready in this collection"
          }
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percentText}
        >
          <svg viewBox="0 0 56 56" aria-hidden="true">
            <circle
              className="previewstudio-ring-track"
              cx="28"
              cy="28"
              r={RING_RADIUS}
            />
            <circle
              className="previewstudio-ring-fill"
              cx="28"
              cy="28"
              r={RING_RADIUS}
              strokeDasharray={RING_LENGTH}
              strokeDashoffset={RING_LENGTH * (1 - ringFraction)}
            />
          </svg>
          <Clapperboard
            className="previewstudio-ring-icon"
            size={19}
            strokeWidth={1.6}
            aria-hidden="true"
          />
        </div>

        <div className="previewstudio-body">
          <span className="previewstudio-eyebrow">Hover previews</span>
          <p
            className="previewstudio-headline"
            role="status"
            aria-live="polite"
          >
            {headline}
          </p>
          <p className="previewstudio-detail">{detail}</p>

          {active && (
            <div className="previewstudio-bar" aria-hidden="true">
              <div
                className="previewstudio-bar-fill"
                style={{ width: `${status.percent}%` }}
              />
            </div>
          )}
        </div>

        <div className="previewstudio-actions">
          {active ? (
            <button
              type="button"
              className="previewstudio-button"
              onClick={handleCancel}
              disabled={busy || status.state === "CANCELLING"}
            >
              <Square size={14} strokeWidth={1.8} aria-hidden="true" />
              {status.state === "CANCELLING" ? "Stopping…" : "Stop"}
            </button>
          ) : unavailable ? (
            <button
              type="button"
              className="previewstudio-button"
              onClick={refresh}
            >
              <RefreshCw size={16} strokeWidth={1.7} aria-hidden="true" />
              Check again
            </button>
          ) : (
            !nothingToDo && (
              <button
                type="button"
                className="app-level-button previewstudio-primary"
                onClick={handleStart}
                disabled={busy}
              >
                <Clapperboard size={17} strokeWidth={1.6} aria-hidden="true" />
                {startLabel}
              </button>
            )
          )}
        </div>
      </div>

      {hasFailures && (
        <div className="previewstudio-failures">
          <button
            type="button"
            className="previewstudio-toggle"
            aria-expanded={showDetails}
            aria-controls={detailsId}
            onClick={() => setShowDetails((open) => !open)}
          >
            <ChevronDown
              size={16}
              strokeWidth={1.7}
              className={showDetails ? "is-open" : ""}
              aria-hidden="true"
            />
            {showDetails ? "Hide details" : "Show details"}
          </button>

          {showDetails && (
            <ul id={detailsId} className="previewstudio-failure-list">
              {status.failures.map((failure) => (
                <li key={failure.mediaItemId}>
                  <strong>{failure.title}</strong>
                  <span>{failure.reason}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

export default PreviewStudio;
