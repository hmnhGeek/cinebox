import "./SelectionBar.css";

/**
 * What can be done with the titles picked in a collection. It stays at the foot of the screen,
 * so it is in reach however far down the picking goes.
 */
function SelectionBar({
  count,
  filmFeatures,
  canEdit,
  onPlaylist,
  onAdd,
  onRemove,
  onSelectAll,
  onDone,
}) {
  return (
    <div
      className={`selectionbar${canEdit ? "" : " selectionbar-playlist-only"}`}
      role="region"
      aria-label="Selected titles"
    >
      <span className="selectionbar-count" role="status">
        {count} selected
      </span>

      <button
        type="button"
        className="selectionbar-button selectionbar-playlist"
        disabled={count === 0}
        onClick={onPlaylist}
      >
        Add to playlist
      </button>
      {canEdit && (
        <>
          <button
            type="button"
            className="app-level-button selectionbar-add"
            disabled={count === 0}
            onClick={onAdd}
          >
            {filmFeatures ? "Add tags" : "Add tags, people, studios"}
          </button>
          <button
            type="button"
            className="selectionbar-button selectionbar-remove"
            disabled={count === 0}
            onClick={onRemove}
          >
            {filmFeatures ? "Remove tags…" : "Remove…"}
          </button>
        </>
      )}
      <button
        type="button"
        className="selectionbar-button selectionbar-all"
        onClick={onSelectAll}
      >
        Select all shown
      </button>
      <button
        type="button"
        className="selectionbar-button selectionbar-done"
        onClick={onDone}
      >
        Done
      </button>
    </div>
  );
}

export default SelectionBar;
