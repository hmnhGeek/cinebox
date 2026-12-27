import { useCallback, useEffect, useState } from "react";
import cineToast from "../CineToast/CineToast";
import {
  clearAssistantApiKey,
  getAssistantConfig,
  updateAssistantConfig,
} from "../../service/assistantApi";
import TmdbSettings from "./TmdbSettings";
import "./AssistantSettings.css";

/**
 * Settings section for the AI assistant: an on/off switch and the Groq
 * API key. The key is write-only; the server only reports a masked hint.
 */
function AssistantSettings() {
  const [config, setConfig] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [keyError, setKeyError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    getAssistantConfig({ signal: controller.signal })
      .then(setConfig)
      .catch((error) => {
        if (error?.name !== "AbortError") {
          setLoadError("The assistant settings couldn't be loaded.");
        }
      });

    return () => controller.abort();
  }, []);

  const run = useCallback(async (action, successMessage) => {
    setIsSaving(true);

    try {
      setConfig(await action());

      if (successMessage) cineToast.success(successMessage);
      return true;
    } catch (error) {
      cineToast.error(
        error?.message || "Couldn't save this setting. Please try again.",
      );
      return false;
    } finally {
      setIsSaving(false);
    }
  }, []);

  const handleToggle = () => {
    if (!config || isSaving) return;

    run(() => updateAssistantConfig({ enabled: !config.enabled }));
  };

  const handleSaveKey = async (event) => {
    event.preventDefault();

    const trimmed = apiKey.trim();

    if (!trimmed || isSaving) return;

    setKeyError("");
    setIsSaving(true);

    try {
      setConfig(await updateAssistantConfig({ apiKey: trimmed }));
      setApiKey("");
      cineToast.success("API key saved.");
    } catch (error) {
      setKeyError(error?.message || "Couldn't save the key.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemoveKey = () => {
    if (isSaving) return;

    run(() => clearAssistantApiKey(), "API key removed.");
  };

  if (loadError) {
    return <p className="assistant-settings-note is-error">{loadError}</p>;
  }

  if (!config) {
    return <p className="assistant-settings-note">Loading…</p>;
  }

  return (
    <>
      <div className="settings-row">
        <div className="settings-row-content">
          <h3>Enable AI assistant</h3>
          <p>
            Adds Knox, a chat assistant that finds movies in your library
            from plain-English requests. It is off by default.
          </p>
        </div>

        <button
          type="button"
          className={`settings-switch${config.enabled ? " is-enabled" : ""}`}
          role="switch"
          aria-checked={config.enabled}
          aria-label="Enable AI assistant"
          disabled={isSaving}
          onClick={handleToggle}
        >
          <span className="settings-switch-thumb" />
        </button>
      </div>

      {config.enabled && (
        <div className="assistant-settings-key">
          <div className="settings-row-content">
            <h3>Groq API key</h3>
            <p>
              Knox uses Groq to understand your requests. Create a free
              key at console.groq.com and paste it here.
            </p>
          </div>

          <p
            className={`assistant-settings-status${
              config.keyConfigured ? " is-ready" : ""
            }`}
          >
            {config.keyConfigured
              ? `Key saved: ${config.keyHint}`
              : "No key yet. The assistant stays hidden until you add one."}
          </p>

          <form className="assistant-settings-form" onSubmit={handleSaveKey}>
            <input
              type="password"
              value={apiKey}
              onChange={(event) => {
                setApiKey(event.target.value);
                setKeyError("");
              }}
              placeholder={
                config.keyConfigured ? "Paste a new key to replace it" : "gsk_…"
              }
              aria-label="Groq API key"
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
                onClick={handleRemoveKey}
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
            never shown again. When you chat, only titles, genres, tags, cast
            and short plot excerpts from your library are sent to Groq, never
            file paths.
          </p>
        </div>
      )}

      {/* Also used by "Add film", which needs no assistant. */}
      <TmdbSettings />
    </>
  );
}

export default AssistantSettings;
