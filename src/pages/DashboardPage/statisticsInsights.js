import { formatSize, movieCount, percentOf } from "./statisticsFormat";

function leader(items, single, tie) {
  if (items.length === 0) return null;

  const [first, second] = items;
  if (second && second.count === first.count) {
    const tied = items.filter((item) => item.count === first.count);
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

function progress({ movies, watched, inProgress }) {
  if (watched === 0 && inProgress === 0) return "Everything is still ahead of you. Press play on the first one.";
  if (watched >= movies) return "You have seen every movie in your library. Time to add something new.";

  const waiting = inProgress > 0
    ? ` ${movieCount(inProgress)} ${inProgress === 1 ? "is" : "are"} waiting for you to pick up where you left off.`
    : "";
  if (watched === 0) return `You have not finished a movie yet.${waiting}`;
  return `You have finished ${watched.toLocaleString()} of your ${movieCount(movies)}, or ${percentOf(watched, movies)}% of the library.${waiting}`;
}

function decades(items) {
  if (items.length === 0) return null;
  if (items.length === 1) return `Every dated movie in your library comes from the ${items[0].name}.`;

  const peak = Math.max(...items.map((item) => item.count));
  const best = items.filter((item) => item.count === peak);
  const span = `Your library travels from the ${items[0].name} to the ${items[items.length - 1].name}`;
  return best.length === 1
    ? `${span}, with its richest chapter in the ${best[0].name}: ${movieCount(peak)}.`
    : `${span}, with no single era taking over.`;
}

function fileMix(items, noun) {
  if (items.length === 0) return null;

  const total = items.reduce((sum, item) => sum + item.count, 0);
  const [first, second] = items;
  if (items.length === 1) return `Every file we could read shares the same ${noun}: ${first.name}.`;
  return `${first.name} is your most common ${noun}, at ${percentOf(first.count, total)}% of the files we could read. ${second.name} follows at ${percentOf(second.count, total)}%.`;
}

function collections(items) {
  const filled = items.filter((item) => item.movies > 0);
  if (filled.length === 0) return null;
  if (filled.length === 1) return `Everything you own lives in ${filled[0].title}.`;

  const largest = filled.reduce((a, b) => (b.movies > a.movies ? b : a));
  const seen = filled.reduce((a, b) => (b.watched / b.movies > a.watched / a.movies ? b : a));
  const explored = seen.watched > 0
    ? ` You have explored ${seen.title} the most, with ${percentOf(seen.watched, seen.movies)}% watched.`
    : "";
  return `${largest.title} is your largest collection, home to ${movieCount(largest.movies)}.${explored}`;
}

function largest(stats) {
  if (!stats.largest) return null;

  const share = percentOf(stats.largest.value, stats.sizeBytes);
  return share >= 1
    ? `The heaviest title on your shelves, taking up ${share}% of your ${formatSize(stats.sizeBytes)} library.`
    : "The heaviest title on your shelves.";
}

/** One or two sentences per section, written from the numbers. */
export function buildInsights(stats) {
  return {
    cover: cover(stats),
    progress: progress(stats),
    genres: leader(
      stats.genres,
      (top) => `${top.name} is the heart of your library, appearing in ${top.count.toLocaleString()} of your ${movieCount(stats.movies)}.`,
      "share the lead",
    ),
    actors: leader(
      stats.actors,
      (top) => `${top.name} is the face you will meet most often, appearing in ${movieCount(top.count)}.`,
      "share the spotlight",
    ),
    directors: leader(
      stats.directors,
      (top) => `No vision shapes your library more than that of ${top.name}, with ${movieCount(top.count)}.`,
      "share the director's chair",
    ),
    studios: leader(
      stats.studios,
      (top) => `${top.name} has given more to your shelves than any other studio, with ${movieCount(top.count)}.`,
      "share the top billing",
    ),
    tags: leader(
      stats.tags ?? [],
      (top) => `${top.name} is the thread that runs through your library most, tagged on ${movieCount(top.count)}.`,
      "are your most used tags",
    ),
    decades: decades(stats.decades),
    resolutions: fileMix(stats.resolutions, "picture quality"),
    videoCodecs: fileMix(stats.videoCodecs, "video format"),
    longest: stats.longest ? "Clear the evening. This is the longest sitting in your library." : null,
    largest: largest(stats),
    collections: collections(stats.collections),
  };
}
