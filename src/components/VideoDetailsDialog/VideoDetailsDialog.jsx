import { useId, useRef, useState } from "react";
import { Pencil, Plus, Tags, X } from "lucide-react";
import CineDialog from "../CineDialog/CineDialog";
import { updateManagedMetadata } from "../../service/metadataApi";
import { addDetailsToVideos } from "../../service/videoDetailsApi";
import cineToast from "../CineToast/CineToast";
import { announceTagChange } from "./bulkResult";
import "./VideoDetailsDialog.css";

const namesOf = (list) => (list || []).map((entry) => entry.name).filter(Boolean);

const merge = (names, typed) => {
  const next = typed.trim();
  if (!next) return names;

  return names.some((name) => name.toLowerCase() === next.toLowerCase())
    ? names
    : [...names, next];
};

/** A list of names as chips. */
function NameField({ label, one, field, onChange, hint }) {
  const inputId = useId();
  const inputRef = useRef(null);
  const addRef = useRef(null);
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

      <div className="videodetails-add">
        <input
          ref={inputRef}
          id={inputId}
          autoComplete="off"
          value={typed}
          placeholder={`Add ${one}...`}
          maxLength={120}
          onChange={(event) => onChange({ names, typed: event.target.value })}
          onKeyDown={(event) => {
            if (event.key === "Enter" && typed.trim()) {
              event.preventDefault();
              add();
            }
          }}
          // Tabbing on to "Add" must not add first: the button would be disabled under the focus.
          onBlur={(event) => {
            if (event.relatedTarget !== addRef.current) add();
          }}
        />
        <button
          ref={addRef}
          type="button"
          disabled={!typed.trim()}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            add();
            inputRef.current.focus();
          }}
        >
          <Plus size={14} aria-hidden="true" />
          Add
        </button>
      </div>

      {hint && (
        <p className="videodetails-hint" role="status">
          {hint}
        </p>
      )}
    </div>
  );
}

/**
 * Title, tags, people and studios of one video, or names to add to several. Pass `video` to
 * edit one, or `ids` to add to many. With `movies` (the chosen films) only tags are offered.
 */
function VideoDetailsDialog({ video, ids, movies, onClose, onSaved }) {
  const one = Boolean(video);
  const noun = movies ? "movie" : "video";
  const amount = one ? "" : `${ids.length} ${ids.length === 1 ? noun : `${noun}s`}`;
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

  // Said before saving, so choosing a film that already has the tag is no surprise.
  const already = (movies ? merge(tags.names, tags.typed) : [])
    .map((name) => {
      const count = movies.filter((movie) =>
        namesOf(movie.tags).some((tag) => tag.toLowerCase() === name.toLowerCase()),
      ).length;

      return count
        ? `${count} of ${movies.length} already ${count === 1 ? "has" : "have"} “${name}”`
        : null;
    })
    .filter(Boolean);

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
    } else if (movies) {
      announceTagChange(
        await addDetailsToVideos(ids, { tags: chosen.tags, people: [], studios: [] }),
        true,
      );
      onSaved();
    } else {
      await addDetailsToVideos(ids, chosen);
      cineToast.success(`Added to ${amount}.`);
      onSaved();
    }

    onClose();
  };

  return (
    <CineDialog
      icon={one ? Pencil : Tags}
      title={one ? "Edit details" : `${movies ? "Add tags to" : "Add to"} ${amount}`}
      note={
        one
          ? "Saved in CineBox. The file is not renamed."
          : movies
            ? "Tags a movie already has are kept and not added twice. NFO files are updated too."
            : "What each video already has is kept."
      }
      submitLabel="Save"
      submitDisabled={Boolean(movies) && !merge(tags.names, tags.typed).length}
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

      <NameField
        label="Tags"
        one="a tag"
        field={tags}
        onChange={setTags}
        hint={already.length ? `${already.join(". ")}.` : null}
      />
      {!movies && (
        <>
          <NameField label="People" one="a person" field={people} onChange={setPeople} />
          <NameField label="Studios" one="a studio" field={studios} onChange={setStudios} />
        </>
      )}
    </CineDialog>
  );
}

export default VideoDetailsDialog;
