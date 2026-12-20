import { useId, useState } from "react";
import { Plus, X } from "lucide-react";
import PhotoDialog from "../PhotoDialog/PhotoDialog";
import { changePhotoLabels } from "../../service/photoApi";
import { pluralize } from "../../service/photoFormat";
import "./PhotoTagDialog.css";

const lower = (value) => value.toLowerCase();

/** Chips for one kind of label, with a box to add more. */
function Field({ label, placeholder, options, current, added, removed, onAdd, onDrop }) {
  const [text, setText] = useState("");
  const listId = useId();

  const add = () => {
    const value = text.trim();
    setText("");
    if (value) onAdd(value);
  };

  const shown = [
    ...current.filter((value) => !removed.includes(value)),
    ...added,
  ];

  return (
    <div className="phototags-field">
      <span className="phototags-label">{label}</span>

      {shown.length > 0 && (
        <ul className="phototags-chips">
          {shown.map((value) => (
            <li key={value} className={added.includes(value) ? "is-new" : ""}>
              <span>{value}</span>
              <button
                type="button"
                onClick={() => onDrop(value)}
                aria-label={`Remove ${value}`}
              >
                <X size={13} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="phototags-add">
        <input
          type="text"
          value={text}
          list={listId}
          maxLength={80}
          placeholder={placeholder}
          aria-label={`Add to ${label}`}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            // Enter adds the name; it must not save and close the dialog.
            if (event.key === "Enter" && text.trim()) {
              event.preventDefault();
              add();
            }
          }}
          onBlur={add}
        />
        <button type="button" onClick={add} aria-label={`Add to ${label}`}>
          <Plus size={16} aria-hidden="true" />
        </button>
        <datalist id={listId}>
          {options.map((option) => (
            <option key={option} value={option} />
          ))}
        </datalist>
      </div>
    </div>
  );
}

/**
 * Edits the people and tags of one album or several. With several, the chips are
 * everything found on any of them, and removing one removes it from all.
 */
function PhotoTagDialog({ collectionId, albums, actors, tags, onClose, onSaved }) {
  const union = (key) =>
    [...new Set(albums.flatMap((album) => album[key]))].sort((a, b) =>
      a.localeCompare(b),
    );
  const [current] = useState(() => ({
    people: union("people"),
    tags: union("tags"),
  }));
  const [added, setAdded] = useState({ people: [], tags: [] });
  const [removed, setRemoved] = useState({ people: [], tags: [] });

  const add = (kind, value) => {
    const same = (item) => lower(item) === lower(value);
    const existing = current[kind].find(same);

    if (existing) {
      setRemoved((r) => ({ ...r, [kind]: r[kind].filter((v) => !same(v)) }));
      // On one album it is already there; on several, add it to the rest too.
      if (albums.length === 1) return;
    }
    setAdded((a) =>
      a[kind].some(same) ? a : { ...a, [kind]: [...a[kind], value] },
    );
  };

  const drop = (kind, value) => {
    setAdded((a) => ({ ...a, [kind]: a[kind].filter((v) => v !== value) }));
    if (current[kind].includes(value)) {
      setRemoved((r) => ({ ...r, [kind]: [...r[kind], value] }));
    }
  };

  const save = async () => {
    const result = await changePhotoLabels(collectionId, {
      paths: albums.map((album) => album.path),
      addPeople: added.people,
      addTags: added.tags,
      removePeople: removed.people,
      removeTags: removed.tags,
    });
    onSaved(result);
  };

  const field = (kind, label, placeholder, options) => (
    <Field
      label={label}
      placeholder={placeholder}
      options={options}
      // A chip that is also being added is shown once, as new.
      current={current[kind].filter(
        (value) => !added[kind].some((v) => lower(v) === lower(value)),
      )}
      added={added[kind]}
      removed={removed[kind]}
      onAdd={(value) => add(kind, value)}
      onDrop={(value) => drop(kind, value)}
    />
  );

  return (
    <PhotoDialog
      title={albums.length === 1 ? "People and tags" : `Tag ${pluralize(albums.length, "album")}`}
      note={albums.length === 1 ? albums[0].name : "Changes apply to every selected album."}
      submitLabel="Save"
      busyLabel="Saving"
      onSubmit={save}
      onClose={onClose}
    >
      {field("people", "People", "Add an actor or name", actors)}
      {field("tags", "Tags", "Add a tag", tags)}
    </PhotoDialog>
  );
}

export default PhotoTagDialog;
