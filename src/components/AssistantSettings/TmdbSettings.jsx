import { useCallback, useEffect, useState } from "react";
import cineToast from "../CineToast/CineToast";
import {
  clearTmdbKey,
  getTmdbConfig,
  saveTmdbKey,
} from "../../service/assistantApi";
import "./AssistantSettings.css";

/**
 * TMDB API key, used to add a film: with "Add film" or by asking Knox.
 * The key is write-only: the server only reports a masked hint.
 */
function TmdbSettings({ onChange }) {
  const [config, setConfig] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [keyError, setKeyError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    getTmdbConfig({ signal: controller.signal })
      .then(setConfig)
      .catch((error) => {
        if (error?.name !== "AbortError") {
          setLoadError("The TMDB settings couldn't be loaded.");
        }
      });

    return () => controller.abort();
  }, []);

  const handleSave = useCallback(
    async (event) => {
      event.preventDefault();

      const trimmed = apiKey.trim();

      if (!trimmed || isSaving) return;

      setKeyError("");
      setIsSaving(true);

      try {
        setConfig(await saveTmdbKey(trimmed));
        setApiKey("");
        cineToast.success("TMDB key saved.");
        onChange?.();
      } catch (error) {
        setKeyError(error?.message || "Couldn't save the key.");
      } finally {
        setIsSaving(false);
      }
    },
    [apiKey, isSaving, onChange],
  );

  const handleRemove = useCallback(async () => {
    if (isSaving) return;

    setIsSaving(true);

    try {
      setConfig(await clearTmdbKey());
      cineToast.success("TMDB key removed.");
      onChange?.();
    } catch (error) {
      cineToast.error(error?.message || "Couldn't remove the key.");
    } finally {
      setIsSaving(false);
    }
  }, [isSaving, onChange]);

  if (loadError) {
    return <p className="assistant-settings-note is-error">{loadError}</p>;
  }

  if (!config) {
    return null;
  }

  return (
    <div className="assistant-settings-key">
      <div className="settings-row-content">
        <h3>TMDB API key</h3>
        <p>
          Lets you add a film from this computer, with "Add film" on the
          Dashboard or by asking Knox. CineBox moves the file (it is not
          copied), then fetches the details, poster and cast from TMDB and
          writes the NFO file. Get a free key in your TMDB account settings
          under API.
        </p>
      </div>

      <p
        className={`assistant-settings-status${
          config.keyConfigured ? " is-ready" : ""
        }`}
      >
        {config.keyConfigured
          ? `Key saved: ${config.keyHint}`
          : "No key yet. Importing movies is unavailable until you add one."}
      </p>

      <form className="assistant-settings-form" onSubmit={handleSave}>
        <input
          type="password"
          value={apiKey}
          onChange={(event) => {
            setApiKey(event.target.value);
            setKeyError("");
          }}
          placeholder={
            config.keyConfigured
              ? "Paste a new key to replace it"
              : "API key or read access token"
          }
          aria-label="TMDB API key"
          autoComplete="off"
          spellCheck={false}
          disabled={isSaving}
        />

        <button
          type="submit"
          className="assistant-settings-button is-primary"
          disabled={isSaving || apiKey.trim().length === 0}
        >
          {isSaving ? "Checking…" : "Save key"}
        </button>

        {config.keyConfigured && (
          <button
            type="button"
            className="assistant-settings-button"
            onClick={handleRemove}
            disabled={isSaving}
          >
            Remove
          </button>
        )}
      </form>

      {keyError && (
        <p className="assistant-settings-note is-error" role="alert">
          {keyError}
        </p>
      )}

      <p className="assistant-settings-note">
        The key is stored on this computer in CineBox&apos;s database and is
        never shown again. Only the movie title and year are sent to TMDB. Your
        file paths are never sent to TMDB or to Groq.
      </p>
    </div>
  );
}

export default TmdbSettings;
