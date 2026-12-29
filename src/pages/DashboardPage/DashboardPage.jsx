import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Clapperboard,
  FilePlus2,
  Film,
  Play,
  Plus,
  RefreshCw,
} from "lucide-react";
import AddFilmDialog from "../../components/AddFilmDialog/AddFilmDialog";
import CreateCollectionModal from "../../components/CreateCollectionModal/CreateCollectionModal";
import { usePreviewTasks } from "../../context/PreviewContext";
import { useSyncAll } from "../../context/SyncAllContext";
import {
  ASSISTANT_CONFIG_CHANGED_EVENT,
  getAssistantStatus,
} from "../../service/assistantApi";
import { getProviders } from "../../service/providerApi";
import { createCollection } from "../../service/collectionApi";
import { getDashboard, mediaImageUrl } from "../../service/dashboardApi";
import { getContinueWatching } from "../../service/playbackApi";
import { getPhotoStatistics } from "../../service/photoApi";
import BackupCard from "../../components/Backup/BackupCard";
import { getBackupStatus } from "../../service/backupApi";
import DashboardTabs from "./DashboardTabs";
import usePhotoCounting from "./usePhotoCounting";
import "./DashboardPage.css";

const IDLE_REFRESH_MS = 15000;
const BUSY_REFRESH_MS = 2000;
const ACTIVE = ["QUEUED", "IN_PROGRESS"];

function formatSize(bytes) {
  if (!bytes) return "0 GB";
  const gb = bytes / 1024 ** 3;
  if (gb >= 1024) return `${(gb / 1024).toFixed(1)} TB`;
  if (gb >= 1) return `${gb.toFixed(gb < 10 ? 1 : 0)} GB`;
  return `${Math.max(1, Math.round(bytes / 1024 ** 2))} MB`;
}

function formatRuntime(seconds) {
  if (!seconds) return "0 h";
  if (seconds < 3600) return `${Math.max(1, Math.round(seconds / 60))} min`;
  return `${Math.round(seconds / 3600).toLocaleString()} h`;
}

function formatRemaining(seconds) {
  if (!seconds || seconds <= 0) return null;
  const total = Math.ceil(seconds / 60);
  const hours = Math.floor(total / 60);
  return hours > 0 ? `${hours}h ${total % 60}m left` : `${total} min left`;
}

function formatAgo(value) {
  if (!value) return null;
  const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60000);
  if (minutes < 1) return "just now";
  const units = [
    [1440, "day"],
    [60, "hour"],
    [1, "minute"],
  ];
  const [size, unit] = units.find(([size]) => minutes >= size);
  const count = Math.floor(minutes / size);
  return `${count} ${unit}${count === 1 ? "" : "s"} ago`;
}

const BACKUP_REMINDER_DAYS = 30;

function backupDue(status) {
  if (!status) return null;
  if (!status.lastBackup) return "Your library has never been backed up";

  const days = Math.floor(
    (Date.now() - new Date(status.lastBackup).getTime()) / 86400000,
  );
  return days > BACKUP_REMINDER_DAYS ? `Last backup was ${days} days ago` : null;
}

function greeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  return "Good evening";
}

const moviePath = (movie) =>
  `/videos/${encodeURIComponent(movie.collectionId)}/${encodeURIComponent(movie.mediaItemId)}`;

function Artwork({ mediaItemId, kinds }) {
  const [index, setIndex] = useState(0);

  if (index >= kinds.length) {
    return (
      <span className="dashboard-art dashboard-art-empty" aria-hidden="true">
        <Film size={28} strokeWidth={1.4} />
      </span>
    );
  }

  return (
    <img
      className="dashboard-art"
      src={mediaImageUrl(kinds[index], mediaItemId)}
      alt=""
      loading="lazy"
      onError={() => setIndex((current) => current + 1)}
    />
  );
}

function Bar({ percent, label }) {
  return (
    <span
      className="dashboard-bar"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
    >
      <span style={{ width: `${percent}%` }} />
    </span>
  );
}

function Stat({ label, value, percent }) {
  return (
    <div className="dashboard-card dashboard-stat">
      <span className="dashboard-label">{label}</span>
      <span className="dashboard-stat-value">{value}</span>
      {percent !== undefined && <Bar percent={percent} label={label} />}
    </div>
  );
}

