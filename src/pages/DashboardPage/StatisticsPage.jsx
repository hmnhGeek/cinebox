import { useCallback, useEffect, useState } from "react";
import { AlertCircle, BarChart3, Download, LoaderCircle } from "lucide-react";
import cineToast from "../../components/CineToast/CineToast";
import { getStatistics } from "../../service/dashboardApi";
import { getPhotoStatistics } from "../../service/photoApi";
import usePhotoCounting from "./usePhotoCounting";
import DashboardTabs from "./DashboardTabs";
import StatisticsFilter from "./StatisticsFilter";
import { buildInsights } from "./statisticsInsights";
import {
  formatHours,
  formatSize,
  movieCount,
  percentOf,
  rankingView,
  summarise,
  toSlices,
} from "./statisticsFormat";
import "./DashboardPage.css";
import "./StatisticsPage.css";

function Panel({ title, note, text, wide, children }) {
  return (
    <section
      className={`dashboard-card statistics-panel${wide ? " is-wide" : ""}`}
    >
      <div className="statistics-panel-head">
        <h2 className="dashboard-label">{title}</h2>
        {note && <span>{note}</span>}
      </div>
      {text && <p className="statistics-insight">{text}</p>}
      {children}
    </section>
  );
}

function Pie({ slices, percent }) {
  const total = slices.reduce((sum, slice) => sum + slice.count, 0);
  const visible = slices.filter((slice) => slice.count > 0);
  const gap = visible.length > 1 ? 0.6 : 0;

  return (
    <div className="statistics-pie">
      <svg viewBox="0 0 42 42" aria-hidden="true">
        {visible.map((slice, index) => {
          const before = visible
            .slice(0, index)
            .reduce((sum, item) => sum + item.count, 0);
          const size = (slice.count / total) * 100;

          return (
            <circle
              key={slice.label}
              cx="21"
              cy="21"
              r="15.915"
              fill="none"
              stroke={slice.color}
              strokeWidth="8"
              pathLength="100"
              strokeDasharray={`${Math.max(0.2, size - gap)} 100`}
              strokeDashoffset={-(before / total) * 100}
              transform="rotate(-90 21 21)"
            >
              <title>{`${slice.label}: ${movieCount(slice.count)}`}</title>
            </circle>
          );
        })}
      </svg>
      <ul className="statistics-legend">
        {slices.map((slice) => (
          <li key={slice.label}>
            <i style={{ background: slice.color }} aria-hidden="true" />
            <span>{slice.label}</span>
            <strong>{slice.count.toLocaleString()}</strong>
            {percent && <em>{percentOf(slice.count, total)}%</em>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Ranking({ items, others, empty, percent }) {
  if (items.length === 0) return <p className="statistics-empty">{empty}</p>;
  // Percentages are shares of all files, so they stay a pie whatever the counts.
  if (percent) return <Pie slices={toSlices(items)} percent />;

  const view = rankingView(items, 6, others);

  if (view.names) {
    return (
      <ul className="statistics-names">
        {view.names.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
    );
  }

  return (
    <>
      <Pie slices={view.slices} percent={percent} />
      {view.note && <p className="statistics-tail-note">{view.note}</p>}
    </>
  );
}

function Decades({ items }) {
  if (items.length === 0) {
    return (
      <p className="statistics-empty">
        Release years appear here once movies have metadata.
      </p>
    );
  }

  const max = Math.max(...items.map((item) => item.count));

  return (
    <div className="statistics-columns-scroll">
      <ul className="statistics-columns">
        {items.map((item) => (
          <li key={item.name} title={`${item.name}: ${movieCount(item.count)}`}>
            <span className="statistics-column-count">{item.count}</span>
            <span className="statistics-column-plot" aria-hidden="true">
              <span style={{ height: `${(item.count / max) * 100}%` }} />
            </span>
            <span className="statistics-column-name">{item.name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function CollectionsTable({ items }) {
  return (
    <div className="statistics-table-scroll">
      <table className="statistics-table">
        <thead>
          <tr>
            <th scope="col">Collection</th>
            <th scope="col">Movies</th>
            <th scope="col">Runtime</th>
            <th scope="col">Size</th>
            <th scope="col">Watched</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id}>
              <th scope="row">{item.title}</th>
              <td>{item.movies.toLocaleString()}</td>
              <td>{formatHours(item.runtimeSeconds)}</td>
              <td>{formatSize(item.sizeBytes)}</td>
              <td>{percentOf(item.watched, item.movies)}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PhotoStatistics({ stats }) {
  const biggest = stats.biggestAlbums ?? [];
  const most = Math.max(1, ...biggest.map((album) => album.photos));

  return (
    <section
      className="statistics-photos"
      aria-labelledby="statistics-photos-title"
    >
      <div className="statistics-photos-head">
        <h2 id="statistics-photos-title">Your photos in numbers</h2>
        <p>
          Photo collections are counted on their own. The collection filter
          above only applies to movies.
        </p>
        {stats.partial && (
          <p role="status">
            Still counting your photos. The figures will appear here.
          </p>
        )}
      </div>

      {!stats.partial && (
        <>
          <div className="dashboard-stats statistics-headline">
            {[
              ["PHOTOS", stats.photos.toLocaleString()],
              ["ALBUMS", stats.albums.toLocaleString()],
              ["COLLECTIONS", stats.collections.toLocaleString()],
              ["ON DISK", formatSize(stats.sizeBytes)],
            ].map(([label, value]) => (
              <div className="dashboard-card dashboard-stat" key={label}>
                <span className="dashboard-label">{label}</span>
                <span className="dashboard-stat-value">{value}</span>
              </div>
            ))}
          </div>

          <div className="statistics-grid">
            <Panel title="PHOTO COLLECTIONS" wide>
              <div className="statistics-table-scroll">
                <table className="statistics-table statistics-table--photos">
                  <thead>
                    <tr>
                      <th scope="col">Collection</th>
                      <th scope="col">Albums</th>
                      <th scope="col">Photos</th>
                      <th scope="col">Size</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.perCollection.map((item) => (
                      <tr key={item.id}>
                        <th scope="row">{item.name}</th>
                        <td>{item.albums.toLocaleString()}</td>
                        <td>{item.photos.toLocaleString()}</td>
                        <td>{formatSize(item.sizeBytes)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>

            {biggest.length > 0 && (
              <Panel title="BIGGEST ALBUMS" note="by photo count" wide>
                <ul className="statistics-albums">
                  {biggest.map((album) => (
                    <li key={`${album.collectionId}/${album.path}`}>
                      <span className="statistics-album-name">
                        {album.name}
                      </span>
                      <span className="statistics-album-collection">
                        {album.collectionName}
                      </span>
                      <span className="statistics-album-bar" aria-hidden="true">
                        <i
                          style={{ width: `${(album.photos / most) * 100}%` }}
                        />
                      </span>
                      <span className="statistics-album-count">
                        {album.photos.toLocaleString()}
                      </span>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
          </div>
        </>
      )}
    </section>
  );
}

export default function StatisticsPage() {
  const [selected, setSelected] = useState(null);
  const [result, setResult] = useState(null);
  const [failedKey, setFailedKey] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [withArtwork, setWithArtwork] = useState(true);
  const [photoStats, setPhotoStats] = useState(null);

  const key = `${attempt}:${selected ? selected.join(",") : "all"}`;

  useEffect(() => {
    const controller = new AbortController();

    getStatistics({ signal: controller.signal, collectionIds: selected })
      .then((data) => setResult({ key, data, selected }))
      .catch((reason) => {
        if (reason.name !== "AbortError") setFailedKey(key);
      });

    return () => controller.abort();
  }, [key, selected]);

  // Photo numbers do not depend on the movie filter, so they load once.
  useEffect(() => {
    const controller = new AbortController();

    getPhotoStatistics(controller.signal)
      .then(setPhotoStats)
      .catch(() => {});

    return () => controller.abort();
  }, [attempt]);

  usePhotoCounting(photoStats, setPhotoStats);

  const countingPhotos = Boolean(photoStats?.partial);
  const hasPhotos = countingPhotos || (photoStats?.photos ?? 0) > 0;

  // While a new selection loads, the previous numbers stay on screen, dimmed.
  const stats = result?.data ?? null;
  const error = failedKey === key;
  const stale = result?.key !== key;
  const options = stats?.available ?? [];

  const download = useCallback(async () => {
    setExporting(true);

    try {
      const { downloadStatisticsPdf } = await import("./statisticsPdf");
      const titles = result.selected
        ? stats.collections.map((item) => item.title)
        : null;
      await downloadStatisticsPdf(stats, titles, withArtwork, photoStats);
      cineToast.success("Your report has been downloaded.", {
        title: "Report ready",
      });
    } catch (reason) {
      console.error(reason);
      cineToast.error("Couldn't create the PDF. Try again.", {
        title: "Report not created",
      });
    } finally {
      setExporting(false);
    }
  }, [stats, result, withArtwork, photoStats]);

  const summary = stats ? summarise(stats) : null;
  const insights = stats
    ? buildInsights(stats, Boolean(result.selected))
    : null;

  return (
    <main className="dashboard-page statistics-page">
      <DashboardTabs />

      <header className="dashboard-header">
        <div>
          <h1>Your library in numbers</h1>
          <p>
            {stats?.movies > 0
              ? insights.cover
              : "A closer look at what you own and what you have watched."}
          </p>
        </div>

        {options.length > 0 && (
          <div className="dashboard-actions statistics-actions">
            <StatisticsFilter
              options={options}
              selected={selected}
              onChange={setSelected}
            />
            <button
              type="button"
              role="switch"
              aria-checked={withArtwork}
              className={`statistics-artwork-switch${withArtwork ? " is-on" : ""}`}
              onClick={() => setWithArtwork((value) => !value)}
              disabled={exporting}
              title="Add movie posters to the PDF report"
            >
              <span>Include artwork</span>
              <i aria-hidden="true" />
            </button>
            <button
              type="button"
              className="app-level-button"
              onClick={download}
              disabled={
                exporting || stale || countingPhotos || !(stats.movies > 0)
              }
              title={countingPhotos ? "Still counting your photos" : undefined}
            >
              {exporting ? (
                <LoaderCircle
                  size={17}
                  className="dashboard-spin"
                  aria-hidden="true"
                />
              ) : (
                <Download size={17} aria-hidden="true" />
              )}
              {exporting ? "Preparing…" : "Download PDF"}
            </button>
          </div>
        )}
      </header>

      {error && (
        <div className="dashboard-error" role="alert">
          <AlertCircle size={18} strokeWidth={1.6} aria-hidden="true" />
          <span>
            Couldn't load your statistics. Check that CineBox is running.
          </span>
          <button
            type="button"
            className="dashboard-link"
            onClick={() => setAttempt((value) => value + 1)}
          >
            Try again
          </button>
        </div>
      )}

      {!stats && !error && (
        <div
          className="dashboard-skeleton"
          role="status"
          aria-label="Loading statistics"
        >
          <span />
          <span />
          <span />
          <span />
        </div>
      )}

      {stats && stats.movies === 0 && !(hasPhotos && !selected) && (
        <div className="dashboard-card statistics-none">
          <BarChart3 size={34} strokeWidth={1.3} aria-hidden="true" />
          <h2>
            {selected ? "No movies in this selection" : "No statistics yet"}
          </h2>
          <p>
            {selected
              ? "Choose another collection, or sync this one first."
              : "Add a collection and sync it, and your numbers will appear here."}
          </p>
        </div>
      )}

      {stats?.movies > 0 && (
        <div
          className={`statistics-content${stale && !error ? " is-stale" : ""}`}
          aria-busy={stale && !error}
        >
          <div className="dashboard-stats statistics-headline">
            {summary.headline.map((item) => (
              <div className="dashboard-card dashboard-stat" key={item.label}>
                <span className="dashboard-label">{item.label}</span>
                <span className="dashboard-stat-value">{item.value}</span>
              </div>
            ))}
          </div>

          <div className="statistics-grid">
            <Panel
              title="WATCH PROGRESS"
              text={insights.progress}
              note={movieCount(stats.movies)}
              wide
            >
              <Pie slices={summary.progress} percent />
            </Panel>

            <Panel title="TOP GENRES" text={insights.genres}>
              <Ranking
                items={stats.genres}
                others={stats.others?.genres}
                empty="Genres appear here once movies have metadata."
              />
            </Panel>
            <Panel title="MOST FEATURED ACTORS" text={insights.actors}>
              <Ranking
                items={stats.actors}
                others={stats.others?.actors}
                empty="Actors appear here once movies have cast information."
              />
            </Panel>

            <Panel title="TOP TAGS" text={insights.tags} wide>
              <Ranking
                items={stats.tags ?? []}
                others={stats.others?.tags}
                empty="Tags appear here once movies have them."
              />
            </Panel>

            <Panel title="MOVIES BY DECADE" text={insights.decades} wide>
              <Decades items={stats.decades} />
            </Panel>

            <Panel title="TOP DIRECTORS" text={insights.directors}>
              <Ranking
                items={stats.directors}
                others={stats.others?.directors}
                empty="Directors appear here once movies have metadata."
              />
            </Panel>
            <Panel title="TOP STUDIOS" text={insights.studios}>
              <Ranking
                items={stats.studios}
                others={stats.others?.studios}
                empty="Studios appear here once movies have metadata."
              />
            </Panel>

            <Panel title="RESOLUTION" text={insights.resolutions}>
              <Ranking
                items={stats.resolutions}
                percent
                empty="Run Sync all to read your files' resolution."
              />
            </Panel>
            <Panel title="VIDEO CODEC" text={insights.videoCodecs}>
              <Ranking
                items={stats.videoCodecs}
                percent
                empty="Run Sync all to read your files' codecs."
              />
            </Panel>

            {summary.records.map((record) => (
              <Panel
                title={record.label}
                text={insights[record.key]}
                key={record.label}
              >
                <p className="statistics-record-value">{record.value}</p>
                <p className="statistics-record-title">{record.title}</p>
              </Panel>
            ))}

            <Panel title="COLLECTIONS" text={insights.collections} wide>
              <CollectionsTable items={stats.collections} />
            </Panel>
          </div>
        </div>
      )}

      {stats && hasPhotos && <PhotoStatistics stats={photoStats} />}
    </main>
  );
}
