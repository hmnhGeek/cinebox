import ActionMenu from "../../components/ActionMenu/ActionMenu";
import { isPlainVideo } from "../../service/collectionTypes";
import VideoDetailsDialog from "../../components/VideoDetailsDialog/VideoDetailsDialog";
import ThumbnailDialog from "../../components/ThumbnailDialog/ThumbnailDialog";
import MoreVideos from "./MoreVideos";
import SimilarFilms from "./SimilarFilms";
import StudioTile from "./StudioTile";
import TechnicalInfoDialog from "./TechnicalInfoDialog";
import AddToPlaylistDialog from "../../components/PlaylistDialogs/AddToPlaylistDialog";
import ScrollRail from "../../components/ScrollRail/ScrollRail";
import { useAuth } from "../../context/AuthContext";
import { Check, Gem, Image, Info, ListVideo, NotebookPen, Pencil, Play, EyeOff, Images,
  ScanSearch,
  Captions,
} from "lucide-react";
import {
  ensureFavoriteIds,
  toggleFavorite,
  useFavoriteIds,
} from "../../service/favoritesStore";
import { noteWatched, setWatched } from "../../service/watchedStore";
import WatchedBadge from "../../components/WatchedBadge/WatchedBadge";
import FilmMoments from "../../components/Scenes/FilmMoments";
import FilmScenes from "../../components/Scenes/FilmScenes";
import useScenes from "../../components/Scenes/useScenes";
import FilmDiary from "../../components/FilmDiary/FilmDiary";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { getVideoMetadata } from "../../service/collectionApi";
import MetadataManagementModal from "../../components/MetadataManagementModal/MetadataManagementModal";
import FindDetailsDialog from "../../components/FindDetailsDialog/FindDetailsDialog";
import {
  getMediaTechnicalInfo,
  requestMediaTechnicalInfo,
} from "../../service/mediaTechnicalInfoApi";
import {
  getPlaybackProgress,
  updatePlaybackProgress,
  markPlaybackCompleted,
} from "../../service/playbackApi";
import VideoPlayer from "../../components/VideoPlayer/VideoPlayer";
import PreviewBadge from "../../components/PreviewBadge/PreviewBadge";
import MovieGallery from "../../components/MovieGallery/MovieGallery";
import LinkAlbumsDialog from "../../components/LinkAlbumsDialog/LinkAlbumsDialog";
import AddSubtitlesDialog from "../../components/AddSubtitlesDialog/AddSubtitlesDialog";
import { useSettings } from "../../context/SettingsContext";
import "./VideoPage.css";

const API_BASE = `${(import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "")}/api/v1/collections`;

const TECHNICAL_INFO_POLL_INTERVAL = 2000;

const ACTIVE_TECHNICAL_STATUSES = new Set([
  "PENDING",
  "PROCESSING",
  "QUEUED",
  "IN_PROGRESS",
]);

function getActorProfileImageUrl(actor) {
  const imageUrl =
    actor?.profileImageUrl ||
    actor?.profilePictureUrl ||
    actor?.imageUrl ||
    (actor?.id
      ? `/api/v1/people/${encodeURIComponent(actor.id)}/profile/image`
      : "");

  if (!imageUrl) return "";

  if (/^https?:\/\//i.test(imageUrl)) {
    return imageUrl;
  }

  const baseUrl = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

  return `${baseUrl}${imageUrl.startsWith("/") ? "" : "/"}${imageUrl}`;
}

