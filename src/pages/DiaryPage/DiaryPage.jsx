import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { NotebookPen, Pencil, Trash2 } from "lucide-react";
import CineDialog from "../../components/CineDialog/CineDialog";
import DiaryEntryDialog from "../../components/FilmDiary/DiaryEntryDialog";
import StarRating from "../../components/StarRating/StarRating";
import cineToast from "../../components/CineToast/CineToast";
import {
  deleteDiaryEntry,
  diaryImageUrl,
  getDiary,
  getDiaryYears,
  updateDiaryEntry,
} from "../../service/diaryApi";
import { dayParts, formatDay, formatMonth } from "../../service/diaryDates";
import "./DiaryPage.css";

// What the server sends at a time.
const PAGE_SIZE = 50;

const totalOf = (page) => page.totalElements ?? page.page?.totalElements ?? 0;

/* Entries arrive newest first, so each month is one run. */
function byMonth(lines) {
  const months = [];
  for (const line of lines) {
    const month = formatMonth(line.watchedOn);
    if (months.at(-1)?.month !== month) months.push({ month, lines: [] });
    months.at(-1).lines.push(line);
  }
  return months;
}

export default function DiaryPage() {
  // "" is every year.
  const [year, setYear] = useState("");
  const [years, setYears] = useState([]);
  const [attempt, setAttempt] = useState(0);
  const [changes, setChanges] = useState(0);
  // Kept with its year, so another year's rows are never shown under a chip.
  const [loaded, setLoaded] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const diary = loaded?.year === year ? loaded : null;

  useEffect(() => {
    const controller = new AbortController();

    getDiary(0, year, controller.signal)
      .then((page) => {
        setLoaded({ year, lines: page.content, total: totalOf(page) });
        setError("");
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setError(failure.message);
      });

    return () => controller.abort();
  }, [year, attempt]);

  useEffect(() => {
    const controller = new AbortController();

    getDiaryYears(controller.signal)
      .then(setYears)
      .catch(() => {
        // The diary reads fine without the chips.
      });

    return () => controller.abort();
  }, [attempt, changes]);

  const reload = () => {
    setError("");
    setAttempt((value) => value + 1);
  };

  // Applies a change to the rows on screen, if they are still this year's.
  const patch = (change) =>
    setLoaded((current) => (current?.year === year ? { ...current, ...change(current) } : current));

  async function showMore() {
    setLoadingMore(true);
    try {
      // After a row has gone, the list on the server has moved up, so the part-read page is
      // read again along with the one after it.
      const first = Math.floor(diary.lines.length / PAGE_SIZE);
      const wanted = diary.lines.length % PAGE_SIZE ? [first, first + 1] : [first];
      const pages = await Promise.all(wanted.map((page) => getDiary(page, year)));
      patch(({ lines }) => {
        const seen = new Set(lines.map((line) => line.id));
        return {
          lines: [...lines, ...pages.flatMap((page) => page.content).filter((line) => !seen.has(line.id))],
          total: totalOf(pages[0]),
        };
      });
    } catch (failure) {
      cineToast.error(failure.message);
    } finally {
      setLoadingMore(false);
    }
  }

  async function save(values) {
    const entry = await updateDiaryEntry(editing.id, values);
    const { id } = editing;

    patch(({ lines, total }) => {
      const changed = { ...lines.find((line) => line.id === id), ...entry };
      const others = lines.filter((line) => line.id !== id);
      // Moved to another year: it leaves this list.
      if (year && !entry.watchedOn.startsWith(year)) return { lines: others, total: total - 1 };
      // Moved below what has been read: it comes back with "Show more".
      if (lines.length < total && entry.watchedOn < lines.at(-1).watchedOn) return { lines: others };
      return {
        lines: [...others, changed].sort((a, b) => b.watchedOn.localeCompare(a.watchedOn)),
      };
    });
    setChanges((value) => value + 1);
  }

  async function destroy() {
    await deleteDiaryEntry(deleting.id);
    const { id } = deleting;
    setDeleting(null);

    // The last one on screen: read again, or leave a year that is now empty.
    if (diary.lines.length === 1) {
      if (diary.total === 1) setYear("");
      reload();
      return;
    }

    patch(({ lines, total }) => ({
      lines: lines.filter((line) => line.id !== id),
      total: total - 1,
    }));
    setChanges((value) => value + 1);
  }

  const lines = diary?.lines ?? [];

  return (
    <main className="app diary-page">
      <div className="diary-content">
        <header className="diary-heading">
          <div>
            <span className="diary-eyebrow">YOUR VIEWING HISTORY</span>
            <h1>My diary</h1>
            <p>The films you have watched, and when.</p>
          </div>
          {diary?.total > 0 && (
            <p className="diary-total">
              <strong>{diary.total}</strong>
              {diary.total === 1 ? "viewing" : "viewings"}
            </p>
          )}
        </header>

        {years.length > 1 && (
          <div className="diary-years" role="group" aria-label="Filter by year">
            {[{ year: "", count: years.reduce((sum, entry) => sum + entry.count, 0) }, ...years].map(
              (entry) => (
                <button
                  key={entry.year || "all"}
                  type="button"
                  aria-pressed={year === entry.year}
                  className={`diary-year${year === entry.year ? " is-active" : ""}`}
                  onClick={() => {
                    setError("");
                    setYear(entry.year);
                  }}
                >
                  {entry.year || "All"}
                  <span>{entry.count}</span>
                </button>
              ),
            )}
          </div>
        )}

        {error && (
          <div className="diary-state" role="alert">
            <h2>Your diary could not be loaded</h2>
            <p>{error}</p>
            <button type="button" className="diary-button" onClick={reload}>
              Try again
            </button>
          </div>
        )}

        {!error && !diary && <p className="diary-state">Loading...</p>}

        {!error && diary && lines.length === 0 && (
          <div className="diary-state">
            <NotebookPen size={30} strokeWidth={1.3} aria-hidden="true" />
            <h2>Nothing here yet</h2>
            <p>
              A film appears here when you play it to the end. You can also choose Add to
              diary from the menu on its page.
            </p>
          </div>
        )}

        {!error &&
          byMonth(lines).map(({ month, lines: entries }) => (
            <section key={month} className="diary-month">
              <h2>{month}</h2>
              <ul>
                {entries.map((line) => {
                  const page = `/videos/${encodeURIComponent(line.collectionId)}/${encodeURIComponent(line.mediaItemId)}`;
                  const { date, weekday } = dayParts(line.watchedOn);
                  return (
                    <li key={line.id}>
                      <time className="diary-date" dateTime={line.watchedOn} title={formatDay(line.watchedOn)}>
                        <strong>{date}</strong>
                        {weekday}
                      </time>
                      <Link to={page} state={{ from: { type: "diary" } }} tabIndex={-1} aria-hidden="true">
                        <img
                          src={diaryImageUrl(line.posterUrl)}
                          alt=""
                          loading="lazy"
                          onError={(event) => {
                            event.currentTarget.style.visibility = "hidden";
                          }}
                        />
                      </Link>
                      <div className="diary-entry">
                        <Link to={page} state={{ from: { type: "diary" } }} className="diary-title">
                          {line.title}
                        </Link>
                        <StarRating value={line.halfStars ?? 0} size={15} />
                        {line.note && <p>{line.note}</p>}
                      </div>
                      <div className="diary-actions">
                        <button
                          type="button"
                          aria-label={`Edit entry: ${line.title}, ${formatDay(line.watchedOn)}`}
                          title="Edit entry"
                          onClick={() => setEditing(line)}
                        >
                          <Pencil size={16} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete entry: ${line.title}, ${formatDay(line.watchedOn)}`}
                          title="Delete entry"
                          onClick={() => setDeleting(line)}
                        >
                          <Trash2 size={16} aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}

        {!error && diary && lines.length < diary.total && (
          <button type="button" className="diary-button" onClick={showMore} disabled={loadingMore}>
            {loadingMore ? "Loading..." : "Show more"}
          </button>
        )}
      </div>

      {editing && (
        <DiaryEntryDialog
          title={editing.title}
          entry={editing}
          onSave={save}
          onClose={() => setEditing(null)}
        />
      )}

      {deleting && (
        <CineDialog
          icon={Trash2}
          title="Delete diary entry?"
          note={`${deleting.title}, ${formatDay(deleting.watchedOn)}`}
          submitLabel="Delete"
          busyLabel="Deleting..."
          onSubmit={destroy}
          onClose={() => setDeleting(null)}
        >
          <p className="diary-confirm">The film and your rating of it stay.</p>
        </CineDialog>
      )}
    </main>
  );
}
