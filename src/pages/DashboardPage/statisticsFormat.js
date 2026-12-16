export function formatSize(bytes) {
  if (!bytes) return "0 GB";
  const gb = bytes / 1024 ** 3;
  if (gb >= 1024) return `${(gb / 1024).toFixed(1)} TB`;
  if (gb >= 1) return `${gb.toFixed(gb < 10 ? 1 : 0)} GB`;
  return `${Math.max(1, Math.round(bytes / 1024 ** 2))} MB`;
}

export function formatHours(seconds) {
  if (!seconds) return "0 h";
  if (seconds < 3600) return `${Math.max(1, Math.round(seconds / 60))} min`;
  return `${Math.round(seconds / 3600).toLocaleString()} h`;
}

export function formatLength(seconds) {
  const total = Math.round((seconds || 0) / 60);
  const hours = Math.floor(total / 60);
  return hours > 0 ? `${hours}h ${total % 60}m` : `${total} min`;
}

export const percentOf = (part, whole) =>
  whole > 0 ? Math.round((part / whole) * 100) : 0;

export const movieCount = (count) =>
  `${count.toLocaleString()} ${count === 1 ? "movie" : "movies"}`;

const SLICE_COLORS = ["#f0dca8", "#dec58e", "#c4a66a", "#a08553", "#7d6740", "#5c4d32"];
const OTHER_COLOR = "#3b3831";

/**
 * Turns ranked counts into pie slices, folding the tail into "Others".
 * `beyond` is the count for names ranked below the ones in `items`.
 */
export function toSlices(items, max = 6, beyond = 0) {
  const shown = items.length > max + 1 ? items.slice(0, max) : items.slice(0, max + 1);
  const rest = items.slice(shown.length);
  const slices = shown.map((item, index) => ({
    label: item.name,
    count: item.count,
    color: SLICE_COLORS[index] ?? OTHER_COLOR,
  }));

  const others = rest.reduce((sum, item) => sum + item.count, beyond);
  if (others > 0) {
    slices.push({
      label: "Others",
      count: others,
      color: OTHER_COLOR,
    });
  }

  return slices;
}

/** True when there are several names and none of them is on more than one movie. */
export const noneRepeat = (items) => items.length >= 3 && items[0].count <= 1;

/**
 * How a ranking of names should be drawn. A pie only helps when some names stand
 * out: with no repeats there is nothing to compare, and with a long tail an
 * "Others" slice would swallow the chart, so it is left out and noted instead.
 */
export function rankingView(items, max = 6, beyond = 0) {
  if (noneRepeat(items)) {
    return { names: items.slice(0, 8).map((item) => item.name), slices: [], note: null };
  }

  const slices = toSlices(items, max, beyond);
  const total = slices.reduce((sum, slice) => sum + slice.count, 0);
  const others = slices.find((slice) => slice.label === "Others");

  if (others && others.count > total / 2) {
    return {
      names: null,
      slices: slices.filter((slice) => slice !== others),
      note: "Top names only. Many more appear less often.",
    };
  }
  return { names: null, slices, note: null };
}

/** The derived figures shared by the page and the PDF. */
export function summarise(stats) {
  const unwatched = Math.max(0, stats.movies - stats.watched - stats.inProgress);

  return {
    headline: [
      { label: "MOVIES", value: stats.movies.toLocaleString() },
      { label: "TOTAL RUNTIME", value: formatHours(stats.runtimeSeconds) },
      { label: "ON DISK", value: formatSize(stats.sizeBytes) },
      {
        label: "WITH METADATA",
        value: `${percentOf(stats.withMetadata, stats.movies)}%`,
      },
    ],
    progress: [
      { label: "Watched", count: stats.watched, color: "#dec58e" },
      { label: "In progress", count: stats.inProgress, color: "#9c844f" },
      { label: "Not started", count: unwatched, color: "#3b3831" },
    ],
    records: [
      stats.longest && {
        key: "longest",
        label: "LONGEST MOVIE",
        title: stats.longest.title,
        value: formatLength(stats.longest.value),
      },
      stats.largest && {
        key: "largest",
        label: "LARGEST FILE",
        title: stats.largest.title,
        value: formatSize(stats.largest.value),
      },
    ].filter(Boolean),
  };
}
