import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import StarRating from "../StarRating/StarRating";
import cineToast from "../CineToast/CineToast";
import DiaryEntryDialog from "./DiaryEntryDialog";
import { addDiaryEntry, getFilmDiary, rateFilm } from "../../service/diaryApi";
import { formatDay } from "../../service/diaryDates";
import "./FilmDiary.css";

// In half stars, from half a star to five.
const VERDICTS = [
  "Poor", "Poor", "Weak", "Weak", "Decent",
  "Good", "Good", "Really good", "Excellent", "A favourite",
];

/**
 * The viewer's rating and last viewing, on a film's page. `refresh` changes when the film is
 * finished, which adds an entry. `adding` opens the dialog for an entry by hand.
 */
function FilmDiary({ mediaItemId, title, refresh, adding, onAddingClose }) {
  // Kept with the film it belongs to, so another film's figures are never shown.
  const [loaded, setLoaded] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(0);
  const diary = loaded?.id === mediaItemId ? loaded.data : null;

  useEffect(() => {
    const controller = new AbortController();

    getFilmDiary(mediaItemId, controller.signal)
      .then((data) => setLoaded({ id: mediaItemId, data }))
      .catch(() => {
        // The page works without it; the stars are simply not offered.
      });

    return () => controller.abort();
  }, [mediaItemId, refresh, saved]);

  const rate = async (halfStars) => {
    setSaving(true);
    try {
      setLoaded({ id: mediaItemId, data: await rateFilm(mediaItemId, halfStars) });
    } catch (failure) {
      cineToast.error(failure.message);
    } finally {
      setSaving(false);
    }
  };

  const add = async (values) => {
    await addDiaryEntry(mediaItemId, values);
    setSaved((count) => count + 1);
    cineToast.success("Added to your diary.");
  };

  const last = diary?.entries[0];
  const halfStars = diary?.halfStars ?? 0;

  return (
    <>
      {diary && (
        <div className="filmdiary">
          <div className="filmdiary-rating">
            {halfStars > 0 && (
              <span className="filmdiary-score" aria-hidden="true">
                {halfStars / 2}
              </span>
            )}
            <div className="filmdiary-verdict">
              <StarRating value={halfStars} onRate={rate} disabled={saving} size={19} />
              <span className="filmdiary-label" aria-live="polite">
                {halfStars ? `Your rating \u00b7 ${VERDICTS[halfStars - 1]}` : "Rate this film"}
              </span>
            </div>
          </div>
          {last && (
            <Link to="/diary" className="filmdiary-last">
              Watched {formatDay(last.watchedOn)}
              {diary.entries.length > 1 ? ` \u00b7 ${diary.entries.length} times` : ""}
            </Link>
          )}
        </div>
      )}

      {adding && (
        <DiaryEntryDialog title={title} entry={null} onSave={add} onClose={onAddingClose} />
      )}
    </>
  );
}

export default FilmDiary;
