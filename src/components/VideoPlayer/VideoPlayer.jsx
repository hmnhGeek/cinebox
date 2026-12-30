import { useCallback, useEffect, useRef, useState } from "react";
import "./VideoPlayer.css";
import { BookmarkPlus, Captions, ListVideo, Settings } from "lucide-react";
import { chapterAt, formatTime } from "../Scenes/sceneTime";
import SubtitleMenu from "./SubtitleMenu";
import useSubtitles, { DELAY_STEP, describeDelay } from "./useSubtitles";

const PROGRESS_SAVE_INTERVAL = 10000;

const Icon = ({ name, size = 22 }) => {
  const paths = {
    play: <path d="m8 5 12 7-12 7z" fill="currentColor" stroke="none" />,
    pause: (
      <>
        <path d="M8 5h3v14H8z" fill="currentColor" stroke="none" />
        <path d="M15 5h3v14h-3z" fill="currentColor" stroke="none" />
      </>
    ),
    volume: (
      <>
        <path d="M11 5 6 9H3v6h3l5 4z" />
        <path d="M15 9a5 5 0 0 1 0 6" />
        <path d="M18 6a9 9 0 0 1 0 12" />
      </>
    ),
    mute: (
      <>
        <path d="M11 5 6 9H3v6h3l5 4z" />
        <path d="m16 9 5 6m0-6-5 6" />
      </>
    ),
    fullscreen: (
      <path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3" />
    ),
    back: <path d="m15 18-6-6 6-6" />,
    forward: <path d="m9 18 6-6-6-6" />,
  };

  if (name === "settings") {
    return (
      <Settings
        size={size}
        strokeWidth={1.8}
        aria-hidden="true"
        className="cine-player__settings-icon"
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="cine-player__icon"
    >
      {paths[name]}
    </svg>
  );
};

export default function VideoPlayer({
  src,
  poster,
  title = "Now playing",
  autoPlay = false,
  initialMuted = false,
  initialPlaybackTime = 0,
  onError,
  onProgress,
  onPause,
  onEnded,
  lastPlaybackTimeRef,
  playbackDurationRef,
  chapters = [],
  bookmarks = [],
  onAddBookmark,
  mediaItemId,
}) {
  const wrapperRef = useRef(null);
  const videoRef = useRef(null);
  const hideTimerRef = useRef(null);

  const initialSeekAppliedRef = useRef(false);
  // A ref, so a changed resume position does not set the video up again.
  const initialPlaybackTimeRef = useRef(initialPlaybackTime);
  const lastProgressSaveAtRef = useRef(0);

  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(initialMuted);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [playbackError, setPlaybackError] = useState("");
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [scenesOpen, setScenesOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const noticeTimerRef = useRef(null);
  // Read by the hide timer: the controls stay while the list is being read.
  const scenesOpenRef = useRef(false);
  const [subtitlesOpen, setSubtitlesOpen] = useState(false);
  const subtitlesOpenRef = useRef(false);
  const subtitles = useSubtitles(mediaItemId, videoRef);
  const { toggle: toggleSubtitles, shift: shiftSubtitles } = subtitles;

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;
  const bufferedProgress = duration > 0 ? (buffered / duration) * 100 : 0;

  useEffect(() => {
    scenesOpenRef.current = scenesOpen;
  }, [scenesOpen]);

  useEffect(() => {
    subtitlesOpenRef.current = subtitlesOpen;
  }, [subtitlesOpen]);

  const showControls = useCallback(() => {
    setControlsVisible(true);
    clearTimeout(hideTimerRef.current);

    if (videoRef.current && !videoRef.current.paused) {
      hideTimerRef.current = setTimeout(() => {
        if (scenesOpenRef.current || subtitlesOpenRef.current) return;
        setControlsVisible(false);
        setSettingsOpen(false);
      }, 3000);
    }
  }, []);

  const togglePlayback = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;

    setPlaybackError("");

    if (video.paused) {
      try {
        await video.play();
      } catch (error) {
        console.error("Video playback failed:", error);
        setPlaybackError(
          "Playback couldn't start. Check the video file and try again.",
        );
        setControlsVisible(true);
      }
    } else {
      video.pause();
    }

    showControls();
  }, [showControls]);

  const seekBy = useCallback(
    (amount) => {
      const video = videoRef.current;
      if (!video || !Number.isFinite(video.duration)) return;

      video.currentTime = Math.max(
        0,
        Math.min(video.duration, video.currentTime + amount),
      );

      if (lastPlaybackTimeRef) {
        lastPlaybackTimeRef.current = video.currentTime;
      }

      setCurrentTime(video.currentTime);
    },
    [lastPlaybackTimeRef],
  );

  const seekTo = useCallback(
    (seconds) => {
      const video = videoRef.current;
      if (video) seekBy(seconds - video.currentTime);
    },
    [seekBy],
  );

  const showNotice = useCallback((message) => {
    setNotice(message);
    clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setNotice(""), 2500);
  }, []);

  const shiftBy = useCallback(
    (amount) => {
      const delay = shiftSubtitles(amount);
      if (delay !== null) showNotice(`Subtitle timing ${describeDelay(delay)}`);
    },
    [shiftSubtitles, showNotice],
  );

  const bookmarkNow = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !onAddBookmark) return;

    const seconds = Math.floor(video.currentTime);
    let message = `Bookmarked ${formatTime(seconds)}`;
    try {
      await onAddBookmark(seconds);
    } catch (failure) {
      message = failure.message;
    }
    showNotice(message);
  }, [onAddBookmark, showNotice]);

  const lockLandscape = useCallback(async () => {
    try {
      if (screen.orientation && typeof screen.orientation.lock === "function") {
        await screen.orientation.lock("landscape");
      }
    } catch {
      // Fullscreen remains available if orientation locking is unsupported.
    }
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const player = wrapperRef.current;
    if (!player) return;

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return;
      }

      if (player.requestFullscreen) {
        await player.requestFullscreen();
        await lockLandscape();
      } else if (player.webkitRequestFullscreen) {
        player.webkitRequestFullscreen();
        await lockLandscape();
      }
    } catch (error) {
      console.error("Fullscreen failed:", error);
    }
  }, [lockLandscape]);

  const handleVolumeChange = useCallback((value) => {
    const nextVolume = Number(value);
    setVolume(nextVolume);

    if (videoRef.current) {
      videoRef.current.volume = nextVolume;
      videoRef.current.muted = nextVolume === 0;
      setMuted(nextVolume === 0);
    }
  }, []);

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    video.muted = !video.muted;
    setMuted(video.muted);

    if (!video.muted && video.volume === 0) {
      video.volume = 0.5;
      setVolume(0.5);
    }
  }, []);

  const handleKeyDown = useCallback(
    (event) => {
      const target = event.target;
      // Leave Ctrl+C and the like to the browser.
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLButtonElement ||
        target instanceof HTMLSelectElement
      ) {
        // The subtitle keys still work after a button in the menu was clicked.
        if (!["escape", "c", "g", "h"].includes(event.key.toLowerCase())) return;
      }

      switch (event.key.toLowerCase()) {
        case " ":
        case "k":
          event.preventDefault();
          togglePlayback();
          break;

        case "arrowleft":
          event.preventDefault();
          seekBy(-10);
          showControls();
          break;

        case "arrowright":
          event.preventDefault();
          seekBy(10);
          showControls();
          break;

        case "arrowup":
          event.preventDefault();
          handleVolumeChange(Math.min(1, volume + 0.05));
          showControls();
          break;

        case "arrowdown":
          event.preventDefault();
          handleVolumeChange(Math.max(0, volume - 0.05));
          showControls();
          break;

        case "m":
          toggleMute();
          showControls();
          break;

        case "f":
          toggleFullscreen();
          break;

        case "b":
          if (!event.repeat) bookmarkNow();
          showControls();
          break;

        case "c": {
          const message = toggleSubtitles();
          if (message) showNotice(message);
          showControls();
          break;
        }

        case "g":
          shiftBy(-DELAY_STEP);
          break;

        case "h":
          shiftBy(DELAY_STEP);
          break;

        case "escape":
          setSettingsOpen(false);
          setScenesOpen(false);
          setSubtitlesOpen(false);
          break;

        default:
          break;
      }
    },
    [
      togglePlayback,
      seekBy,
      showControls,
      volume,
      handleVolumeChange,
      toggleMute,
      toggleFullscreen,
      bookmarkNow,
      toggleSubtitles,
      shiftBy,
      showNotice,
    ],
  );

  useEffect(() => {
    initialPlaybackTimeRef.current = initialPlaybackTime;
  }, [initialPlaybackTime]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    initialSeekAppliedRef.current = false;
    lastProgressSaveAtRef.current = Date.now();

    video.muted = initialMuted;
    video.volume = 1;

    setMuted(initialMuted);
    setVolume(1);
    setCurrentTime(0);
    setDuration(0);
    setBuffered(0);
    setPlaying(false);
    setPlaybackError("");
    setControlsVisible(true);
    setSettingsOpen(false);
    setScenesOpen(false);
    setSubtitlesOpen(false);
    setNotice("");
    setSpeed(1);

    const publishProgress = (position = video.currentTime) => {
      if (!Number.isFinite(position) || position < 0) return;

      if (lastPlaybackTimeRef) {
        lastPlaybackTimeRef.current = position;
      }

      if (
        playbackDurationRef &&
        Number.isFinite(video.duration) &&
        video.duration > 0
      ) {
        playbackDurationRef.current = video.duration;
      }

      onProgress?.({
        positionSeconds: position,
        durationSeconds: Number.isFinite(video.duration)
          ? video.duration
          : null,
      });
    };

    const onTimeUpdate = () => {
      const time = video.currentTime;
      setCurrentTime(time);

      if (lastPlaybackTimeRef) {
        lastPlaybackTimeRef.current = time;
      }

      if (
        playbackDurationRef &&
        Number.isFinite(video.duration) &&
        video.duration > 0
      ) {
        playbackDurationRef.current = video.duration;
      }

      const now = Date.now();

      if (now - lastProgressSaveAtRef.current >= PROGRESS_SAVE_INTERVAL) {
        lastProgressSaveAtRef.current = now;
        publishProgress(time);
      }
    };

    const onLoadedMetadata = () => {
      const videoDuration = Number.isFinite(video.duration)
        ? video.duration
        : 0;

      setDuration(videoDuration);

      if (playbackDurationRef) {
        playbackDurationRef.current = videoDuration;
      }

      /*
       * Apply the saved position only once, after the browser knows the
       * video's duration. Avoid seeking to the very end of a video.
       */
      if (!initialSeekAppliedRef.current) {
        initialSeekAppliedRef.current = true;

        const requestedPosition = Math.max(
          0,
          Number(initialPlaybackTimeRef.current) || 0,
        );

        if (
          requestedPosition > 0 &&
          videoDuration > 0 &&
          requestedPosition < videoDuration - 1
        ) {
          video.currentTime = requestedPosition;
          setCurrentTime(requestedPosition);

          if (lastPlaybackTimeRef) {
            lastPlaybackTimeRef.current = requestedPosition;
          }
        } else {
          video.currentTime = 0;
          setCurrentTime(0);

          if (lastPlaybackTimeRef) {
            lastPlaybackTimeRef.current = 0;
          }
        }
      }
    };

    const onProgressEvent = () => {
      if (!video.duration || !video.buffered.length) return;

      for (let i = 0; i < video.buffered.length; i++) {
        const start = video.buffered.start(i);
        const end = video.buffered.end(i);

        if (video.currentTime >= start && video.currentTime <= end) {
          setBuffered(end);
          return;
        }
      }

      setBuffered(video.buffered.end(video.buffered.length - 1));
    };

    const onPlay = () => {
      setPlaying(true);
      setPlaybackError("");
    };

    const onPauseEvent = () => {
      setPlaying(false);
      setControlsVisible(true);
      clearTimeout(hideTimerRef.current);

      if (!video.ended) {
        const progressPayload = {
          positionSeconds: video.currentTime,
          durationSeconds: Number.isFinite(video.duration)
            ? video.duration
            : null,
        };

        if (onPause) {
          onPause(progressPayload);
        } else {
          publishProgress();
        }
      }
    };

    const onEndedEvent = () => {
      setPlaying(false);
      setControlsVisible(true);
      setSettingsOpen(false);

      onEnded?.({
        positionSeconds: video.currentTime,
        durationSeconds: Number.isFinite(video.duration)
          ? video.duration
          : null,
      });
    };

    const onFullscreenChange = () => {
      const isFullscreen = document.fullscreenElement === wrapperRef.current;

      setFullscreen(isFullscreen);
      setControlsVisible(true);

      if (isFullscreen) {
        lockLandscape();
      } else {
        try {
          screen.orientation?.unlock?.();
        } catch {
          // Orientation unlocking may be unsupported.
        }
      }

      if (lastPlaybackTimeRef && lastPlaybackTimeRef.current > 0) {
        const savedTime = lastPlaybackTimeRef.current;

        video.currentTime = Math.min(
          savedTime,
          Number.isFinite(video.duration)
            ? Math.max(0, video.duration - 0.1)
            : savedTime,
        );
      }
    };

    video.addEventListener("timeupdate", onTimeUpdate);
    video.addEventListener("loadedmetadata", onLoadedMetadata);
    video.addEventListener("durationchange", onLoadedMetadata);
    video.addEventListener("progress", onProgressEvent);
    video.addEventListener("play", onPlay);
    video.addEventListener("pause", onPauseEvent);
    video.addEventListener("ended", onEndedEvent);

    document.addEventListener("fullscreenchange", onFullscreenChange);

    return () => {
      /*
       * Persist the last position if the player is closed or unmounted.
       * Do not overwrite a completed playback record with a final position.
       */
      if (!video.ended && Number.isFinite(video.currentTime)) {
        publishProgress();
      }

      clearTimeout(hideTimerRef.current);

      video.removeEventListener("timeupdate", onTimeUpdate);
      video.removeEventListener("loadedmetadata", onLoadedMetadata);
      video.removeEventListener("durationchange", onLoadedMetadata);
      video.removeEventListener("progress", onProgressEvent);
      video.removeEventListener("play", onPlay);
      video.removeEventListener("pause", onPauseEvent);
      video.removeEventListener("ended", onEndedEvent);

      document.removeEventListener("fullscreenchange", onFullscreenChange);
    };
  }, [
    src,
    initialMuted,
    lastPlaybackTimeRef,
    playbackDurationRef,
    onProgress,
    onPause,
    onEnded,
    lockLandscape,
  ]);

  // Kept apart from the listeners above: play() restarts an ended video, so it
  // must only run for a new video. Declared after them so they see "play".
  useEffect(() => {
    if (!autoPlay) return;

    videoRef.current?.play().catch((error) => {
      console.warn("Autoplay was blocked:", error);
    });
  }, [src, autoPlay]);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    wrapper.addEventListener("keydown", handleKeyDown);

    return () => {
      wrapper.removeEventListener("keydown", handleKeyDown);
    };
  }, [handleKeyDown]);

  useEffect(() => {
    return () => {
      clearTimeout(hideTimerRef.current);
      clearTimeout(noticeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setIsTouchDevice(window.matchMedia("(pointer: coarse)").matches);
  }, []);

  const currentChapter = chapterAt(chapters, currentTime);
  const hasScenes = chapters.length > 0 || bookmarks.length > 0;
  const positionOf = (seconds) => `${Math.min(100, (seconds / duration) * 100)}%`;

  const sceneButton = (key, seconds, name, current) => (
    <button
      type="button"
      key={key}
      className={current ? "is-current" : ""}
      aria-current={current ? "true" : undefined}
      onClick={() => {
        seekTo(seconds);
        setScenesOpen(false);
        showControls();
      }}
    >
      <span className="cine-player__scenes-time">{formatTime(seconds)}</span>
      <span className="cine-player__scenes-name">{name}</span>
    </button>
  );

  return (
    <div
      ref={wrapperRef}
      className={`cine-player ${
        controlsVisible
          ? "cine-player--controls-visible"
          : "cine-player--controls-hidden"
      } ${fullscreen ? "cine-player--fullscreen" : ""} cine-player--subtitles-${
        subtitles.preferences.size
      }`}
      tabIndex={0}
      aria-label={`Video player: ${title}`}
      onMouseMove={showControls}
      onMouseLeave={() => {
        if (playing && !settingsOpen && !scenesOpen && !subtitlesOpen) {
          clearTimeout(hideTimerRef.current);

          hideTimerRef.current = setTimeout(() => {
            setControlsVisible(false);
          }, 800);
        }
      }}
      onClick={(event) => {
        if (scenesOpen || subtitlesOpen) {
          setScenesOpen(false);
          setSubtitlesOpen(false);
          showControls();
          return;
        }
        if (isTouchDevice) return;
        if (
          event.target === wrapperRef.current ||
          event.target === videoRef.current
        ) {
          togglePlayback();
        }
      }}
    >
      <video
        ref={videoRef}
        className="cine-player__video"
        src={src}
        poster={poster}
        preload="metadata"
        playsInline
        controls={false}
        onError={() => {
          setPlaybackError(
            "The video couldn't be loaded. Check the file and try again.",
          );
          onError?.();
        }}
      />

      {subtitles.text && (
        <div
          className={`cine-player__captions ${
            subtitles.preferences.background ? "has-background" : ""
          }`}
        >
          <span>{subtitles.text}</span>
        </div>
      )}

      <div className="cine-player__top-gradient" />

      <div className="cine-player__top">
        <div className="cine-player__movie">
          <span className="cine-player__brand">CINEBOX</span>
          <span className="cine-player__movie-title">{title}</span>
        </div>
      </div>

      {!playing && (
        <button
          type="button"
          className="cine-player__center-play"
          onClick={togglePlayback}
          aria-label="Play video"
        >
          <Icon name="play" size={34} />
        </button>
      )}

      {playbackError && (
        <div className="cine-player__error" role="alert">
          <strong>Unable to play video</strong>
          <span>{playbackError}</span>
        </div>
      )}

      {notice && (
        <div className="cine-player__notice" role="status">
          {notice}
        </div>
      )}

      {scenesOpen && (
        <div
          className="cine-player__scenes"
          role="group"
          aria-label="Chapters and bookmarks"
          onClick={(event) => event.stopPropagation()}
        >
          {onAddBookmark && (
            <button
              type="button"
              className="cine-player__bookmark-add"
              onClick={() => {
                bookmarkNow();
                showControls();
              }}
            >
              <BookmarkPlus size={16} aria-hidden="true" />
              Bookmark {formatTime(currentTime)}
            </button>
          )}
          {bookmarks.length > 0 && (
            <span className="cine-player__scenes-heading">Bookmarks</span>
          )}
          {bookmarks.map((item) =>
            sceneButton(item.id, item.positionSeconds, item.note || "Bookmarked scene"),
          )}
          {chapters.length > 0 && (
            <span className="cine-player__scenes-heading">Chapters</span>
          )}
          {chapters.map((chapter, index) =>
            sceneButton(
              chapter.startSeconds,
              chapter.startSeconds,
              chapter.title,
              index === currentChapter,
            ),
          )}
        </div>
      )}

      {subtitlesOpen && <SubtitleMenu subtitles={subtitles} onShift={shiftBy} />}

      <div className="cine-player__bottom">
        <div className="cine-player__timeline">
          <span className="cine-player__time">{formatTime(currentTime)}</span>

          <div className="cine-player__seek-wrap">
            <div className="cine-player__seek-track">
              <div
                className="cine-player__buffered"
                style={{ width: `${bufferedProgress}%` }}
              />
              <div
                className="cine-player__played"
                style={{ width: `${progress}%` }}
              />
              {duration > 0 &&
                chapters.map(
                  (chapter) =>
                    chapter.startSeconds > 0 &&
                    chapter.startSeconds < duration && (
                      <span
                        key={chapter.startSeconds}
                        className="cine-player__chapter-tick"
                        style={{ left: positionOf(chapter.startSeconds) }}
                      />
                    ),
                )}
            </div>

            {duration > 0 &&
              bookmarks.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  className="cine-player__marker"
                  style={{ left: positionOf(item.positionSeconds) }}
                  onClick={() => seekTo(item.positionSeconds)}
                  aria-label={`Go to bookmark at ${formatTime(item.positionSeconds)}`}
                  title={`${formatTime(item.positionSeconds)} ${item.note || "Bookmarked scene"}`}
                />
              ))}

            <input
              className="cine-player__seek"
              type="range"
              min={0}
              max={duration || 0}
              step={0.1}
              value={duration ? Math.min(currentTime, duration) : 0}
              onChange={(event) => {
                const nextTime = Number(event.target.value);
                const video = videoRef.current;

                if (video && Number.isFinite(nextTime)) {
                  video.currentTime = nextTime;
                  setCurrentTime(nextTime);

                  if (lastPlaybackTimeRef) {
                    lastPlaybackTimeRef.current = nextTime;
                  }
                }
              }}
              aria-label="Seek"
            />
          </div>

          <span className="cine-player__time">{formatTime(duration)}</span>
        </div>

        <div className="cine-player__toolbar">
          <div className="cine-player__toolbar-left">
            <button
              type="button"
              className="cine-player__icon-button cine-player__main-play"
              onClick={togglePlayback}
              aria-label={playing ? "Pause" : "Play"}
              title={playing ? "Pause (Space)" : "Play (Space)"}
            >
              <Icon name={playing ? "pause" : "play"} />
            </button>

            <button
              type="button"
              className="cine-player__icon-button cine-player__skip-button"
              onClick={() => seekBy(-10)}
              aria-label="Back 10 seconds"
              title="Back 10 seconds (←)"
            >
              <Icon name="back" />
            </button>

            <button
              type="button"
              className="cine-player__icon-button cine-player__skip-button"
              onClick={() => seekBy(10)}
              aria-label="Forward 10 seconds"
              title="Forward 10 seconds (→)"
            >
              <Icon name="forward" />
            </button>

            <button
              type="button"
              className="cine-player__icon-button"
              onClick={toggleMute}
              aria-label={muted ? "Unmute" : "Mute"}
              title="Mute (M)"
            >
              <Icon name={muted ? "mute" : "volume"} />
            </button>

            <input
              className="cine-player__volume"
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={muted ? 0 : volume}
              onChange={(event) => handleVolumeChange(event.target.value)}
              style={{
                "--volume-progress": `${(muted ? 0 : volume) * 100}%`,
              }}
              aria-label="Volume"
            />

            {currentChapter >= 0 && (
              <span className="cine-player__chapter-name">
                {chapters[currentChapter].title}
              </span>
            )}
          </div>

          <div className="cine-player__toolbar-right">
            {(hasScenes || onAddBookmark) && (
              <button
                type="button"
                className={`cine-player__icon-button ${scenesOpen ? "is-active" : ""}`}
                onClick={() => {
                  setScenesOpen((value) => !value);
                  setSettingsOpen(false);
                  setSubtitlesOpen(false);
                  showControls();
                }}
                aria-label="Chapters and bookmarks"
                aria-expanded={scenesOpen}
                title="Chapters and bookmarks (B to bookmark)"
              >
                <ListVideo size={22} strokeWidth={1.8} aria-hidden="true" />
              </button>
            )}

            {subtitles.tracks.length > 0 && (
              <button
                type="button"
                className={`cine-player__icon-button ${
                  subtitlesOpen || subtitles.selected ? "is-active" : ""
                }`}
                onClick={() => {
                  setSubtitlesOpen((value) => !value);
                  setScenesOpen(false);
                  setSettingsOpen(false);
                  showControls();
                }}
                aria-label="Subtitles"
                aria-expanded={subtitlesOpen}
                title="Subtitles (C)"
              >
                <Captions size={22} strokeWidth={1.8} aria-hidden="true" />
              </button>
            )}

            <div className="cine-player__settings-wrap">
              <button
                type="button"
                className={`cine-player__icon-button ${
                  settingsOpen ? "is-active" : ""
                }`}
                onClick={() => {
                  setSettingsOpen((value) => !value);
                  setScenesOpen(false);
                  setSubtitlesOpen(false);
                  showControls();
                }}
                aria-label="Playback settings"
                aria-expanded={settingsOpen}
                title="Playback settings"
              >
                <Icon name="settings" />
              </button>

              {settingsOpen && (
                <div
                  className="cine-player__settings"
                  onClick={(event) => event.stopPropagation()}
                >
                  <span className="cine-player__settings-heading">
                    Playback speed
                  </span>

                  {[0.5, 0.75, 1, 1.25, 1.5, 2].map((value) => (
                    <button
                      type="button"
                      key={value}
                      className={speed === value ? "is-selected" : ""}
                      onClick={() => {
                        setSpeed(value);

                        if (videoRef.current) {
                          videoRef.current.playbackRate = value;
                        }

                        setSettingsOpen(false);
                        showControls();
                      }}
                    >
                      {value === 1 ? "Normal" : `${value}×`}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              className="cine-player__icon-button"
              onClick={toggleFullscreen}
              aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
              title={fullscreen ? "Exit fullscreen (F)" : "Fullscreen (F)"}
            >
              <Icon name="fullscreen" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
