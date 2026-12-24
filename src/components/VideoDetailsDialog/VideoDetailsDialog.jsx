import { useEffect, useId, useState } from "react";
import { Pencil, Tags, X } from "lucide-react";
import CineDialog from "../CineDialog/CineDialog";
import { updateManagedMetadata } from "../../service/metadataApi";
import {
  addDetailsToVideos,
  getNameSuggestions,
} from "../../service/videoDetailsApi";
import cineToast from "../CineToast/CineToast";
import "./VideoDetailsDialog.css";

const namesOf = (list) => (list || []).map((entry) => entry.name).filter(Boolean);

const merge = (names, typed) => {
  const next = typed.trim();
  if (!next) return names;

  return names.some((name) => name.toLowerCase() === next.toLowerCase())
    ? names
    : [...names, next];
};

/** A list of names as chips, with suggestions from the ones already in use. */
function NameField({ label, field, suggestions, onChange }) {
  const listId = useId();
  const inputId = useId();
  const { names, typed } = field;

  const add = () => onChange({ names: merge(names, typed), typed: "" });

  return (
    <div className="videodetails-field">
      <label htmlFor={inputId}>{label}</label>

      {names.length > 0 && (
        <ul className="videodetails-chips">
          {names.map((name) => (
            <li key={name}>
              <span>{name}</span>
              <button
                type="button"
                aria-label={`Remove ${name}`}
                onClick={() =>
                  onChange({
                    names: names.filter((entry) => entry !== name),
                    typed,
                  })
                }
              >
                <X size={13} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <input
        id={inputId}
        list={listId}
        value={typed}
        placeholder="Type a name and press Enter"
        maxLength={120}
        onChange={(event) => onChange({ names, typed: event.target.value })}
        onKeyDown={(event) => {
          if (event.key === "Enter" && typed.trim()) {
            event.preventDefault();
            add();
          }
        }}
        onBlur={add}
      />
      <datalist id={listId}>
        {suggestions.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
    </div>
  );
}

/**
 * Title, tags, people and studios of one video, or names to add to several. Pass `video` to
 * edit one, or `ids` to add to many.
 */
function VideoDetailsDialog({ video, ids, onClose, onSaved }) {
  const one = Boolean(video);
  const [title, setTitle] = useState(video?.title || "");
  const [tags, setTags] = useState({ names: namesOf(video?.tags), typed: "" });
  const [people, setPeople] = useState({
    names: namesOf(video?.actors),
    typed: "",
  });
  const [studios, setStudios] = useState({
    names: namesOf(video?.studios),
    typed: "",
  });
  const [suggestions, setSuggestions] = useState({});

  useEffect(() => {
    // Suggestions are a convenience; typing works without them.
    getNameSuggestions().then(setSuggestions, () => {});
  }, []);

  const save = async () => {
    // A name still being typed counts.
    const chosen = {
      tags: merge(tags.names, tags.typed),
      people: merge(people.names, people.typed),
      studios: merge(studios.names, studios.typed),
    };

    if (one) {
      const roles = new Map(
        (video.actors || []).map((actor) => [actor.name, actor.role]),
      );

      const saved = await updateManagedMetadata(video.id, {
        title: title.trim(),
        tags: chosen.tags.map((name) => ({ name })),
        actors: chosen.people.map((name) => ({ name, role: roles.get(name) })),
        studios: chosen.studios.map((name) => ({ name })),
      });

      cineToast.success("Details saved.");
      onSaved(saved);
    } else {
      await addDetailsToVideos(ids, chosen);
      cineToast.success(
        `Added to ${ids.length} ${ids.length === 1 ? "video" : "videos"}.`,
      );
      onSaved();
    }

    onClose();
  };

  return (
    <CineDialog
      icon={one ? Pencil : Tags}
      title={one ? "Edit details" : `Add to ${ids.length} ${ids.length === 1 ? "video" : "videos"}`}
      note={
        one
          ? "Saved in CineBox. The file is not renamed."
          : "What each video already has is kept."
      }
      submitLabel="Save"
      onSubmit={save}
      onClose={onClose}
    >
      {one && (
        <div className="videodetails-field">
          <label htmlFor="videodetails-title">Title</label>
          <input
            id="videodetails-title"
            value={title}
            maxLength={250}
            required
            onChange={(event) => setTitle(event.target.value)}
          />
        </div>
      )}

      <NameField label="Tags" field={tags} onChange={setTags} suggestions={suggestions.tags || []} />
      <NameField label="People" field={people} onChange={setPeople} suggestions={suggestions.people || []} />
      <NameField label="Studios" field={studios} onChange={setStudios} suggestions={suggestions.studios || []} />
    </CineDialog>
  );
}

export default VideoDetailsDialog;
