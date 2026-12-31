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
