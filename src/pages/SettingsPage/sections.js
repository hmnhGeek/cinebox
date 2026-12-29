import {
  Clapperboard,
  House,
  Images,
  Info,
  LibraryBig,
  MessageCircle,
  Play,
  Users,
} from "lucide-react";

/*
 * Every section of Settings, in menu order. `entries` is what the search box finds: each title
 * matches a heading inside the section, which is scrolled to and lit up.
 */
export const SECTIONS = [
  {
    id: "home",
    group: "Your experience",
    title: "Home & browsing",
    description: "What you see first, and how people appear in your library.",
    icon: House,
    entries: [
      ["Show Media Bar", "carousel featured banner hero"],
      ["Show actors with profile images only", "discovery people cast pictures directory"],
    ],
  },
  {
    id: "playback",
    group: "Your experience",
    title: "Playback",
    description: "How your videos start and play.",
    icon: Play,
    entries: [["Default muted playback", "mute sound audio volume"]],
  },
  {
    id: "photos",
    group: "Your experience",
    title: "Photos",
    description: "Albums, slideshows and photo thumbnails.",
    icon: Images,
    entries: [
      ["Show Photos on the home page", "hide albums"],
      ["Photo size", "density grid small large"],
      ["Slideshow speed", "seconds timing"],
      ["Music volume", "slideshow sound audio"],
      ["Prepare photo thumbnails", "album faster", true],
    ],
  },
  {
    id: "library",
    group: "This CineBox",
    title: "Library",
    description: "Hover previews, saved inside each movie's own folder.",
    icon: LibraryBig,
    admin: true,
    entries: [
      ["Create missing previews", "hover generate maintenance"],
      ["Create previews after each sync", "automatic hover"],
      ["Create previews faster", "speed hover performance"],
    ],
  },
  {
    id: "metadata",
    group: "This CineBox",
    title: "Metadata",
    description: "Where film details come from when you add or look up a film.",
    icon: Clapperboard,
    admin: true,
    entries: [
      ["TMDB API key", "poster cast find details add film"],
      ["Add provider", "plugin upload zip metadata"],
    ],
  },
  {
    id: "knox",
    group: "This CineBox",
    title: "Knox assistant",
    description: "Find movies in plain English.",
    icon: MessageCircle,
    admin: true,
    entries: [
      ["Enable AI assistant", "knox chat ai"],
      ["Groq API key", "knox chat ai"],
    ],
  },
  {
    id: "users",
    group: "This CineBox",
    title: "Users",
    description: "Who can sign in, and which collections each person sees.",
    icon: Users,
    admin: true,
    entries: [["Users and access", "accounts password permissions family add user"]],
  },
  {
    id: "about",
    group: "This CineBox",
    title: "About",
    description: "This copy of CineBox.",
    icon: Info,
    entries: [
      ["Version", "release update number"],
      ["Who can reach CineBox", "lan network phone tv devices"],
    ],
  },
];

/** The settings whose name or keywords hold every word typed. */
export function searchSettings(sections, text) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  return sections.flatMap((section) =>
    section.entries
      .filter(([title, keywords]) => {
        const haystack = `${title} ${keywords} ${section.title}`.toLowerCase();
        return words.every((word) => haystack.includes(word));
      })
      .map(([title]) => ({ section, title })),
  );
}