function PhotoStats({ stats }) {
  // Figures that do not yet cover every collection are not shown as if they did.
  const figure = (value) => (stats.partial ? "…" : value);

  return (
    <section
      className="dashboard-photos"
      aria-labelledby="dashboard-photos-title"
    >
      <div className="dashboard-row">
        <h2 className="dashboard-label" id="dashboard-photos-title">
          PHOTO LIBRARY
        </h2>
        <Link className="dashboard-link" to="/">
          View photo collections
        </Link>
      </div>
      {stats.partial && (
        <p className="dashboard-counting" role="status">
          Still counting your photos.
        </p>
      )}
      <div className="dashboard-stats">
        <Stat label="PHOTOS" value={figure(stats.photos.toLocaleString())} />
        <Stat label="ALBUMS" value={figure(stats.albums.toLocaleString())} />
        <Stat
          label="COLLECTIONS"
          value={stats.collections.toLocaleString()}
        />
        <Stat label="ON DISK" value={figure(formatSize(stats.sizeBytes))} />
      </div>
    </section>
  );
}

function VideoStats({ stats }) {
  const watched =
    stats.videos > 0 ? Math.round((stats.watched / stats.videos) * 100) : 0;

  return (
    <section
      className="dashboard-photos"
      aria-labelledby="dashboard-videos-title"
    >
      <div className="dashboard-row">
        <h2 className="dashboard-label" id="dashboard-videos-title">
          VIDEO LIBRARY
        </h2>
        <Link className="dashboard-link" to="/">
          View video collections
        </Link>
      </div>
      <div className="dashboard-stats">
        <Stat label="VIDEOS" value={stats.videos.toLocaleString()} />
        <Stat
          label="TOTAL RUNTIME"
          value={formatRuntime(stats.totalRuntimeSeconds)}
        />
        <Stat label="ON DISK" value={formatSize(stats.totalSizeBytes)} />
        <Stat label="WATCHED" value={`${watched}%`} percent={watched} />
      </div>
    </section>
  );
}

function ContinueHero({ video, state }) {
  if (state === "loading") {
    return <div className="dashboard-card dashboard-hero is-loading" />;
  }

  if (!video) {
    return (
      <div className="dashboard-card dashboard-hero dashboard-hero-empty">
        <Clapperboard size={34} strokeWidth={1.3} aria-hidden="true" />
        <h3>
          {state === "error"
            ? "Couldn't load your last movie"
            : "Nothing in progress"}
        </h3>
        <p>
          {state === "error"
            ? "It will appear here once CineBox responds."
            : "Start a movie and you can pick it up from here."}
        </p>
        <Link className="dashboard-button" to="/">
          Browse collections
        </Link>
      </div>
    );
  }

  const percent = Math.round(
    Math.min(100, Math.max(0, video.progressPercent || 0)),
  );
  const remaining = formatRemaining(video.remainingSeconds);

  return (
    <Link className="dashboard-card dashboard-hero" to={moviePath(video)}>
      <Artwork
        key={video.mediaItemId}
        mediaItemId={video.mediaItemId}
        kinds={["backdrop", "thumbnail", "poster"]}
      />
      <span className="dashboard-hero-play" aria-hidden="true">
        <Play size={22} strokeWidth={1.6} />
      </span>
      <span className="dashboard-hero-caption">
        <span className="dashboard-label">CONTINUE WATCHING</span>
        <span className="dashboard-hero-line">
          <span className="dashboard-hero-title">{video.title}</span>
          {remaining && (
            <span className="dashboard-hero-meta">{remaining}</span>
          )}
        </span>
        <Bar percent={percent} label="Watched so far" />
      </span>
    </Link>
  );
}

