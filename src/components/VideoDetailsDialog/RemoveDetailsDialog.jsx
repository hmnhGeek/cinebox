import { useState } from "react";
import { Eraser, Search } from "lucide-react";
import CineDialog from "../CineDialog/CineDialog";
import { removeDetailsFromVideos } from "../../service/videoDetailsApi";
import cineToast from "../CineToast/CineToast";
import { announceTagChange } from "./bulkResult";
import "./VideoDetailsDialog.css";

const GROUPS = [
  { key: "tags", label: "Tags", field: "tags" },
  { key: "people", label: "People", field: "actors" },
  { key: "studios", label: "Studios", field: "studios" },
];

/**
 * Takes tags, people or studios off the chosen videos. Lists only what they have. For `movies`
 * only tags are offered, each with how many of the chosen films have it.
 */
function RemoveDetailsDialog({ videos, movies = false, onClose, onSaved }) {
  const [chosen, setChosen] = useState({
    tags: new Set(),
    people: new Set(),
    studios: new Set(),
  });

  const [query, setQuery] = useState("");

  const having = (name) =>
    videos.filter((video) => (video.tags || []).some((tag) => tag.name === name)).length;

  const groups = GROUPS.filter((group) => !movies || group.key === "tags").map((group) => ({
    ...group,
    names: [
      ...new Set(
        videos.flatMap((video) =>
          (video[group.field] || []).map((entry) => entry.name),
        ),
      ),
    ].sort((a, b) => a.localeCompare(b)),
  })).filter((group) => group.names.length > 0);

  const toggle = (key, name) => {
    const next = new Set(chosen[key]);
    if (!next.delete(name)) next.add(name);
    setChosen({ ...chosen, [key]: next });
  };

  // What is already picked stays in sight, so nothing is removed unseen.
  const sought = query.trim().toLowerCase();
  const shown = groups
    .map((group) => ({
      ...group,
      names: group.names.filter(
        (name) => chosen[group.key].has(name) || name.toLowerCase().includes(sought),
      ),
    }))
    .filter((group) => group.names.length > 0);
  const matched = groups.some((group) =>
    group.names.some((name) => name.toLowerCase().includes(sought)),
  );
  const searched = movies ? "tags" : "tags, people, studios";

  const count = chosen.tags.size + chosen.people.size + chosen.studios.size;
  const noun = movies ? "movie" : "video";
  const amount = `${videos.length} ${videos.length === 1 ? noun : `${noun}s`}`;

  return (
    <CineDialog
      icon={Eraser}
      title={`${movies ? "Remove tags from" : "Remove from"} ${amount}`}
      note={
        movies
          ? "Movies without a chosen tag are left as they are. NFO files are updated too."
          : "Choose what to take off. The video files are not touched."
      }
      submitLabel="Remove"
      submitDisabled={count === 0}
      onClose={onClose}
      onSubmit={async () => {
        const result = await removeDetailsFromVideos(
          videos.map((video) => video.id),
          {
            tags: [...chosen.tags],
            people: [...chosen.people],
            studios: [...chosen.studios],
          },
        );
        if (movies) announceTagChange(result, false);
        else cineToast.success(`Removed from ${amount}.`);
        onSaved();
        onClose();
      }}
    >
      {groups.length === 0 && (
        <p className="videodetails-empty">
          {movies ? "These movies have no tags." : "These videos have no tags, people or studios."}
        </p>
      )}

      {groups.length > 0 && (
        <div className="videodetails-field videodetails-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            autoComplete="off"
            aria-label={`Search ${searched}`}
            placeholder={`Search ${searched}...`}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              // Enter here must not press "Remove"; Escape clears before it closes.
              if (event.key === "Enter") event.preventDefault();
              if (event.key === "Escape" && query) {
                event.preventDefault();
                event.stopPropagation();
                setQuery("");
              }
            }}
          />
        </div>
      )}

      {groups.length > 0 && !matched && (
        <p className="videodetails-empty" role="status">
          Nothing matches “{query.trim()}”.
        </p>
      )}

      {shown.map((group) => (
        <div className="videodetails-field" key={group.key}>
          <label>{group.label}</label>
          <div className="videodetails-toggles">
            {group.names.map((name) => (
              <button
                type="button"
                key={name}
                aria-pressed={chosen[group.key].has(name)}
                onClick={() => toggle(group.key, name)}
              >
                {name}
                {movies && videos.length > 1 && ` · ${having(name)} of ${videos.length}`}
              </button>
            ))}
          </div>
        </div>
      ))}
    </CineDialog>
  );
}

export default RemoveDetailsDialog;
