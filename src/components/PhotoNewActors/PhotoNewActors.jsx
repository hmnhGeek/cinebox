import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { Link } from "react-router-dom";
import { UserPlus } from "lucide-react";
import { getPhotoLabels, resolvePhotoName } from "../../service/photoApi";
import cineToast from "../CineToast/CineToast";
import "./PhotoNewActors.css";

const SHOWN = 6;

const actorsText = (count) => (count === 1 ? "1 person" : `${count} people`);

/** Names on this collection's albums that are not actors yet. Nothing when there are none. */
function PhotoNewActors({ collectionId }) {
  const { isAdmin } = useAuth();
  const [state, setState] = useState({ id: null, names: [] });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    getPhotoLabels(collectionId, controller.signal)
      .then((data) =>
        setState({
          id: collectionId,
          names: data.unknownNames.map((item) => item.name),
        }),
      )
      // Only a hint: the page works without it.
      .catch(() => {});

    return () => controller.abort();
  }, [collectionId]);

  const { names } = state;
  if (!isAdmin || state.id !== collectionId || names.length === 0) return null;

  const addAll = async () => {
    setBusy(true);
    let added = 0;
    try {
      // One at a time, so a failure leaves the rest waiting here.
      for (const name of names) {
        await resolvePhotoName(collectionId, name, true);
        added += 1;
      }
    } catch (error) {
      cineToast.error(error.message, { title: "Actors" });
    }
    if (added > 0) {
      cineToast.success(
        added === 1 ? `${names[0]} is now an actor` : `${added} actors added`,
        { title: "Actors" },
      );
    }
    setState({ id: collectionId, names: names.slice(added) });
    setBusy(false);
  };

  return (
    <section className="photonewactors" aria-label="People to add as actors">
      <div className="photonewactors-text">
        <h2>
          {actorsText(names.length)} in these albums{" "}
          {names.length === 1 ? "is not an actor yet" : "are not actors yet"}
        </h2>
        <p>
          {names.slice(0, SHOWN).join(", ")}
          {names.length > SHOWN && ` and ${names.length - SHOWN} more`}
        </p>
      </div>

      <div className="photonewactors-actions">
        <Link
          className="photos-secondary-button"
          to={`/photos/${encodeURIComponent(collectionId)}/tags`}
        >
          Review
        </Link>
        <button
          type="button"
          className="app-level-button"
          onClick={addAll}
          disabled={busy}
        >
          <UserPlus size={16} aria-hidden="true" />
          {busy ? "Adding..." : names.length === 1 ? "Add actor" : "Add all"}
        </button>
      </div>
    </section>
  );
}

export default PhotoNewActors;
