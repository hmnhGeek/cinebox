import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  CheckCircle2,
  Clapperboard,
  Images,
  ListChecks,
  LoaderCircle,
  Square,
  TriangleAlert,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { usePreviewTasks } from "../../context/PreviewContext";
import usePhotoThumbnails, {
  describeJob,
} from "../PhotoTasks/usePhotoThumbnails";
import useStudioImports, {
  describeImport,
  isImporting,
} from "../StudioBannerEditor/useStudioImports";
import cineToast from "../CineToast/CineToast";
import "./TasksMenu.css";

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

function TaskRow({ task, onStart, onCancel }) {
  const [busy, setBusy] = useState(false);
  const [showFailures, setShowFailures] = useState(false);

  const unavailable = task.state === "UNAVAILABLE";
  const stopping = task.state === "CANCELLING";
  const failedRun = !task.active && task.failed > 0;

  const run = async (action) => {
    setBusy(true);
    await action(task.collectionId);
    setBusy(false);
  };

  let summary;

  if (unavailable) {
    summary =
      task.message || "Folder unavailable. Connect the drive and retry.";
  } else if (stopping) {
    summary = "Stopping after the current one…";
  } else if (task.active) {
    const names = task.running.map((item) => item.title);
    summary = names.length ? `Now: ${names.join(", ")}` : "Getting ready…";
  } else if (failedRun) {
    summary = `${plural(task.failed, "title")} could not be processed.`;
  } else {
    summary = `${task.missing} of ${task.totalMovies} titles need a preview.`;
  }

  return (
    <li className={`tasksmenu-row ${task.active ? "is-active" : ""}`}>
      <div className="tasksmenu-row-top">
        <span className="tasksmenu-row-icon" aria-hidden="true">
          {task.active ? (
            <LoaderCircle size={16} strokeWidth={1.7} className="is-spinning" />
          ) : failedRun || unavailable ? (
            <TriangleAlert size={16} strokeWidth={1.7} />
          ) : (
            <Clapperboard size={16} strokeWidth={1.6} />
          )}
        </span>

        <div className="tasksmenu-row-text">
          <p className="tasksmenu-row-title">{task.title}</p>
          <p className="tasksmenu-row-summary">{summary}</p>
        </div>

        {task.active ? (
          <button
            type="button"
            className="tasksmenu-button"
            onClick={() => run(onCancel)}
            disabled={busy || stopping}
            aria-label={`Stop creating previews for ${task.title}`}
          >
            <Square size={13} strokeWidth={1.8} aria-hidden="true" />
            {stopping ? "Stopping" : "Stop"}
          </button>
        ) : unavailable ? (
          <button
            type="button"
            className="tasksmenu-button"
            onClick={() => run(onStart)}
            disabled={busy}
          >
            Retry
          </button>
        ) : (
          <button
            type="button"
            className="tasksmenu-button tasksmenu-button--primary"
            onClick={() => run(onStart)}
            disabled={busy}
            aria-label={`${failedRun ? "Try again" : "Create previews"} for ${task.title}`}
          >
            {failedRun ? "Try again" : `Create ${task.missing}`}
          </button>
        )}
      </div>

      {task.active && (
        <div className="tasksmenu-progress">
          <div
            className="tasksmenu-progress-track"
            role="progressbar"
            aria-label={`Preview progress for ${task.title}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={task.percent}
          >
            <div
              className="tasksmenu-progress-fill"
              style={{ width: `${task.percent}%` }}
            />
          </div>
          <span className="tasksmenu-progress-count">
            {task.created + task.failed} of {task.toCreate}
          </span>
        </div>
      )}

      {failedRun && task.failures.length > 0 && (
        <div className="tasksmenu-failures">
          <button
            type="button"
            className="tasksmenu-link"
            aria-expanded={showFailures}
            onClick={() => setShowFailures((open) => !open)}
          >
            {showFailures ? "Hide details" : "Show details"}
          </button>

          {showFailures && (
            <ul className="tasksmenu-failure-list">
              {task.failures.map((failure) => (
                <li key={failure.mediaItemId}>
                  <strong>{failure.title}</strong>
                  <span>{failure.reason}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}

function PhotoJobRow({ job, onStart, onStop }) {
  const [busy, setBusy] = useState(false);
  const running = job.state === "QUEUED" || job.state === "RUNNING";
  const percent = job.total > 0 ? Math.round((job.done / job.total) * 100) : 0;
  const problem = job.state === "FAILED";

  const run = async (action) => {
    setBusy(true);
    try {
      await action(job.collectionId);
    } catch {
      // The next refresh shows the real state.
    }
    setBusy(false);
  };

  return (
    <li className={`tasksmenu-row ${running ? "is-active" : ""}`}>
      <div className="tasksmenu-row-top">
        <span className="tasksmenu-row-icon" aria-hidden="true">
          {running ? (
            <LoaderCircle size={16} strokeWidth={1.7} className="is-spinning" />
          ) : problem ? (
            <TriangleAlert size={16} strokeWidth={1.7} />
          ) : (
            <Images size={16} strokeWidth={1.6} />
          )}
        </span>

        <div className="tasksmenu-row-text">
          <p className="tasksmenu-row-title">{job.collectionName}</p>
          <p className="tasksmenu-row-summary">{describeJob(job)}</p>
        </div>

        {running ? (
          <button
            type="button"
            className="tasksmenu-button"
            onClick={() => run(onStop)}
            disabled={busy}
            aria-label={`Stop preparing thumbnails for ${job.collectionName}`}
          >
            <Square size={13} strokeWidth={1.8} aria-hidden="true" />
            Stop
          </button>
        ) : (
          <button
            type="button"
            className={`tasksmenu-button${job.state === "IDLE" || job.state === "CANCELLED" || problem ? " tasksmenu-button--primary" : ""}`}
            onClick={() => run(onStart)}
            disabled={busy}
            aria-label={`Prepare thumbnails for ${job.collectionName}`}
          >
            {problem
              ? "Try again"
              : job.state === "CANCELLED"
                ? "Resume"
                : job.state === "DONE"
                  ? "Check again"
                  : "Prepare"}
          </button>
        )}
      </div>

      {running && job.total > 0 && (
        <div className="tasksmenu-progress">
          <div
            className="tasksmenu-progress-track"
            role="progressbar"
            aria-label={`Thumbnail progress for ${job.collectionName}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
          >
            <div
              className="tasksmenu-progress-fill"
              style={{ width: `${percent}%` }}
            />
          </div>
          <span className="tasksmenu-progress-count">{percent}%</span>
        </div>
      )}
    </li>
  );
}

function ImportRow({ job, onDismiss }) {
  const running = isImporting(job);
  const percent = job.total > 0 ? Math.round((job.done / job.total) * 100) : 0;

  return (
    <li className={`tasksmenu-row ${running ? "is-active" : ""}`}>
      <div className="tasksmenu-row-top">
        <span className="tasksmenu-row-icon" aria-hidden="true">
          {running ? (
            <LoaderCircle size={16} strokeWidth={1.7} className="is-spinning" />
          ) : job.state === "FAILED" ? (
            <TriangleAlert size={16} strokeWidth={1.7} />
          ) : (
            <Images size={16} strokeWidth={1.6} />
          )}
        </span>

        <div className="tasksmenu-row-text">
          <p className="tasksmenu-row-title">{job.studioName}</p>
          <p className="tasksmenu-row-summary">{describeImport(job)}</p>
        </div>

        <button
          type="button"
          className="tasksmenu-button"
          onClick={() => onDismiss(job.studioId)}
          aria-label={`${running ? "Stop" : "Clear"} the banner import for ${job.studioName}`}
        >
          {running && (
            <Square size={13} strokeWidth={1.8} aria-hidden="true" />
          )}
          {running ? "Stop" : "Clear"}
        </button>
      </div>

      {running && (
        <div className="tasksmenu-progress">
          <div
            className="tasksmenu-progress-track"
            role="progressbar"
            aria-label={`Import progress for ${job.studioName}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
          >
            <div
              className="tasksmenu-progress-fill"
              style={{ width: `${percent}%` }}
            />
          </div>
          <span className="tasksmenu-progress-count">{percent}%</span>
        </div>
      )}
    </li>
  );
}

/** Told once when an import ends, wherever the user is by then. */
function announceFinished(job) {
  const show = job.state === "FAILED" ? cineToast.error : cineToast.success;
  show(describeImport(job), { title: job.studioName });
  window.dispatchEvent(
    new CustomEvent("cinebox:studio-imported", { detail: job }),
  );
}

function TasksMenu() {
  const {
    tasks,
    activeCount,
    needsAttention,
    unreachable,
    start,
    cancel,
    loadTitles,
  } = usePreviewTasks();

  const photoTasks = usePhotoThumbnails();
  const imports = useStudioImports(announceFinished);
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const panelId = useId();

  const close = useCallback((returnFocus = false) => {
    setOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return undefined;

    const onPointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        close();
      }
    };

    const onKeyDown = (event) => {
      if (event.key === "Escape") close(true);
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, close]);

  const toggle = () => {
    if (!open) loadTitles();
    setOpen((value) => !value);
  };

  const running = activeCount + photoTasks.activeCount + imports.activeCount;

  const label = running
    ? `Tasks, ${plural(running, "job")} running`
    : needsAttention
      ? `Tasks, ${needsAttention} ${needsAttention === 1 ? "collection needs" : "collections need"} previews`
      : "Tasks";

  return (
    <div className="tasksmenu" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className={`header-navigation-link tasksmenu-trigger ${open ? "is-active" : ""}`}
        aria-label={label}
        title="Tasks"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={toggle}
      >
        {running > 0 ? (
          <LoaderCircle
            size={17}
            strokeWidth={1.7}
            className="is-spinning"
            aria-hidden="true"
          />
        ) : (
          <ListChecks size={17} strokeWidth={1.6} aria-hidden="true" />
        )}

        {running === 0 && needsAttention > 0 && (
          <span className="tasksmenu-dot" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div
          id={panelId}
          className="tasksmenu-panel"
          role="dialog"
          aria-label="Tasks"
        >
          <div className="tasksmenu-head">
            <span className="tasksmenu-eyebrow">Tasks</span>
            <h2 className="tasksmenu-title">Hover previews</h2>
          </div>

          {unreachable && (
            <p className="tasksmenu-note" role="alert">
              CineBox could not be reached. Retrying…
            </p>
          )}

          {tasks.length === 0 ? (
            <div className="tasksmenu-empty" role="status">
              <CheckCircle2 size={22} strokeWidth={1.5} aria-hidden="true" />
              <p>All previews are ready</p>
              <span>Nothing needs your attention.</span>
            </div>
          ) : (
            <ul className="tasksmenu-list">
              {tasks.map((task) => (
                <TaskRow
                  key={task.collectionId}
                  task={task}
                  onStart={start}
                  onCancel={cancel}
                />
              ))}
            </ul>
          )}

          {photoTasks.jobs.length > 0 && (
            <>
              <div className="tasksmenu-head tasksmenu-head--second">
                <h2 className="tasksmenu-title">Photo thumbnails</h2>
              </div>
              <ul className="tasksmenu-list">
                {photoTasks.jobs.map((job) => (
                  <PhotoJobRow
                    key={job.collectionId}
                    job={job}
                    onStart={photoTasks.start}
                    onStop={photoTasks.stop}
                  />
                ))}
              </ul>
            </>
          )}

          {imports.jobs.length > 0 && (
            <>
              <div className="tasksmenu-head tasksmenu-head--second">
                <h2 className="tasksmenu-title">Banner imports</h2>
              </div>
              <ul className="tasksmenu-list">
                {imports.jobs.map((job) => (
                  <ImportRow
                    key={job.studioId}
                    job={job}
                    onDismiss={imports.dismiss}
                  />
                ))}
              </ul>
            </>
          )}

          <div className="tasksmenu-foot">
            <p>You can keep watching while these run.</p>
            <button
              type="button"
              className="tasksmenu-link"
              onClick={() => {
                close();
                navigate("/settings/library");
              }}
            >
              Manage in Settings
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default TasksMenu;
