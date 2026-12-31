/* How a wishlist entry is put into words, shared by the grid and the film view. */

export const regionName = (code) => {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code);
  } catch {
    return code;
  }
};

export const siteOf = (link) => {
  try {
    return new URL(link).hostname.replace(/^www\./, "");
  } catch {
    return link;
  }
};

export const dateLabel = (day) =>
  day
    ? new Date(`${day}T00:00:00`).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "";

export const runtimeLabel = (minutes) =>
  minutes ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : "";

export const servicesOf = (entry, kind) =>
  entry.services.filter((service) => service.kind === kind).map((service) => service.name);

const KNOWN_SITES = [
  { id: "youtube", name: "YouTube", hosts: ["youtube.com", "youtu.be", "youtube-nocookie.com"] },
  { id: "archive", name: "Internet Archive", hosts: ["archive.org"] },
  { id: "vimeo", name: "Vimeo", hosts: ["vimeo.com"] },
  { id: "dailymotion", name: "Dailymotion", hosts: ["dailymotion.com", "dai.ly"] },
];

/** A site CineBox knows by its address; nothing is asked of the site itself. */
export const knownSite = (link) => {
  if (!link) return null;
  const host = siteOf(link);
  return KNOWN_SITES.find((site) =>
    site.hosts.some((known) => host === known || host.endsWith(`.${known}`))) ?? null;
};

/** A saved link, or a service that costs nothing. */
export const isFree = (entry) =>
  Boolean(entry.link) || servicesOf(entry, "free").length > 0;

/** The one line that says where a wanted film can be watched. */
export function whereLine(entry, region) {
  if (entry.got) {
    if (entry.inLibrary) return { text: "In your library" };
    return { text: entry.removed ? "No longer in library" : "Marked as got" };
  }
  if (entry.link) {
    const site = knownSite(entry.link)?.name ?? siteOf(entry.link);
    return { text: `Free on ${site}`, now: true };
  }
  const [free] = servicesOf(entry, "free");
  if (free) return { text: `Free on ${free}`, now: true };
  const [stream] = servicesOf(entry, "stream");
  if (stream) return { text: `On ${stream}`, now: true };
  const [rent] = servicesOf(entry, "rent");
  if (rent) return { text: `Rent on ${rent}` };
  const [buy] = servicesOf(entry, "buy");
  if (buy) return { text: `Buy on ${buy}` };
  if (entry.byHand) return { text: "Added by you" };
  return { text: entry.checked ? `Not streaming in ${regionName(region)}` : "Streaming not checked" };
}

/** Sections of the "By genre" layout: each film under its first genre. */
export function genreGroupsOf(entries) {
  const groups = new Map();
  const unsorted = [];

  for (const entry of entries) {
    const first = entry.genres?.split(",")[0].trim();
    if (!first) {
      unsorted.push(entry);
      continue;
    }
    // Providers write genres in different cases.
    const name = first[0].toUpperCase() + first.slice(1).toLowerCase();
    groups.set(name, [...(groups.get(name) ?? []), entry]);
  }

  const named = [...groups].sort(([a], [b]) => a.localeCompare(b));
  return unsorted.length ? [...named, ["Unsorted", unsorted]] : named;
}

/** Sections of the "By where to watch" layout, free first. */
export function groupsOf(entries, past) {
  if (past) {
    return [
      ["Still in your library", entries.filter((e) => e.inLibrary)],
      ["Watched and let go", entries.filter((e) => e.removed)],
      ["Not in your library", entries.filter((e) => !e.inLibrary && !e.removed)],
    ].filter(([, list]) => list.length);
  }

  const free = [];
  const sites = new Map();
  const streaming = new Map();
  const paid = [];
  const nowhere = [];

  for (const entry of entries) {
    const [stream] = servicesOf(entry, "stream");
    const site = knownSite(entry.link)?.name;
    if (site) sites.set(site, [...(sites.get(site) ?? []), entry]);
    else if (entry.link || servicesOf(entry, "free").length) free.push(entry);
    else if (stream) streaming.set(stream, [...(streaming.get(stream) ?? []), entry]);
    else if (entry.services.length) paid.push(entry);
    else nowhere.push(entry);
  }

  return [
    ...[...sites].sort().map(([name, list]) => [`On ${name}`, list]),
    ["Free online", free],
    ...[...streaming].sort().map(([name, list]) => [`On ${name}`, list]),
    ["Rent or buy", paid],
    ["Nowhere yet", nowhere],
  ].filter(([, list]) => list.length);
}
