import { useState } from "react";
import { Eraser } from "lucide-react";
import CineDialog from "../CineDialog/CineDialog";
import { removeDetailsFromVideos } from "../../service/videoDetailsApi";
import cineToast from "../CineToast/CineToast";
import "./VideoDetailsDialog.css";

const GROUPS = [
  { key: "tags", label: "Tags", field: "tags" },
  { key: "people", label: "People", field: "actors" },
  { key: "studios", label: "Studios", field: "studios" },
];

/** Takes tags, people or studios off the chosen videos. Lists only what they have. */
function RemoveDetailsDialog({ videos, onClose, onSaved }) {
  const [chosen, setChosen] = useState({
    tags: new Set(),
    people: new Set(),
    studios: new Set(),
  });

  const groups = GROUPS.map((group) => ({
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

  const count = chosen.tags.size + chosen.people.size + chosen.studios.size;
  const amount = `${videos.length} ${videos.length === 1 ? "video" : "videos"}`;

  return (
    <CineDialog
      icon={Eraser}
      title={`Remove from ${amount}`}
      note="Choose what to take off. The video files are not touched."
      submitLabel="Remove"
      submitDisabled={count === 0}
      onClose={onClose}
      onSubmit={async () => {
        await removeDetailsFromVideos(
          videos.map((video) => video.id),
          {
            tags: [...chosen.tags],
            people: [...chosen.people],
            studios: [...chosen.studios],
          },
        );
        cineToast.success(`Removed from ${amount}.`);
        onSaved();
        onClose();
      }}
    >
      {groups.length === 0 && (
        <p className="videodetails-empty">
          These videos have no tags, people or studios.
        </p>
      )}

      {groups.map((group) => (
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
              </button>
            ))}
          </div>
        </div>
      ))}
    </CineDialog>
  );
}

export default RemoveDetailsDialog;
