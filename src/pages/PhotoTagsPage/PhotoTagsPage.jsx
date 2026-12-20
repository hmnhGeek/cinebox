import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ChevronRight, Pencil, Tags } from "lucide-react";
import PhotoTagDialog from "../../components/PhotoTagDialog/PhotoTagDialog";
import PhotoEmpty from "../../components/PhotoEmpty/PhotoEmpty";
import PhotoLoader from "../../components/PhotoLoader/PhotoLoader";
import cineToast from "../../components/CineToast/CineToast";
import {
  changePhotoLabels,
  getPhotoLabels,
  getPhotoLabelSuggestions,
  photoCoverUrl,
  resolvePhotoName,
} from "../../service/photoApi";
import { pluralize } from "../../service/photoFormat";
import "../../components/PhotoShared/PhotoShared.css";
import "./PhotoTagsPage.css";

const PAGE = 100;
const SHOWN_HINTS = 6;

const untagged = (album) => album.people.length === 0 && album.tags.length === 0;

function TagsContent({ collectionId }) {
  const [data, setData] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [onlyUntagged, setOnlyUntagged] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [selected, setSelected] = useState(() => new Set());
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadSuggestions = useCallback(
    (signal) =>
      getPhotoLabelSuggestions(collectionId, signal)
        .then(setSuggestions)
        .catch(() => {}),
    [collectionId],
  );

  useEffect(() => {
    const controller = new AbortController();

    getPhotoLabels(collectionId, controller.signal)
      .then(setData)
      .catch((err) => {
        if (err.name !== "AbortError") setError(err.message);
      });
    loadSuggestions(controller.signal);

    return () => controller.abort();
  }, [collectionId, loadSuggestions]);

  const run = async (action, done) => {
    setBusy(true);
    try {
      setData(await action());
      await loadSuggestions();
      if (done) cineToast.success(done, { title: "Tags" });
    } catch (err) {
      cineToast.error(err.message, { title: "Tags" });
    } finally {
      setBusy(false);
    }
  };

  if (error) {
    return (
      <PhotoEmpty tone="error" title="This folder isn't available" text={error}>
        <Link className="photos-secondary-button" to="/">
          Back to collections
        </Link>
      </PhotoEmpty>
    );
  }

  if (!data) return <PhotoLoader variant="grid" label="Reading albums" />;

  const needle = query.trim().toLowerCase();
  const albums = data.albums.filter(
    (album) =>
      (!onlyUntagged || untagged(album)) &&
      (!needle ||
        [album.name, ...album.people, ...album.tags].some((text) =>
          text.toLowerCase().includes(needle),
        )),
  );
  const tagged = data.albums.filter((album) => !untagged(album)).length;
  const chosen = data.albums.filter((album) => selected.has(album.path));
  const allChosen =
    albums.length > 0 && albums.every((album) => selected.has(album.path));

  const toggle = (path) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });

  return (
    <>
      <header className="phototagspage-header">
        <nav className="phototagspage-crumbs" aria-label="Breadcrumb">
          <Link to="/">Collections</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <Link to={`/photos/${collectionId}`}>{data.collectionName}</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <span aria-current="page">People and tags</span>
        </nav>
        <h1>People and tags</h1>
        <p>
          {tagged.toLocaleString()} of {pluralize(data.albums.length, "album")}{" "}
          tagged
        </p>
      </header>

      {suggestions.length > 0 && (
        <section className="phototagspage-panel">
          <h2>Suggested from file names</h2>
          <ul>
            {suggestions.slice(0, SHOWN_HINTS).map((item) => (
              <li key={item.name}>
                <span>
                  <strong>{item.name}</strong> in{" "}
                  {pluralize(item.paths.length, "album")}
                </span>
                <span className="phototagspage-actions">
                  <button
                    type="button"
                    className="phototagspage-link"
                    disabled={busy}
                    onClick={() => {
                      setSelected(new Set(item.paths));
                      setQuery("");
                      setOnlyUntagged(false);
                    }}
                  >
                    Select
                  </button>
                  <button
                    type="button"
                    className="photos-secondary-button"
                    disabled={busy}
                    onClick={() =>
                      run(
                        () =>
                          changePhotoLabels(collectionId, {
                            paths: item.paths,
                            addPeople: [item.name],
                          }),
                        `Added ${item.name}`,
                      )
                    }
                  >
                    Add to all
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {data.unknownNames.length > 0 && (
        <section className="phototagspage-panel">
          <h2>Names that are not actors yet</h2>
          <ul>
            {data.unknownNames.slice(0, SHOWN_HINTS).map((item) => (
              <li key={item.name}>
                <span>
                  <strong>{item.name}</strong> in{" "}
                  {pluralize(item.albums, "album")}
                </span>
                <span className="phototagspage-actions">
                  <button
                    type="button"
                    className="phototagspage-link"
                    disabled={busy}
                    onClick={() =>
                      run(() => resolvePhotoName(collectionId, item.name, false))
                    }
                  >
                    Ignore
                  </button>
                  <button
                    type="button"
                    className="photos-secondary-button"
                    disabled={busy}
                    onClick={() =>
                      run(
                        () => resolvePhotoName(collectionId, item.name, true),
                        `${item.name} is now an actor`,
                      )
                    }
                  >
                    Add actor
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="phototagspage-toolbar">
        <input
          type="search"
          value={query}
          placeholder="Filter albums, people or tags"
          aria-label="Filter albums"
          onChange={(event) => {
            setQuery(event.target.value);
            setLimit(PAGE);
          }}
        />
        <button
          type="button"
          className={`photos-secondary-button${onlyUntagged ? " is-active" : ""}`}
          aria-pressed={onlyUntagged}
          onClick={() => {
            setOnlyUntagged((value) => !value);
            setLimit(PAGE);
          }}
        >
          Not tagged yet
        </button>
      </div>

      <div className="phototagspage-selection">
        <label>
          <input
            type="checkbox"
            checked={allChosen}
            onChange={() =>
              setSelected(
                allChosen ? new Set() : new Set(albums.map((a) => a.path)),
              )
            }
          />
          <span>
            {chosen.length > 0
              ? `${chosen.length} selected`
              : `Select all ${albums.length}`}
          </span>
        </label>
        <button
          type="button"
          className="app-level-button"
          disabled={busy || chosen.length === 0}
          onClick={() => setEditing(chosen)}
        >
          <Tags size={16} aria-hidden="true" />
          Tag selected
        </button>
      </div>

      {albums.length === 0 && (
        <p className="phototagspage-none">No albums match.</p>
      )}

      <ul className="phototagspage-list">
        {albums.slice(0, limit).map((album) => (
          <li key={album.path} className={selected.has(album.path) ? "is-selected" : ""}>
            <label className="phototagspage-row">
              <input
                type="checkbox"
                checked={selected.has(album.path)}
                onChange={() => toggle(album.path)}
              />
              <img src={photoCoverUrl(album.cover, 320)} alt="" loading="lazy" />
              <span className="phototagspage-text">
                <span className="phototagspage-name" title={album.name}>
                  {album.name}
                </span>
                <span className="phototagspage-chips">
                  {album.people.map((name) => (
                    <em key={`p-${name}`} className="is-person">{name}</em>
                  ))}
                  {album.tags.map((tag) => (
                    <em key={`t-${tag}`}>{tag}</em>
                  ))}
                  {untagged(album) && (
                    <span>{pluralize(album.photoCount, "photo")}, not tagged</span>
                  )}
                </span>
              </span>
            </label>
            <button
              type="button"
              className="photos-icon-button"
              onClick={() => setEditing([album])}
              aria-label={`Edit people and tags of ${album.name}`}
            >
              <Pencil size={15} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>

      {albums.length > limit && (
        <button
          type="button"
          className="photos-secondary-button phototagspage-more"
          onClick={() => setLimit((value) => value + PAGE)}
        >
          Show more
        </button>
      )}

      {editing && (
        <PhotoTagDialog
          collectionId={collectionId}
          albums={editing}
          actors={data.actors}
          tags={data.tags}
          onClose={() => setEditing(null)}
          onSaved={(result) => {
            setData(result);
            setEditing(null);
            setSelected(new Set());
            loadSuggestions();
          }}
        />
      )}
    </>
  );
}

function PhotoTagsPage() {
  const { collectionId } = useParams();

  return (
    <div className="photos-page">
      <div className="phototagspage">
        <TagsContent key={collectionId} collectionId={collectionId} />
      </div>
    </div>
  );
}

export default PhotoTagsPage;