function useAssistantSetup() {
  const [setup, setSetup] = useState({ knox: null, provider: null });

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      const [knox, providers] = await Promise.allSettled([
        getAssistantStatus(),
        getProviders(),
      ]);

      if (cancelled) return;

      setSetup({
        knox: knox.status === "fulfilled" ? knox.value : null,
        // Any working provider will do; TMDB is only one of them.
        provider:
          providers.status === "fulfilled"
            ? providers.value.providers.some((item) => item.status === "READY")
            : null,
      });
    };

    load();
    window.addEventListener(ASSISTANT_CONFIG_CHANGED_EVENT, load);

    return () => {
      cancelled = true;
      window.removeEventListener(ASSISTANT_CONFIG_CHANGED_EVENT, load);
    };
  }, []);

  return setup;
}

function RunningNow({ collections, job, tasks, onCancel }) {
  const syncing = collections.filter((item) =>
    ACTIVE.includes(item.syncStatus),
  );
  const previews = tasks.filter((task) => task.active);
  const idle = !job && syncing.length === 0 && previews.length === 0;

  return (
    <section
      className="dashboard-card dashboard-panel"
      aria-labelledby="dashboard-running"
    >
      <h2 className="dashboard-label" id="dashboard-running">
        RUNNING NOW
      </h2>

      {idle && (
        <p className="dashboard-quiet">
          <CheckCircle2 size={17} strokeWidth={1.6} aria-hidden="true" />
          Nothing is running.
        </p>
      )}

      <ul className="dashboard-rows" role="status">
        {job && (
          <li className="dashboard-job">
            <span className="dashboard-row">
              <span>{job.title ? `Syncing ${job.title}` : "Syncing"}</span>
              <span className="dashboard-gold">{job.percent}%</span>
            </span>
            <span className="dashboard-job-detail">{job.label}</span>
            <Bar percent={job.percent} label="Sync progress" />
          </li>
        )}

        {!job &&
          syncing.map((item) => (
            <li className="dashboard-job" key={item.id}>
              <span className="dashboard-row">
                <span>Syncing {item.title}</span>
                <span className="dashboard-gold">{item.syncPercent}%</span>
              </span>
              <Bar
                percent={item.syncPercent}
                label={`Sync progress for ${item.title}`}
              />
            </li>
          ))}

        {previews.map((task) => (
          <li className="dashboard-job" key={`preview-${task.collectionId}`}>
            <span className="dashboard-row">
              <span>Creating previews for {task.title}</span>
              <span className="dashboard-gold">
                {task.created + task.failed} / {task.toCreate}
              </span>
            </span>
            <Bar
              percent={task.percent}
              label={`Preview progress for ${task.title}`}
            />
            <button
              type="button"
              className="dashboard-link"
              onClick={() => onCancel(task.collectionId)}
            >
              Stop
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function NeedsAttention({ data, previews, setup, backupDue }) {
  const [showMovies, setShowMovies] = useState(false);

  const missingPreviews = previews.tasks
    .filter((task) => !task.active)
    .reduce((sum, task) => sum + task.missing, 0);

  const movies = (count) => `${count} ${count === 1 ? "movie" : "movies"}`;
  const rows = [];

  if (backupDue) {
    rows.push(
      <li className="dashboard-row" key="backup">
        <span>{backupDue}</span>
      </li>,
    );
  }

  if (missingPreviews > 0) {
    rows.push(
      <li className="dashboard-row" key="previews">
        <span>{movies(missingPreviews)} without a preview</span>
        <button
          type="button"
          className="dashboard-link"
          onClick={previews.startAll}
        >
          Create
        </button>
      </li>,
    );
  }

  if (data.missingMetadata > 0) {
    rows.push(
      <li key="metadata">
        <span className="dashboard-row">
          <span>{movies(data.missingMetadata)} without metadata</span>
          <button
            type="button"
            className="dashboard-link"
            aria-expanded={showMovies}
            onClick={() => setShowMovies((value) => !value)}
          >
            {showMovies ? "Hide" : "Review"}
            <ChevronDown
              size={15}
              aria-hidden="true"
              className={showMovies ? "is-open" : ""}
            />
          </button>
        </span>
        {showMovies && (
          <ul className="dashboard-movies-list">
            {data.missingMetadataMovies.map((movie) => (
              <li key={movie.mediaItemId}>
                <Link to={moviePath(movie)}>{movie.title}</Link>
              </li>
            ))}
            {data.missingMetadata > data.missingMetadataMovies.length && (
              <li className="dashboard-movies-more">
                and {data.missingMetadata - data.missingMetadataMovies.length}{" "}
                more
              </li>
            )}
          </ul>
        )}
      </li>,
    );
  }

  if (setup.knox === false) {
    rows.push(
      <li className="dashboard-row" key="knox">
        <span>Knox is not switched on</span>
        <Link className="dashboard-link" to="/settings/knox">
          Set up
        </Link>
      </li>,
    );
  }

  if (setup.provider === false) {
    rows.push(
      <li className="dashboard-row" key="provider">
        <span>No metadata provider set up for adding films</span>
        <Link className="dashboard-link" to="/settings/metadata">
          Set up
        </Link>
      </li>,
    );
  }

  return (
    <section
      className="dashboard-card dashboard-panel dashboard-attention"
      aria-labelledby="dashboard-attention"
    >
      <h2 className="dashboard-label" id="dashboard-attention">
        NEEDS ATTENTION
      </h2>

      {rows.length > 0 ? (
        <ul className="dashboard-rows">{rows}</ul>
      ) : (
        <p className="dashboard-quiet">
          <CheckCircle2 size={17} strokeWidth={1.6} aria-hidden="true" />
          Everything looks good.
        </p>
      )}
    </section>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [hero, setHero] = useState({ video: null, state: "loading" });
  const [modalOpen, setModalOpen] = useState(false);
  const [addingFilm, setAddingFilm] = useState(false);
  // Backup is offered only on CineBox's own computer.
  const [backup, setBackup] = useState({ status: null, unavailable: false });
  const loadBackup = useCallback(() => {
    getBackupStatus().then(
      (status) => setBackup({ status, unavailable: false }),
      (failure) =>
        setBackup({ status: null, unavailable: failure.status === 403 }),
    );
  }, []);
  useEffect(() => {
    loadBackup();
  }, [loadBackup]);
  const [photoStats, setPhotoStats] = useState(null);
  usePhotoCounting(photoStats, setPhotoStats);

  const { job, syncAll } = useSyncAll();
  const previews = usePreviewTasks();
  const setup = useAssistantSetup();

  const requestRef = useRef(0);

  const load = useCallback(async () => {
    const request = ++requestRef.current;

    // Photo numbers are optional: if they fail the movie dashboard still shows.
    getPhotoStatistics()
      .then((stats) => {
        if (request === requestRef.current) setPhotoStats(stats);
      })
      .catch(() => {});

    try {
      const result = await getDashboard();
      if (request !== requestRef.current) return;
      setData(result);
      setError(false);
    } catch {
      if (request === requestRef.current) setError(true);
    }
  }, []);

  const busy =
    Boolean(job) ||
    Boolean(data?.collections.some((item) => ACTIVE.includes(item.syncStatus)));

  useEffect(() => {
    const first = window.setTimeout(load, 0);
    const interval = window.setInterval(
      () => {
        if (document.visibilityState === "visible") load();
      },
      busy ? BUSY_REFRESH_MS : IDLE_REFRESH_MS,
    );

    return () => {
      window.clearTimeout(first);
      window.clearInterval(interval);
    };
  }, [busy, load]);

  useEffect(() => {
    let cancelled = false;

    getContinueWatching({ page: 0, size: 1 })
      .then((page) => {
        if (!cancelled) {
          setHero({ video: page?.content?.[0] ?? null, state: "ready" });
        }
      })
      .catch(() => {
        if (!cancelled) setHero({ video: null, state: "error" });
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleCreate = async (request) => {
    await createCollection(request);
    load();
    previews.loadTitles();
  };

  const hasPhotos = (photoStats?.collections ?? 0) > 0;
  const hasMovieCollections = Boolean(data?.collections.length);
  const synced = formatAgo(data?.lastScannedAt);
  const watchedPercent =
    data?.movies > 0 ? Math.round((data.watched / data.movies) * 100) : 0;

  return (
    <main className="dashboard-page">
      <CreateCollectionModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreate={handleCreate}
        onPhotoCreated={load}
      />

      {addingFilm && (
        <AddFilmDialog
          onClose={() => setAddingFilm(false)}
          onAdded={() => {
            setAddingFilm(false);
            load();
          }}
        />
      )}

      <DashboardTabs />

      <header className="dashboard-header">
        <div>
          <h1>{greeting()}</h1>
          {data && (
            <p>
              {synced
                ? `Your library was last synced ${synced}.`
                : hasPhotos && !hasMovieCollections
                  ? "Your photo collections are ready. Add a movie collection and sync it to fill your movie library."
                  : "Add a collection and sync it to fill your library."}
            </p>
          )}
        </div>

        <div className="dashboard-actions">
          <button
            type="button"
            className="dashboard-button"
            onClick={syncAll}
            disabled={Boolean(job) || !data?.collections.length}
            title="Syncs your movie and video collections. Photo collections update on their own."
          >
            <RefreshCw
              size={17}
              strokeWidth={1.7}
              aria-hidden="true"
              className={job ? "dashboard-spin" : ""}
            />
            {job ? "Syncing…" : "Sync all"}
          </button>
          <button
            type="button"
            className="dashboard-button"
            onClick={() => setAddingFilm(true)}
            disabled={!data?.collections.length}
          >
            <FilePlus2 size={17} strokeWidth={1.7} aria-hidden="true" />
            Add film
          </button>
          <button
            type="button"
            className="app-level-button"
            onClick={() => setModalOpen(true)}
          >
            <Plus size={17} aria-hidden="true" />
            Add collection
          </button>
        </div>
      </header>

      {error && (
        <div className="dashboard-error" role="alert">
          <AlertCircle size={18} strokeWidth={1.6} aria-hidden="true" />
          <span>
            {data
              ? "Couldn't refresh the dashboard. These numbers may be out of date."
              : "Couldn't load the dashboard. Check that CineBox is running."}
          </span>
          <button type="button" className="dashboard-link" onClick={load}>
            Try again
          </button>
        </div>
      )}

      {!data && !error && (
        <div
          className="dashboard-skeleton"
          role="status"
          aria-label="Loading dashboard"
        >
          <span />
          <span />
          <span />
          <span />
        </div>
      )}

      {data && (
        <>
          <div className="dashboard-stats">
            <Stat label="MOVIES" value={data.movies.toLocaleString()} />
            <Stat
              label="TOTAL RUNTIME"
              value={formatRuntime(data.totalRuntimeSeconds)}
            />
            <Stat label="ON DISK" value={formatSize(data.totalSizeBytes)} />
            <Stat
              label="WATCHED"
              value={`${watchedPercent}%`}
              percent={watchedPercent}
            />
          </div>

          {data.videos?.collections > 0 && <VideoStats stats={data.videos} />}

          {hasPhotos && <PhotoStats stats={photoStats} />}

          <div className="dashboard-main">
            <ContinueHero video={hero.video} state={hero.state} />

            <div className="dashboard-side">
              <RunningNow
                collections={data.collections}
                job={job}
                tasks={previews.tasks}
                onCancel={previews.cancel}
              />
              <NeedsAttention
                data={data}
                previews={previews}
                setup={setup}
                backupDue={backupDue(backup.status)}
              />
              <BackupCard
                status={backup.status}
                unavailable={backup.unavailable}
                onChange={loadBackup}
              />
            </div>
          </div>

          {data.recentlyAdded.length > 0 && (
            <section
              className="dashboard-recent"
              aria-labelledby="dashboard-recent"
            >
              <div className="dashboard-row">
                <h2 className="dashboard-label" id="dashboard-recent">
                  RECENTLY ADDED
                </h2>
                <Link className="dashboard-link" to="/">
                  View collections
                </Link>
              </div>

              <ul className="dashboard-posters">
                {data.recentlyAdded.map((movie) => (
                  <li key={movie.mediaItemId}>
                    <Link className="dashboard-poster" to={moviePath(movie)}>
                      <span className="dashboard-poster-frame">
                        <Artwork
                          mediaItemId={movie.mediaItemId}
                          kinds={["poster", "thumbnail"]}
                        />
                      </span>
                      <span className="dashboard-poster-title">
                        {movie.title}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </main>
  );
}
