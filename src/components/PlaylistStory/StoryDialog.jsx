import { useEffect, useRef, useState } from "react";
import { BookOpen } from "lucide-react";
import CineDialog from "../CineDialog/CineDialog";
import { STORY_MOODS } from "./storyMoods";
import "./StoryDialog.css";

const LIMIT = 5000;
/** Writes, changes or removes a playlist's story. onSave("", null) removes it. */
function StoryDialog({ playlistName, initialStory, initialMood, onSave, onClose }) {
  const [story, setStory] = useState(initialStory);
  const [mood, setMood] = useState(initialMood ?? "mystery");
  const [removing, setRemoving] = useState(false);
  const fieldRef = useRef(null);

  // The dialog would pick the first mood; the story is what is being written. On touch screens
  // focus stays put, so the keyboard does not cover the dialog as it opens.
  useEffect(() => {
    if (!window.matchMedia("(pointer: coarse)").matches) fieldRef.current?.focus();
  }, []);

  return (
    <CineDialog
      icon={BookOpen}
      title={initialStory ? "Edit the story" : "Write a story"}
      note={`Read full screen from ${playlistName}. Press Enter for a new paragraph.`}
      submitLabel="Save"
      submitDisabled={!story.trim()}
      onSubmit={() => onSave(story.trim(), mood)}
      onClose={onClose}
      extra={
        initialStory
          ? {
              label: removing ? "Press again to remove" : "Remove story",
              tone: removing ? "danger-confirm" : "danger",
              onClick: () => (removing ? onSave("", null) : setRemoving(true)),
            }
          : undefined
      }
    >
      <div className="storydialog-field">
        <div className="storydialog-head">
          <label htmlFor="storydialog-story">Story</label>
          <span id="storydialog-count" className={story.length >= LIMIT ? "is-full" : ""}>
            {story.length.toLocaleString()} / {LIMIT.toLocaleString()}
          </span>
        </div>
        <textarea
          id="storydialog-story"
          aria-describedby="storydialog-count"
          ref={fieldRef}
          value={story}
          maxLength={LIMIT}
          rows={11}
          onChange={(event) => setStory(event.target.value)}
        />
      </div>

      <div className="storydialog-field" role="radiogroup" aria-label="Music mood">
        <span>Music mood</span>
        <div className="storydialog-moods">
          {STORY_MOODS.map(([key, label]) => (
            <label key={key} className={mood === key ? "is-chosen" : ""}>
              <input
                type="radio"
                name="storydialog-mood"
                checked={mood === key}
                onChange={() => setMood(key)}
              />
              {label}
            </label>
          ))}
        </div>
      </div>
    </CineDialog>
  );
}

export default StoryDialog;
