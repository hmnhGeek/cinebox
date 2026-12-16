import { formatSize, movieCount, noneRepeat, percentOf } from "./statisticsFormat";

function leader(items, beyond, flat, single, tie) {
  if (items.length === 0) return null;
  if (noneRepeat(items)) return flat;

  const [first, second] = items;
  if (second && second.count === first.count) {
    const tied = items.filter((item) => item.count === first.count);
    if (beyond > 0 && tied.length === items.length) {
      return `It is a close contest: several names ${tie}, with ${movieCount(first.count)} each.`;
    }
    return tied.length === 2
      ? `${first.name} and ${second.name} ${tie}, with ${movieCount(first.count)} each.`
      : `It is a close contest: ${tied.length} names ${tie}, with ${movieCount(first.count)} each.`;
  }

  const follow = second ? ` ${second.name} follows with ${second.count}.` : "";
  return `${single(first)}${follow}`;
}

function cover(stats) {
  const collections = stats.collections.length;
  const where = `${movieCount(stats.movies)} across ${collections} ${collections === 1 ? "collection" : "collections"}`;
  const hours = stats.runtimeSeconds / 3600;

  if (hours >= 48) return `${where}: about ${Math.round(hours / 24)} days of cinema, without pressing pause.`;
  if (hours >= 2) return `${where}: about ${Math.round(hours)} hours of cinema, without pressing pause.`;
  return `${where}, curated by you.`;
}

function progress({ movies, watched, inProgress }, where) {
  if (watched === 0 && inProgress === 0) return "Everything is still ahead of you. Press play on the first one.";
  if (watched >= movies) return "You have seen every movie in " + where.it + ".";

  const waiting = inProgress > 0
    ? ` ${movieCount(inProgress)} ${inProgress === 1 ? "is" : "are"} waiting for you to pick up where you left off.`
    : "";
  if (watched === 0) return `You have not finished a movie yet.${waiting}`;
  return `You have finished ${watched.toLocaleString()} of ${where.the} ${movieCount(movies)}, or ${percentOf(watched, movies)}% of ${where.it}.${waiting}`;
}

function decades(items, where) {
  if (items.length === 0) return null;
  if (items.length === 1) return `Every dated movie in ${where.it} comes from the ${items[0].name}.`;

  const peak = Math.max(...items.map((item) => item.count));
  const best = items.filter((item) => item.count === peak);
  const span = `${where.It} travels from the ${items[0].name} to the ${items[items.length - 1].name}`;
  return best.length === 1
    ? `${span}, with its richest chapter in the ${best[0].name}: ${movieCount(peak)}.`
    : `${span}, with no single era taking over.`;
}

function fileMix(items, noun, where) {
  if (items.length === 0) return null;

  const total = items.reduce((sum, item) => sum + item.count, 0);
  const [first, second] = items;
  if (items.length === 1) return `Every file we could read shares the same ${noun}: ${first.name}.`;
  return `${first.name} is ${where.the} most common ${noun}, at ${percentOf(first.count, total)}% of the files we could read. ${second.name} follows at ${percentOf(second.count, total)}%.`;
}

function collections(items, where) {
  const filled = items.filter((item) => item.movies > 0);
  if (filled.length === 0) return null;
  if (filled.length === 1) return `Everything in ${where.it} lives in ${filled[0].title}.`;

  const largest = filled.reduce((a, b) => (b.movies > a.movies ? b : a));
  const seen = filled.reduce((a, b) => (b.watched / b.movies > a.watched / a.movies ? b : a));
  const explored = seen.watched > 0
    ? ` You have explored ${seen.title} the most, with ${percentOf(seen.watched, seen.movies)}% watched.`
    : "";
  return `${largest.title} is ${where.the} largest collection, home to ${movieCount(largest.movies)}.${explored}`;
}

function largest(stats, where) {
  if (!stats.largest) return null;

  const share = percentOf(stats.largest.value, stats.sizeBytes);
  return share >= 1
    ? `The heaviest title in ${where.it}, taking up ${share}% of its ${formatSize(stats.sizeBytes)}.`
    : `The heaviest title in ${where.it}.`;
}

/** One or two sentences per section, written from the numbers. */
export function buildInsights(stats, filtered = false) {
  const where = filtered
    ? { it: "this selection", It: "This selection", the: "the" }
    : { it: "your library", It: "Your library", the: "your" };
  const others = stats.others ?? {};

  return {
    cover: cover(stats),
    progress: progress(stats, where),
    genres: leader(
      stats.genres,
      others.genres,
      `No genre appears on more than one movie in ${where.it} yet.`,
      (top) => `${top.name} is the heart of ${where.it}, appearing in ${top.count.toLocaleString()} of ${where.the} ${movieCount(stats.movies)}.`,
      "share the lead",
    ),
    actors: leader(
      stats.actors,
      others.actors,
      `Every actor in ${where.it} appears in just one movie, so no one takes the spotlight yet.`,
      (top) => `${top.name} is the face you will meet most often, appearing in ${movieCount(top.count)}.`,
      "share the spotlight",
    ),
    directors: leader(
      stats.directors,
      others.directors,
      `Every movie in ${where.it} comes from a different director, so no single vision leads yet.`,
      (top) => `No vision shapes ${where.it} more than that of ${top.name}, with ${movieCount(top.count)}.`,
      "share the director's chair",
    ),
    studios: leader(
      stats.studios,
      others.studios,
      `No studio has more than one movie in ${where.it} yet.`,
      (top) => `${top.name} has given more to ${where.it} than any other studio, with ${movieCount(top.count)}.`,
      "share the top billing",
    ),
    tags: leader(
      stats.tags ?? [],
      others.tags,
      `No tag is used on more than one movie in ${where.it} yet.`,
      (top) => `${top.name} is the thread that runs through ${where.it} most, tagged on ${movieCount(top.count)}.`,
      "are your most used tags",
    ),
    decades: decades(stats.decades, where),
    resolutions: fileMix(stats.resolutions, "picture quality", where),
    videoCodecs: fileMix(stats.videoCodecs, "video format", where),
    longest: stats.longest ? `Clear the evening. This is the longest sitting in ${where.it}.` : null,
    largest: largest(stats, where),
    collections: collections(stats.collections, where),
  };
}
