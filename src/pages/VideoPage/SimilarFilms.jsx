import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import PosterRail from "../../components/PosterRail/PosterRail";
import { getSimilarTitles, posterUrlOf } from "../../service/similarApi";

/** A poster row of films like the one on the page. */
function SimilarFilms({ mediaItemId }) {
  const { state } = useLocation();
  const [films, setFilms] = useState([]);

  useEffect(() => {
    const controller = new AbortController();

    getSimilarTitles(mediaItemId, { signal: controller.signal }).then(
      setFilms,
      // The page is complete without this row.
      () => {},
    );

    return () => controller.abort();
  }, [mediaItemId]);

  if (films.length === 0) return null;

  return (
    <section className="detail-section similar-films">
      <h2>Similar films</h2>
      <PosterRail
        label="Similar films"
        items={films.map((film) => ({
          id: film.id,
          title: film.title,
          meta: film.year,
          imageUrl: posterUrlOf(film.id),
          to: `/videos/${film.collectionId}/${film.id}`,
          // Keeps "Back to Search Results" or "Back to Playlist" (or Favourites)
          // working after hopping between films.
          state:
            state?.fromSearch || ["playlist", "favorites"].includes(state?.from?.type)
              ? state
              : undefined,
        }))}
      />
    </section>
  );
}

export default SimilarFilms;