function formatTechnicalDuration(seconds) {
  if (seconds == null || !Number.isFinite(Number(seconds))) return null;

  const totalSeconds = Math.round(Number(seconds));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const remainingSeconds = totalSeconds % 60;

  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${remainingSeconds}s`;

  return `${remainingSeconds}s`;
}

function getResolutionHeight(resolution, width, height) {
  const numericHeight = Number(height);

  if (height != null && Number.isFinite(numericHeight) && numericHeight > 0) {
    return numericHeight;
  }

  const value = String(resolution || "")
    .trim()
    .toLowerCase();

  if (!value) return null;
  if (/\b8k\b/.test(value)) return 4320;
  if (/\b4k\b|\buhd\b/.test(value)) return 2160;

  const dimensionsMatch = value.match(/(\d{3,4})\s*[x×]\s*(\d{3,4})/);

  if (dimensionsMatch) return Number(dimensionsMatch[2]);

  const pixelMatch = value.match(/\b(\d{3,4})\s*[pi]\b/);

  if (pixelMatch) return Number(pixelMatch[1]);

  const standaloneMatch = value.match(/\b(4320|2160|1440|1080|720|480)\b/);

  if (standaloneMatch) return Number(standaloneMatch[1]);

  const numericWidth = Number(width);

  if (
    width != null &&
    Number.isFinite(numericWidth) &&
    numericWidth > 0 &&
    numericWidth <= 4320
  ) {
    return numericWidth;
  }

  return null;
}

function getResolutionBadgeClass(resolution, width, height) {
  const resolutionHeight = getResolutionHeight(resolution, width, height);

  if (resolutionHeight == null) return "resolution-unknown";
  if (resolutionHeight >= 4320) return "resolution-4320";
  if (resolutionHeight >= 2160) return "resolution-2160";
  if (resolutionHeight >= 1440) return "resolution-1440";
  if (resolutionHeight >= 1080) return "resolution-1080";
  if (resolutionHeight >= 720) return "resolution-720";
  if (resolutionHeight >= 480) return "resolution-480";

  return "resolution-sd";
}

function formatFileSize(bytes) {
  if (bytes == null || !Number.isFinite(Number(bytes))) return null;

  const size = Number(bytes);

  if (size < 1024 ** 2) {
    return `${(size / 1024).toFixed(1)} KB`;
  }

  if (size < 1024 ** 3) {
    return `${(size / 1024 ** 2).toFixed(2)} MB`.replace(
      /(\.\d*?)0+ MB$/,
      "$1 MB",
    );
  }

  return `${(size / 1024 ** 3).toFixed(2)} GB`.replace(
    /(\.\d*?)0+ GB$/,
    "$1 GB",
  );
}

function formatFrameRate(frameRate) {
  if (frameRate == null || !Number.isFinite(Number(frameRate))) return null;

  return `${Number(frameRate)
    .toFixed(3)
    .replace(/\.?0+$/, "")} FPS`;
}

function formatCodec(codec) {
  if (!codec) return null;

  return String(codec).replace(/[_-]/g, " ").toUpperCase();
}

function VideoPage() {
  const { isAdmin } = useAuth();
  // "details" or "thumbnail" while editing a plain video.
  const [videoDialog, setVideoDialog] = useState(null);
  // Changes when a new thumbnail is picked, so the old one is not shown again.
  const [thumbnailVersion, setThumbnailVersion] = useState(0);
  const [findingDetails, setFindingDetails] = useState(false);
  const { collectionId, mediaItemId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const { settings } = useSettings();

  const pageRef = useRef(null);
  const lastPlaybackTimeRef = useRef(0);
  const playbackDurationRef = useRef(0);
  const autoPlayHandledRef = useRef(null);

  const [videoMetadata, setVideoMetadata] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [playError, setPlayError] = useState("");
  const [isPlayerOpen, setIsPlayerOpen] = useState(false);
  const [linkingAlbums, setLinkingAlbums] = useState(false);
  // Bumped when the linked albums change, so the gallery loads afresh.
  const [galleryVersion, setGalleryVersion] = useState(0);
  const [isMetadataManagerOpen, setIsMetadataManagerOpen] = useState(false);

  const [playbackProgressLoading, setPlaybackProgressLoading] = useState(true);
  const [initialPlaybackTime, setInitialPlaybackTime] = useState(0);
  const [playbackCompleted, setPlaybackCompleted] = useState(false);
  const [markingCompleted, setMarkingCompleted] = useState(false);
  const favoriteIds = useFavoriteIds();

  useEffect(() => {
    ensureFavoriteIds();
  }, []);

  const navigationTechnicalInfo = location.state?.videoTechnicalInfo || null;

  const [technicalInfo, setTechnicalInfo] = useState(null);
  const [technicalInfoLoading, setTechnicalInfoLoading] = useState(false);
  const [technicalInfoError, setTechnicalInfoError] = useState("");
  const [technicalInfoOpen, setTechnicalInfoOpen] = useState(false);
  const [addingSubtitles, setAddingSubtitles] = useState(false);
  const [playlistOpen, setPlaylistOpen] = useState(false);
  const [diaryOpen, setDiaryOpen] = useState(false);
  const [technicalInfoRequesting, setTechnicalInfoRequesting] = useState(false);

  const defaultMuted = settings?.playback?.defaultMuted ?? true;


  const discoveryReturnPath =
    location.state?.from?.type === "discovery" &&
    typeof location.state.from.pathname === "string" &&
    location.state.from.pathname.startsWith("/") &&
    !location.state.from.pathname.startsWith("//")
      ? `${location.state.from.pathname}${
          typeof location.state.from.search === "string"
            ? location.state.from.search
            : ""
        }`
      : null;

  const searchReturnPath =
    location.state?.fromSearch === true &&
    typeof location.state.returnTo === "string" &&
    location.state.returnTo.startsWith("/") &&
    !location.state.returnTo.startsWith("//") &&
    location.state.returnTo.split(/[?#]/)[0] === "/search"
      ? location.state.returnTo
      : null;

  const playlistFrom =
    location.state?.from?.type === "playlist" &&
    typeof location.state.from.playlistId === "string"
      ? location.state.from
      : null;
  const playlistReturnPath = playlistFrom
    ? `/playlists/${encodeURIComponent(playlistFrom.playlistId)}`
    : null;
  const playlistReturnTab = playlistFrom?.tab;

  // Favourites remembers its own tab and collection filter.
  const fromFavorites = location.state?.from?.type === "favorites";
  const fromDiary = location.state?.from?.type === "diary";

  const backLabel = searchReturnPath
    ? "Back to Search Results"
    : discoveryReturnPath
      ? "Back to Discovery"
      : playlistReturnPath
        ? "Back to Playlist"
        : fromDiary
          ? "Back to Diary"
          : fromFavorites
          ? "Back to Favourites"
          : "Back to Collection";

  const thumbnailUrl = videoMetadata?.thumbnailUrl
    ? `${(import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "")}${videoMetadata.thumbnailUrl}${thumbnailVersion ? `${videoMetadata.thumbnailUrl.includes("?") ? "&" : "?"}v=${thumbnailVersion}` : ""}`
    : "";

  const posterUrl = mediaItemId
    ? `${API_BASE}/poster?mediaItemId=${encodeURIComponent(mediaItemId)}`
    : null;

  const videoUrl = mediaItemId
    ? `${API_BASE}/video?mediaItemId=${encodeURIComponent(mediaItemId)}`
    : null;

  const handleBackToCollection = useCallback(() => {
    if (searchReturnPath) {
      navigate(searchReturnPath);
      return;
    }

    if (discoveryReturnPath) {
      navigate(-1);
      return;
    }

    if (playlistReturnPath) {
      navigate(playlistReturnPath, { state: { tab: playlistReturnTab } });
      return;
    }

    if (fromDiary) {
      navigate("/diary");
      return;
    }

    if (fromFavorites) {
      navigate("/favorites");
      return;
    }

    navigate(`/collections/${encodeURIComponent(collectionId)}`);
  }, [
    navigate,
    collectionId,
    searchReturnPath,
    discoveryReturnPath,
    playlistReturnPath,
    playlistReturnTab,
    fromFavorites,
    fromDiary,
  ]);

  const savePlaybackProgress = useCallback(
    async (progress = null) => {
      if (!mediaItemId) return;

      const positionSeconds = Number(
        progress?.positionSeconds ?? lastPlaybackTimeRef.current,
      );

      const durationSeconds = Number(
        progress?.durationSeconds ?? playbackDurationRef.current,
      );

      if (!Number.isFinite(positionSeconds) || positionSeconds < 1) {
        return;
      }

      try {
        await updatePlaybackProgress(mediaItemId, {
          positionSeconds,
          durationSeconds:
            Number.isFinite(durationSeconds) && durationSeconds > 0
              ? durationSeconds
              : null,
        });
      } catch (err) {
        console.error("Failed to save playback progress:", err);
      }
    },
    [mediaItemId],
  );

  const handlePlaybackEnded = useCallback(async (ended) => {
    if (!mediaItemId) return;

    try {
      // Saved as reaching the end, which is what puts a film in the diary.
      const length = Math.floor(ended?.durationSeconds ?? 0);
      if (length > 0) {
        await updatePlaybackProgress(mediaItemId, {
          positionSeconds: length,
          durationSeconds: length,
        });
      }
      await markPlaybackCompleted(mediaItemId);

      noteWatched(mediaItemId, true);
      setPlaybackCompleted(true);
      setInitialPlaybackTime(0);
      lastPlaybackTimeRef.current = 0;
      playbackDurationRef.current = 0;
    } catch (err) {
      console.error("Failed to mark video as completed:", err);
    }
  }, [mediaItemId]);

  // Marks the current title watched, or unwatched again.
  const handleToggleWatched = useCallback(async () => {
    if (!mediaItemId || markingCompleted) return;

    const watched = !playbackCompleted;
    setMarkingCompleted(true);
    setPlayError("");

    if (await setWatched(mediaItemId, watched, videoMetadata?.title)) {
      setPlaybackCompleted(watched);
      setInitialPlaybackTime(0);
      lastPlaybackTimeRef.current = 0;
      playbackDurationRef.current = 0;
    }

    setMarkingCompleted(false);
  }, [mediaItemId, markingCompleted, playbackCompleted, videoMetadata?.title]);

  const scenes = useScenes(mediaItemId);
  // Set when a chapter or bookmark was chosen, in place of the resume position.
  const [sceneStart, setSceneStart] = useState(null);
  const startAtScene =
    sceneStart?.id === mediaItemId ? sceneStart.seconds : null;

  const playFrom = useCallback(
    (seconds) => {
      if (playbackProgressLoading) return;

      setPlayError("");
      lastPlaybackTimeRef.current = seconds;
      setSceneStart({ id: mediaItemId, seconds });
      setIsPlayerOpen(true);
    },
    [mediaItemId, playbackProgressLoading],
  );

  const handlePlay = useCallback(() => {
    if (playbackProgressLoading) return;

    setSceneStart(null);

    setPlayError("");
    setIsPlayerOpen(true);
  }, [playbackProgressLoading]);

  // Starts playback automatically when another part of the app (such as
  // the assistant) opens this page with `state: { autoPlay: true }`.
  // It waits for the saved position, so playback resumes where it left off.
  useEffect(() => {
    if (location.state?.autoPlay !== true) return undefined;
    if (!mediaItemId || loading || !videoMetadata) return undefined;
    if (playbackProgressLoading) return undefined;
    if (autoPlayHandledRef.current === mediaItemId) return undefined;

    autoPlayHandledRef.current = mediaItemId;

    const timer = setTimeout(() => {
      setPlayError("");
      setSceneStart(null);
      setIsPlayerOpen(true);

      // Clear the flag so a refresh or Back does not restart playback.
      navigate(`${location.pathname}${location.search}`, {
        replace: true,
        state: { ...location.state, autoPlay: false },
      });
    }, 0);

    return () => clearTimeout(timer);
  }, [
    location.state,
    location.pathname,
    location.search,
    mediaItemId,
    loading,
    videoMetadata,
    playbackProgressLoading,
    navigate,
  ]);

  const handleClosePlayer = useCallback(async () => {
    await savePlaybackProgress({
      positionSeconds: lastPlaybackTimeRef.current,
      durationSeconds: playbackDurationRef.current,
    });

    setIsPlayerOpen(false);

    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch (err) {
        console.warn("Could not exit fullscreen:", err);
      }
    }
  }, [savePlaybackProgress]);

  const handleDiscover = useCallback(
    (type, item) => {
      if (!item || typeof item !== "object" || !item.id) return;

      navigate(`/discover/${type}/${encodeURIComponent(item.id)}`);
    },
    [navigate],
  );

  // Load movie metadata.
  useEffect(() => {
    let cancelled = false;

    async function loadMetadata() {
      setLoading(true);
      setError("");
      setVideoMetadata(null);

      if (!mediaItemId) {
        setError("The movie ID is missing from the page URL.");
        setLoading(false);
        return;
      }

      try {
        const data = await getVideoMetadata(mediaItemId);

        if (!cancelled) {
          setVideoMetadata(data);
        }
      } catch (err) {
        console.error("Failed to load video metadata:", err);

        if (!cancelled) {
          setError("Couldn't load the movie details. Please try again.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadMetadata();

    return () => {
      cancelled = true;
    };
  }, [mediaItemId]);

  // Load saved playback progress for the current media item.
  useEffect(() => {
    let cancelled = false;

    async function loadPlaybackProgress() {
      setPlaybackProgressLoading(true);
      setInitialPlaybackTime(0);
      setPlaybackCompleted(false);
      setMarkingCompleted(false);
      lastPlaybackTimeRef.current = 0;
      playbackDurationRef.current = 0;

      if (!mediaItemId) {
        setPlaybackProgressLoading(false);
        return;
      }

      try {
        const progress = await getPlaybackProgress(mediaItemId);

        if (cancelled) return;

        if (progress?.completed) {
          setPlaybackCompleted(true);
          setInitialPlaybackTime(0);
          lastPlaybackTimeRef.current = 0;
        } else {
          const position = Math.max(0, Number(progress?.positionSeconds) || 0);

          const duration = Math.max(0, Number(progress?.durationSeconds) || 0);

          setInitialPlaybackTime(position);
          lastPlaybackTimeRef.current = position;
          playbackDurationRef.current = duration;
        }
      } catch (err) {
        console.error("Failed to load playback progress:", err);

        if (!cancelled) {
          setInitialPlaybackTime(0);
          lastPlaybackTimeRef.current = 0;
        }
      } finally {
        if (!cancelled) setPlaybackProgressLoading(false);
      }
    }

    loadPlaybackProgress();

    return () => {
      cancelled = true;
    };
  }, [mediaItemId]);

  // Load technical information for the current media item.
  useEffect(() => {
    let cancelled = false;

    async function loadTechnicalInfo() {
      setTechnicalInfo(null);
      setTechnicalInfoError("");
      setTechnicalInfoLoading(true);

      if (!mediaItemId) {
        setTechnicalInfoLoading(false);
        return;
      }

      try {
        const data = await getMediaTechnicalInfo(mediaItemId);

        if (!cancelled) setTechnicalInfo(data);
      } catch (err) {
        console.error("Failed to load technical information:", err);

        if (!cancelled) {
          setTechnicalInfoError("Technical information couldn't be loaded.");
        }
      } finally {
        if (!cancelled) setTechnicalInfoLoading(false);
      }
    }

    loadTechnicalInfo();

    return () => {
      cancelled = true;
    };
  }, [mediaItemId]);


  // Poll while the backend is extracting technical information.
  useEffect(() => {
    const status = String(technicalInfo?.status || "").toUpperCase();

    if (!mediaItemId || !ACTIVE_TECHNICAL_STATUSES.has(status)) {
      return undefined;
    }

    let cancelled = false;

    const timer = window.setTimeout(async () => {
      try {
        const data = await getMediaTechnicalInfo(mediaItemId);

        if (!cancelled) {
          setTechnicalInfo(data);
          setTechnicalInfoError("");
        }
      } catch (err) {
        console.error("Failed to refresh technical information:", err);

        if (!cancelled) {
          setTechnicalInfoError(
            "Couldn't refresh the extraction status. Please try again.",
          );
        }
      }
    }, TECHNICAL_INFO_POLL_INTERVAL);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [mediaItemId, technicalInfo]);

  const handleAnalyzeTechnicalInfo = useCallback(async () => {
    if (!mediaItemId || technicalInfoRequesting) return;

    const currentStatus = String(technicalInfo?.status || "").toUpperCase();
    const force = currentStatus === "FAILED";

    setTechnicalInfoRequesting(true);
    setTechnicalInfoError("");

    try {
      const data = await requestMediaTechnicalInfo(mediaItemId, force);
      setTechnicalInfo(data);
    } catch (err) {
      console.error("Failed to request technical information:", err);
      setTechnicalInfoError(
        err.message || "Couldn't start technical analysis.",
      );
    } finally {
      setTechnicalInfoRequesting(false);
    }
  }, [mediaItemId, technicalInfo, technicalInfoRequesting]);

  // Save the exact playback position before closing the player on fullscreen exit.
  useEffect(() => {
    if (!isPlayerOpen) return;

    function handleFullscreenChange() {
      // Ignore fullscreen changes that are not exits.
      if (document.fullscreenElement) return;

      const video = pageRef.current?.querySelector(".cine-player video");

      if (video && !video.ended) {
        const positionSeconds = Number(video.currentTime);
        const durationSeconds = Number(video.duration);

        if (Number.isFinite(positionSeconds) && positionSeconds >= 1) {
          lastPlaybackTimeRef.current = positionSeconds;

          if (Number.isFinite(durationSeconds) && durationSeconds > 0) {
            playbackDurationRef.current = durationSeconds;
          }

          // Update the details-page button immediately to "Resume".
          setInitialPlaybackTime(positionSeconds);
          setPlaybackCompleted(false);

          void savePlaybackProgress({
            positionSeconds,
            durationSeconds:
              Number.isFinite(durationSeconds) && durationSeconds > 0
                ? durationSeconds
                : null,
          });
        }
      }

      setIsPlayerOpen(false);
    }

    document.addEventListener("fullscreenchange", handleFullscreenChange);

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, [isPlayerOpen, savePlaybackProgress]);

  // Prevent the background page from scrolling behind the player.
  useEffect(() => {
    if (!isPlayerOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isPlayerOpen]);

  // Request fullscreen after the player has mounted.
  useEffect(() => {
    if (!isPlayerOpen) return;

    const enterFullscreen = async () => {
      await new Promise((resolve) => requestAnimationFrame(resolve));

      const player = pageRef.current?.querySelector(".cine-player");

      if (!player || document.fullscreenElement) return;

      try {
        await player.requestFullscreen();
      } catch (err) {
        console.warn("Could not enter player fullscreen:", err);
      }
    };

    enterFullscreen();
  }, [isPlayerOpen]);

  const formatDate = (date) => {
    if (!date) return null;

    const parsed = new Date(`${date}T00:00:00`);

    return Number.isNaN(parsed.getTime())
      ? date
      : parsed.toLocaleDateString("en-IN", {
          day: "numeric",
          month: "long",
          year: "numeric",
        });
  };

  const displayList = (items) =>
    Array.isArray(items) ? items.filter(Boolean) : [];

  const getItemName = (item) =>
    typeof item === "string" ? item : item?.name || "";

  const getItemKey = (item, index) =>
    typeof item === "string"
      ? `${item}-${index}`
      : `${item?.id || getItemName(item)}-${index}`;

  const renderDiscoverableList = (items, type) =>
    items.map((item, index) => {
      const name = getItemName(item);
      const hasId = typeof item === "object" && Boolean(item?.id);

      if (!name) return null;

      return (
        <button
          type="button"
          key={getItemKey(item, index)}
          className={`metadata-link${hasId ? "" : " metadata-link-disabled"}`}
          onClick={() => handleDiscover(type, item)}
          disabled={!hasId}
          aria-label={
            hasId
              ? `Explore movies ${type === "actors" ? "featuring" : "associated with"} ${name}`
              : undefined
          }
        >
          {name}
        </button>
      );
    });

  const technicalMetadata = {
    resolution:
      videoMetadata?.resolution ?? navigationTechnicalInfo?.resolution ?? null,
    width: videoMetadata?.width ?? navigationTechnicalInfo?.width ?? null,
    height: videoMetadata?.height ?? navigationTechnicalInfo?.height ?? null,
    durationSeconds:
      videoMetadata?.durationSeconds ??
      navigationTechnicalInfo?.durationSeconds ??
      null,
    fileSizeBytes:
      videoMetadata?.fileSizeBytes ??
      navigationTechnicalInfo?.fileSizeBytes ??
      null,
  };

  const technicalStatus = String(technicalInfo?.status || "").toUpperCase();

  const hasTechnicalInfoSection =
    technicalStatus !== "" && technicalStatus !== "NOT_REQUESTED";

  const isTechnicalInfoActive =
    ACTIVE_TECHNICAL_STATUSES.has(technicalStatus) || technicalInfoRequesting;

  const isTechnicalInfoCompleted = technicalStatus === "COMPLETED";
  const isTechnicalInfoFailed = technicalStatus === "FAILED";

  const technicalDuration = formatTechnicalDuration(
    technicalInfo?.durationSeconds ?? technicalMetadata.durationSeconds,
  );

  const technicalResolution =
    technicalInfo?.resolution ||
    technicalMetadata.resolution ||
    (technicalInfo?.width != null && technicalInfo?.height != null
      ? `${technicalInfo.width} × ${technicalInfo.height}`
      : technicalMetadata.width != null && technicalMetadata.height != null
        ? `${technicalMetadata.width} × ${technicalMetadata.height}`
        : null);

  const resolutionBadgeClass = getResolutionBadgeClass(
    technicalInfo?.resolution ?? technicalMetadata.resolution,
    technicalInfo?.width ?? technicalMetadata.width,
    technicalInfo?.height ?? technicalMetadata.height,
  );

  const technicalVideoItems = [
    ["Resolution", technicalInfo?.resolution ?? technicalMetadata.resolution],
    [
      "Dimensions",
      (technicalInfo?.width ?? technicalMetadata.width) != null &&
      (technicalInfo?.height ?? technicalMetadata.height) != null
        ? `${technicalInfo?.width ?? technicalMetadata.width} × ${
            technicalInfo?.height ?? technicalMetadata.height
          }`
        : null,
    ],
    [
      "Duration",
      formatTechnicalDuration(
        technicalInfo?.durationSeconds ?? technicalMetadata.durationSeconds,
      ),
    ],
    ["Video codec", formatCodec(technicalInfo?.videoCodec)],
    ["Frame rate", formatFrameRate(technicalInfo?.frameRate)],
    [
      "File size",
      formatFileSize(
        technicalInfo?.fileSizeBytes ?? technicalMetadata.fileSizeBytes,
      ),
    ],
  ].filter(([, value]) => value != null && value !== "");

  const technicalAudioItems = [
    ["Audio codec", formatCodec(technicalInfo?.audioCodec)],
    [
      "Channels",
      technicalInfo?.audioChannels != null
        ? `${technicalInfo.audioChannels} channel${technicalInfo.audioChannels === 1 ? "" : "s"}`
        : null,
    ],
    ["Channel layout", technicalInfo?.audioChannelLayout],
  ].filter(([, value]) => value != null && value !== "");

  if (loading) {
    return (
      <main className="video-page page-message">
        <div className="movie-load-state">
          <span className="movie-load-spinner" aria-hidden="true" />
          <span className="movie-load-eyebrow">CINEBOX</span>
          <h1>Preparing your cinema</h1>
          <p>Getting everything ready for you...</p>
        </div>
      </main>
    );
  }

  if (error || !videoMetadata) {
    return (
      <main className="video-page page-message">
        <section className="movie-unavailable">
          <div className="unavailable-icon" aria-hidden="true">
            <svg
              viewBox="0 0 48 48"
              width="42"
              height="42"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="7" y="10" width="34" height="28" rx="4" />
              <path d="m18 10 5 7m8-7 5 7M7 24h34" />
              <path d="M24 28v4m0 3h.01" />
            </svg>
          </div>

          <span className="unavailable-eyebrow">A LITTLE DETOUR</span>
          <h1>We couldn't find this movie</h1>

          <p>
            {error ||
              "This movie's details are unavailable right now. It may have been moved or is temporarily inaccessible."}
          </p>

          <button
            type="button"
            className="unavailable-back-button"
            onClick={handleBackToCollection}
            aria-label={backLabel}
          >
            <svg
              viewBox="0 0 24 24"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M19 12H5" />
              <path d="m12 19-7-7 7-7" />
            </svg>
            <span>{backLabel}</span>
          </button>

          <span className="unavailable-footnote">
            YOUR PERSONAL CINEMA · CINEBOX
          </span>
        </section>
      </main>
    );
  }

  const metadata = videoMetadata;
  // A plain video has no poster, film details or editable metadata.
  const plainVideo = isPlainVideo(metadata);
  const genres = displayList(metadata.genres);
  const tags = displayList(metadata.tags);
  const actors = displayList(metadata.actors);
  const directors = displayList(metadata.directors);
  const writers = displayList(metadata.writers);
  const studios = displayList(metadata.studios);
  const primaryStudio = metadata.studio;

  const allStudios =
    studios.length > 0 ? studios : primaryStudio ? [primaryStudio] : [];

  return (
    <main
      ref={pageRef}
      className="video-page"
      style={{ "--movie-backdrop": `url("${thumbnailUrl}")` }}
    >
      <div className="backdrop-image" aria-hidden="true" />
      <div className="backdrop-shade" />

      {isPlayerOpen && (
        <div
          className="cine-player-overlay"
          role="dialog"
          aria-label={`Playing ${metadata.title || "video"}`}
          aria-modal="true"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              handleClosePlayer();
            }
          }}
        >
          <VideoPlayer
            src={videoUrl}
            poster={thumbnailUrl}
            title={metadata.title || "Untitled video"}
            autoPlay
            initialMuted={defaultMuted}
            initialPlaybackTime={startAtScene ?? initialPlaybackTime}
            chapters={scenes.chapters}
            bookmarks={scenes.bookmarks}
            onAddBookmark={scenes.add}
            mediaItemId={mediaItemId}
            onProgress={savePlaybackProgress}
            onPause={savePlaybackProgress}
            onEnded={handlePlaybackEnded}
            onError={() => {
              setPlayError(
                "The video couldn't be loaded. Please check the file.",
              );
            }}
            lastPlaybackTimeRef={lastPlaybackTimeRef}
            playbackDurationRef={playbackDurationRef}
          />
        </div>
      )}

      <div className="movie-content">
        <button
          type="button"
          className="back-to-collection"
          onClick={handleBackToCollection}
          aria-label={backLabel}
        >
          <svg
            viewBox="0 0 24 24"
            width="19"
            height="19"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M19 12H5" />
            <path d="m12 19-7-7 7-7" />
          </svg>
          <span>{backLabel}</span>
        </button>

        <section
          className={`movie-hero${plainVideo ? " movie-hero-video" : ""}`}
        >
          {plainVideo ? (
            <button
              type="button"
              className="hero-poster hero-poster-video"
              onClick={handlePlay}
              disabled={playbackProgressLoading}
              aria-label={`Play ${metadata.title || "video"}`}
            >
              <img
                src={thumbnailUrl}
                alt=""
                onError={(event) => {
                  event.currentTarget.style.visibility = "hidden";
                }}
              />
              <span className="hero-poster-play" aria-hidden="true">
                <Play size={24} fill="currentColor" strokeWidth={0} />
              </span>
            </button>
          ) : (
            <div className="hero-poster">
              <img
                src={posterUrl}
                alt={`${metadata.title || "Movie"} poster`}
                onError={(event) => {
                  event.currentTarget.style.visibility = "hidden";
                }}
              />
            </div>
          )}

          <div className="hero-copy">

            <h1 className="hero-title" title={metadata.title}>
              {metadata.title || "Untitled video"}
            </h1>

            <div className="hero-badges">
              <WatchedBadge mediaItemId={mediaItemId} onPage />
              {technicalResolution && (
                <span
                  className={`resolution-badge ${resolutionBadgeClass}`}
                  title="Video resolution"
                >
                  {technicalResolution}
                </span>
              )}

              {technicalDuration && (
                <span className="duration-badge" title="Video duration">
                  {technicalDuration}
                </span>
              )}

              {metadata.folder && <span>{metadata.folder}</span>}
              {plainVideo &&
                technicalMetadata.fileSizeBytes != null && (
                  <span>{formatFileSize(technicalMetadata.fileSizeBytes)}</span>
                )}
              {metadata.year != null && <span>{metadata.year}</span>}
              {metadata.mpaa && <span>{metadata.mpaa}</span>}
              {metadata.language && <span>{metadata.language}</span>}
            </div>

            <PreviewBadge
              collectionId={collectionId}
              mediaItemId={mediaItemId}
              variant="page"
            />

            {genres.length > 0 && (
              <div className="hero-genres">
                {renderDiscoverableList(genres, "genres")}
              </div>
            )}

            {metadata.outline && (
              <p className="hero-outline">{metadata.outline}</p>
            )}

            {!plainVideo && (
              <FilmDiary
                mediaItemId={mediaItemId}
                title={metadata.title}
                refresh={playbackCompleted}
                adding={diaryOpen}
                onAddingClose={() => setDiaryOpen(false)}
              />
            )}

            <div className="hero-actions">
              <button
                type="button"
                className="play-button"
                onClick={handlePlay}
                disabled={playbackProgressLoading}
                aria-label={`Play ${metadata.title || "video"}`}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="23"
                  height="23"
                  aria-hidden="true"
                >
                  <path d="M8 5.5v13l10-6.5z" fill="currentColor" />
                </svg>
                <span>
                  {playbackProgressLoading
                    ? "Loading..."
                    : initialPlaybackTime > 0 && !playbackCompleted
                      ? "Resume"
                      : "Play"}
                </span>
              </button>

              <ActionMenu
                label="More actions"
                items={[
                  {
                    key: "watched",
                    label: markingCompleted
                      ? "Saving..."
                      : playbackCompleted
                        ? "Mark as unwatched"
                        : "Mark as watched",
                    icon: playbackCompleted ? EyeOff : Check,
                    onSelect: handleToggleWatched,
                    disabled: playbackProgressLoading || markingCompleted,
                  },
                  {
                    key: "favourite",
                    label: favoriteIds.has(mediaItemId)
                      ? "Remove from Favourites"
                      : "Add to Favourites",
                    icon: Gem,
                    active: favoriteIds.has(mediaItemId),
                    onSelect: () =>
                      toggleFavorite(mediaItemId, metadata.title),
                  },
                  {
                    key: "playlist",
                    label: "Add to playlist",
                    icon: ListVideo,
                    onSelect: () => setPlaylistOpen(true),
                  },
                  ...(plainVideo
                    ? []
                    : [
                        {
                          key: "diary",
                          label: "Add to diary",
                          icon: NotebookPen,
                          onSelect: () => setDiaryOpen(true),
                        },
                      ]),
                  ...(hasTechnicalInfoSection
                    ? [
                        {
                          key: "technical",
                          label: "Technical details",
                          icon: Info,
                          onSelect: () => setTechnicalInfoOpen(true),
                        },
                      ]
                    : []),
                  ...(isAdmin
                    ? [
                        {
                          key: "subtitles",
                          label: "Add subtitles",
                          icon: Captions,
                          onSelect: () => setAddingSubtitles(true),
                        },
                      ]
                    : []),
                  ...(isAdmin && plainVideo
                    ? [
                        {
                          key: "details",
                          label: "Edit details",
                          icon: Pencil,
                          onSelect: () => setVideoDialog("details"),
                        },
                        {
                          key: "thumbnail",
                          label: "Choose thumbnail",
                          icon: Image,
                          onSelect: () => setVideoDialog("thumbnail"),
                        },
                      ]
                    : []),
                  ...(isAdmin && !plainVideo
                    ? [
                        {
                          key: "find",
                          label: "Find details",
                          icon: ScanSearch,
                          onSelect: () => setFindingDetails(true),
                        },
                        {
                          key: "metadata",
                          label: "Edit metadata",
                          icon: Pencil,
                          onSelect: () => setIsMetadataManagerOpen(true),
                        },
                        {
                          key: "albums",
                          label: "Link photo albums",
                          icon: Images,
                          onSelect: () => setLinkingAlbums(true),
                        },
                      ]
                    : []),
                ]}
              />
            </div>

            {playError && (
              <p className="play-error" role="alert">
                {playError}
              </p>
            )}
          </div>

        </section>

        <section className="movie-details">
          <div className="movie-columns">
          <div className="movie-main">
          {metadata.plot && (
            <div className="detail-section synopsis-section">
              <h2>Synopsis</h2>
              <p>{metadata.plot}</p>
            </div>
          )}

          <FilmMoments key={mediaItemId} scenes={scenes} onPlay={playFrom} />

          {actors.length > 0 && (
            <div className="detail-section">
              <h2>{plainVideo ? "People" : "Cast"}</h2>

              <ScrollRail
                label={plainVideo ? "People" : "Cast"}
                className="cast-rail"
              >
                {actors.map((actor, index) => {
                  const actorName = getItemName(actor);
                  const hasId = typeof actor === "object" && Boolean(actor?.id);
                  const actorImageUrl = getActorProfileImageUrl(actor);

                  return (
                    <li key={getItemKey(actor, index)}>
                    <button
                      type="button"
                      className={`cast-card cast-card-discoverable${hasId ? "" : " metadata-link-disabled"}`}
                      onClick={() => handleDiscover("actors", actor)}
                      disabled={!hasId}
                      aria-label={
                        hasId
                          ? `Explore movies featuring ${actorName}`
                          : undefined
                      }
                    >
                      <div className="cast-avatar">
                        <span
                          className="cast-avatar-initial"
                          aria-hidden="true"
                        >
                          {(actorName || "?").charAt(0)}
                        </span>

                        {actorImageUrl && (
                          <img
                            className="cast-avatar-image"
                            src={actorImageUrl}
                            alt=""
                            loading="lazy"
                            onError={(event) => {
                              event.currentTarget.style.display = "none";
                            }}
                          />
                        )}
                      </div>

                      <div className="cast-info">
                        <span className="cast-name">{actorName}</span>
                        {actor.role && (
                          <span className="cast-role">{actor.role}</span>
                        )}
                      </div>
                    </button>
                    </li>
                  );
                })}
              </ScrollRail>
            </div>
          )}

          {allStudios.length > 0 && (
            <div className="detail-section">
              <h2>{allStudios.length > 1 ? "Studios" : "Studio"}</h2>

              <ScrollRail label="Studios" className="studio-rail">
                {allStudios.map((studio, index) => (
                  <li key={getItemKey(studio, index)}>
                    <StudioTile
                      id={studio?.id}
                      name={getItemName(studio)}
                      onOpen={() => handleDiscover("studios", studio)}
                    />
                  </li>
                ))}
              </ScrollRail>
            </div>
          )}
          </div>

          <aside className="movie-aside">
          {(directors.length > 0 || writers.length > 0) && (
            <div className="detail-section">
              <h2>Credits</h2>

              {directors.length > 0 && (
                <div className="detail-row">
                  <span>Director</span>
                  <strong className="metadata-link-list">
                    {renderDiscoverableList(directors, "directors")}
                  </strong>
                </div>
              )}

              {writers.length > 0 && (
                <div className="detail-row">
                  <span>Writer</span>
                  <strong>
                    {writers.map(getItemName).filter(Boolean).join(", ")}
                  </strong>
                </div>
              )}
            </div>
          )}

          {plainVideo &&
            isAdmin &&
            actors.length + tags.length + allStudios.length === 0 && (
              <div className="detail-section">
                <button
                  type="button"
                  className="add-details-button"
                  onClick={() => setVideoDialog("details")}
                >
                  + Add people, tags or a studio
                </button>
              </div>
            )}

          <div
            className="detail-section"
            hidden={
              plainVideo ||
              ![
                metadata.originalTitle,
                metadata.sortTitle,
                metadata.premiered,
                metadata.releaseDate,
                metadata.country,
                metadata.originalCountry,
                metadata.language,
                metadata.mpaa,
              ].some(Boolean)
            }
          >
            <h2>Movie details</h2>

            <div className="details-grid">
              {[
                ["Original title", metadata.originalTitle],
                ["Sort title", metadata.sortTitle],
                ["Premiered", formatDate(metadata.premiered)],
                ["Release date", formatDate(metadata.releaseDate)],
                ["Country", metadata.country],
                ["Original country", metadata.originalCountry?.toUpperCase()],
                ["Language", metadata.language],
                ["Content rating", metadata.mpaa],
              ]
                .filter(([, value]) => value != null && value !== "")
                .map(([label, value]) => (
                  <div className="detail-item" key={label}>
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </div>
                ))}
            </div>
          </div>


          </aside>
          </div>

          {tags.length > 0 && (
            <div className="detail-section">
              <h2>Tags</h2>

              <div className="tag-list">
                {renderDiscoverableList(tags, "tags")}
              </div>
            </div>
          )}

          <FilmScenes key={mediaItemId} scenes={scenes} onPlay={playFrom} />

          {plainVideo ? (
            <MoreVideos
              collectionId={collectionId}
              videoId={mediaItemId}
              folder={metadata.folder}
            />
          ) : (
            <>
              <MovieGallery
                key={`${mediaItemId}-${galleryVersion}`}
                collectionId={collectionId}
                mediaItemId={mediaItemId}
              />
              {linkingAlbums && (
                <LinkAlbumsDialog
                  mediaItemId={mediaItemId}
                  title={metadata.title}
                  onChange={() => setGalleryVersion((version) => version + 1)}
                  onClose={() => setLinkingAlbums(false)}
                />
              )}
            </>
          )}

          {!plainVideo && <SimilarFilms mediaItemId={mediaItemId} />}
        </section>
      </div>

      {playlistOpen && (
        <AddToPlaylistDialog
          mediaItemIds={[mediaItemId]}
          title={metadata.title}
          onClose={() => setPlaylistOpen(false)}
        />
      )}

      {technicalInfoOpen && (
        <TechnicalInfoDialog
          videoItems={technicalVideoItems}
          audioItems={technicalAudioItems}
          active={isTechnicalInfoActive}
          completed={isTechnicalInfoCompleted}
          failure={
            isTechnicalInfoFailed
              ? technicalInfo?.error ||
                "Technical analysis couldn't be completed."
              : null
          }
          error={technicalInfoError}
          onRetry={
            isAdmin && isTechnicalInfoFailed
              ? handleAnalyzeTechnicalInfo
              : undefined
          }
          onClose={() => setTechnicalInfoOpen(false)}
        />
      )}

      {addingSubtitles && (
        <AddSubtitlesDialog
          mediaItemId={mediaItemId}
          title={videoMetadata?.title}
          onClose={() => setAddingSubtitles(false)}
        />
      )}

      {videoDialog === "details" && (
        <VideoDetailsDialog
          video={metadata}
          onClose={() => setVideoDialog(null)}
          // The save answers in another shape, so the video is read again.
          onSaved={() =>
            getVideoMetadata(mediaItemId)
              .then(setVideoMetadata)
              .catch(() =>
                setPlayError("Saved. Refresh the page to see the change."),
              )
          }
        />
      )}

      {videoDialog === "thumbnail" && (
        <ThumbnailDialog
          videoUrl={videoUrl}
          mediaItemId={mediaItemId}
          onClose={() => setVideoDialog(null)}
          onSaved={() => setThumbnailVersion(Date.now())}
        />
      )}

      {findingDetails && (
        <FindDetailsDialog
          mediaItemId={mediaItemId}
          title={videoMetadata?.title}
          year={videoMetadata?.year}
          onClose={() => setFindingDetails(false)}
          onApplied={(updated) => {
            setFindingDetails(false);
            setVideoMetadata((current) => ({ ...current, ...updated }));
            setThumbnailVersion(Date.now());
          }}
        />
      )}

      {isMetadataManagerOpen && (
        <MetadataManagementModal
          mediaItemId={mediaItemId}
          movieTitle={metadata.title || "Untitled video"}
          onClose={() => setIsMetadataManagerOpen(false)}
          onMetadataUpdated={(updatedMetadata) => {
            if (updatedMetadata && typeof updatedMetadata === "object") {
              setVideoMetadata((current) => ({
                ...current,
                ...updatedMetadata,
              }));
            }
          }}
        />
      )}
    </main>
  );
}

/* Moving from one film to another starts the page afresh. */
function VideoPageForItem() {
  const { mediaItemId } = useParams();
  return <VideoPage key={mediaItemId} />;
}

export default VideoPageForItem;
