import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Tag, UserRound } from "lucide-react";
import { getAlbumLabels } from "../../service/photoApi";
import "./PhotoAlbumLabels.css";

/** Who is on this album and how it is tagged. Nothing when there is neither. */
function PhotoAlbumLabels({ collectionId, path, version }) {
  const key = `${collectionId}|${path}`;
  const [state, setState] = useState({ key: null, people: [], tags: [] });

  useEffect(() => {
    const controller = new AbortController();

    getAlbumLabels(collectionId, path, controller.signal)
      .then((data) => setState({ key: `${collectionId}|${path}`, ...data }))
      // Extra detail: the album works without it.
      .catch(() => {});

    return () => controller.abort();
  }, [collectionId, path, version]);

  if (state.key !== key || state.people.length + state.tags.length === 0) {
    return null;
  }

  return (
    <ul className="photoalbumlabels" aria-label="People and tags on this album">
      {state.people.map((person) => (
        <li key={`person-${person.name}`}>
          {person.id ? (
            <Link
              className="photoalbumlabels-chip is-person"
              to={`/discover/actors/${encodeURIComponent(person.id)}?name=${encodeURIComponent(person.name)}`}
            >
              <UserRound size={13} aria-hidden="true" />
              <span>{person.name}</span>
            </Link>
          ) : (
            <span className="photoalbumlabels-chip">
              <UserRound size={13} aria-hidden="true" />
              <span>{person.name}</span>
            </span>
          )}
        </li>
      ))}
      {state.tags.map((tag) => (
        <li key={`tag-${tag}`}>
          {/* Search needs at least two characters. */}
          {tag.length > 1 ? (
            <Link
              className="photoalbumlabels-chip is-link"
              to={`/search?q=${encodeURIComponent(tag)}`}
              aria-label={`Search for ${tag}`}
            >
              <Tag size={12} aria-hidden="true" />
              <span>{tag}</span>
            </Link>
          ) : (
            <span className="photoalbumlabels-chip">
              <Tag size={12} aria-hidden="true" />
              <span>{tag}</span>
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

export default PhotoAlbumLabels;
