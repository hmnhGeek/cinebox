import { useCallback, useEffect, useRef, useState } from "react";
import {
  getSubtitlePreferences,
  getSubtitleText,
  getSubtitleTracks,
  saveSubtitlePreferences,
  SUBTITLES_ADDED_EVENT,
} from "../../service/subtitleApi";
import { parseVtt, textAt } from "./subtitleCues";

export const DELAY_STEP = 100;
const MAX_DELAY = 600000;
const DEFAULTS = { enabled: false, language: null, size: "medium", background: true };

const NO_TRACKS = [];
const NO_CUES = [];

// Kept in this browser for each video: the track picked, and each track's delay.
const storageKey = (id) => `cineboxSubtitles.${id}`;

function recall(id) {
  try {
    const saved = JSON.parse(window.localStorage.getItem(storageKey(id)));
    return { track: saved?.track || null, delays: saved?.delays || {} };
  } catch {
    return { track: null, delays: {} };
  }
}

function remember(id, value) {
  try {
    window.localStorage.setItem(storageKey(id), JSON.stringify(value));
  } catch {
    // Without storage the choice lasts only while the video is open.
  }
}

function preferredTrack(tracks, preferences, saved) {
  return (
    tracks.find((track) => track.id === saved) ||
    tracks.find((track) => track.language === preferences.language && !track.forced) ||
    tracks.find((track) => !track.forced) ||
    tracks[0]
  );
}

// Each answer is kept with what it was asked for, so a stale one is never shown.
const NOTHING = { key: null };

export default function useSubtitles(mediaItemId, videoRef) {
  const [library, setLibrary] = useState(NOTHING);
  const [preferences, setPreferences] = useState(DEFAULTS);
  const [picked, setPicked] = useState(NOTHING);
  const [loaded, setLoaded] = useState(NOTHING);
  const [shifted, setShifted] = useState(NOTHING);
  const [line, setLine] = useState({ cues: null, text: "" });
  const preferencesRef = useRef(DEFAULTS);
  const [added, setAdded] = useState(0);

  useEffect(() => {
    const onAdded = (event) => {
      if (event.detail === mediaItemId) setAdded((count) => count + 1);
    };
    window.addEventListener(SUBTITLES_ADDED_EVENT, onAdded);
    return () => window.removeEventListener(SUBTITLES_ADDED_EVENT, onAdded);
  }, [mediaItemId]);

  const tracks = library.key === mediaItemId ? library.tracks : NO_TRACKS;
  const selected = picked.key === mediaItemId ? picked.track : null;
  const wantedKey = selected ? `${mediaItemId}/${selected}` : null;
  const answer = wantedKey && loaded.key === wantedKey ? loaded : null;
  const cues = answer?.cues || NO_CUES;
  let status = "";
  if (selected && !answer) status = "Loading subtitles…";
  else if (answer?.failure) status = answer.failure;
  else if (answer && !cues.length) status = "This subtitle file is empty.";

  const delays = shifted.key === mediaItemId ? shifted.delays : null;
  const delay = (selected && delays?.[selected]) || 0;
  const text = line.cues === cues ? line.text : "";

  useEffect(() => {
    if (!mediaItemId) return undefined;

    const controller = new AbortController();
    const saved = recall(mediaItemId);

    Promise.all([
      getSubtitleTracks(mediaItemId, controller.signal),
      getSubtitlePreferences(controller.signal).catch(() => DEFAULTS),
    ])
      .then(([found, wanted]) => {
        if (controller.signal.aborted) return;
        preferencesRef.current = wanted;
        setPreferences(wanted);
        setShifted({ key: mediaItemId, delays: saved.delays });
        setLibrary({ key: mediaItemId, tracks: found });
        setPicked({
          key: mediaItemId,
          track:
            wanted.enabled && found.length
              ? preferredTrack(found, wanted, saved.track).id
              : null,
        });
      })
      // Subtitles are an extra: without the list the video plays as before.
      .catch(() => {});

    return () => controller.abort();
  }, [mediaItemId, added]);

  useEffect(() => {
    if (!selected) return undefined;

    const controller = new AbortController();
    const key = `${mediaItemId}/${selected}`;
    getSubtitleText(mediaItemId, selected, controller.signal)
      .then((vtt) => {
        if (!controller.signal.aborted) setLoaded({ key, cues: parseVtt(vtt) });
      })
      .catch((failure) => {
        if (!controller.signal.aborted) {
          setLoaded({ key, cues: NO_CUES, failure: failure.message });
        }
      });

    return () => controller.abort();
  }, [mediaItemId, selected]);

  // Checked every frame: "timeupdate" comes only a few times a second.
  useEffect(() => {
    if (!cues.length) return undefined;
    let frame = 0;
    const tick = () => {
      const video = videoRef.current;
      if (video) {
        const next = textAt(cues, video.currentTime, delay);
        // The same object back means nothing is drawn again.
        setLine((now) =>
          now.cues === cues && now.text === next ? now : { cues, text: next },
        );
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [cues, delay, videoRef]);

  const change = useCallback((changes) => {
    const next = { ...preferencesRef.current, ...changes };
    preferencesRef.current = next;
    setPreferences(next);
    saveSubtitlePreferences(next).catch(() => {});
  }, []);

  const choose = useCallback(
    (trackId) => {
      setPicked({ key: mediaItemId, track: trackId });
      if (!trackId) {
        change({ enabled: false });
        return;
      }
      const track = tracks.find((one) => one.id === trackId);
      change({ enabled: true, language: track?.language || preferencesRef.current.language });
      remember(mediaItemId, { ...recall(mediaItemId), track: trackId });
    },
    [change, mediaItemId, tracks],
  );

  const toggle = useCallback(() => {
    if (!tracks.length) return null;
    if (selected) {
      choose(null);
      return "Subtitles off";
    }
    const track = preferredTrack(tracks, preferencesRef.current, recall(mediaItemId).track);
    choose(track.id);
    return `Subtitles: ${track.label}`;
  }, [choose, mediaItemId, selected, tracks]);

  // Returns the new delay, so the player can say what it is.
  const shift = useCallback(
    (amount) => {
      if (!selected) return null;
      const saved = recall(mediaItemId);
      const next =
        amount === 0
          ? 0
          : Math.max(-MAX_DELAY, Math.min(MAX_DELAY, (saved.delays[selected] || 0) + amount));
      const all = { ...saved.delays, [selected]: next };
      remember(mediaItemId, { ...saved, delays: all });
      setShifted({ key: mediaItemId, delays: all });
      return next;
    },
    [mediaItemId, selected],
  );

  return { tracks, selected, choose, toggle, shift, delay, text, status, preferences, change };
}

export const describeDelay = (ms) =>
  ms === 0 ? "0.0 s" : `${ms > 0 ? "+" : "−"}${(Math.abs(ms) / 1000).toFixed(1)} s`;
