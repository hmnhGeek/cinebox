import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import cineToast from "../../components/CineToast/CineToast";
import { useSettings } from "../../context/SettingsContext";
import PhotoSettings from "../../components/PhotoSettings/PhotoSettings";
import UserSettings from "../../components/UserSettings/UserSettings";
import AssistantSettings from "../../components/AssistantSettings/AssistantSettings";
import { usePreviewTasks } from "../../context/PreviewContext";
import "./SettingsPage.css";

function SettingRow({ title, description, checked, disabled, onChange }) {
  return (
    <div className="settings-row">
      <div className="settings-row-content">
        <h3>{title}</h3>
        <p>{description}</p>
      </div>

      <button
        type="button"
        className={`settings-switch${checked ? " is-enabled" : ""}`}
        role="switch"
        aria-checked={checked}
        aria-label={title}
        disabled={disabled}
        onClick={() => onChange(!checked)}
      >
        <span className="settings-switch-thumb" />
      </button>
    </div>
  );
}

function PreviewMaintenanceRow() {
  const { tasks, activeCount, startAll } = usePreviewTasks();
  const [busy, setBusy] = useState(false);

  const waiting = tasks.filter((task) => !task.active && task.missing > 0);
  const missing = waiting.reduce((total, task) => total + task.missing, 0);

  let description;

  if (activeCount > 0) {
    description =
      "Previews are being created now. Follow or stop them from the Tasks menu in the navigation bar.";
  } else if (missing === 0) {
    description = "Every movie in your available collections has a preview.";
  } else {
    description = `${missing} ${missing === 1 ? "movie" : "movies"} in ${waiting.length} ${waiting.length === 1 ? "collection" : "collections"} still ${missing === 1 ? "has" : "have"} no hover preview.`;
  }

  const run = async () => {
    setBusy(true);
    await startAll();
    setBusy(false);
  };

  return (
    <div className="settings-row">
      <div className="settings-row-content">
        <h3>Create missing previews</h3>
        <p>{description}</p>
      </div>

      <button
        type="button"
        className="settings-action-button"
        onClick={run}
        disabled={busy || activeCount > 0 || missing === 0}
      >
        {activeCount > 0 ? "In progress" : "Create all"}
      </button>
    </div>
  );
}

function SettingsSection({ title, description, children }) {
  return (
    <section className="settings-section">
      <div className="settings-section-heading">
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
      </div>

      <div className="settings-section-content">{children}</div>
    </section>
  );
}

function SettingsPage() {
  const { isAdmin } = useAuth();
  const { settings, loading, error, retryLoadSettings, updateSettings } =
    useSettings();

  const [savingKeys, setSavingKeys] = useState(() => new Set());

  const handleSettingChange = async (key, value) => {
    if (savingKeys.has(key)) return;

    setSavingKeys((current) => {
      const next = new Set(current);
      next.add(key);
      return next;
    });

    try {
      await updateSettings({
        [key]: value,
      });
    } catch (err) {
      console.error(`Failed to update setting "${key}":`, err);

      cineToast.error(
        err?.message || "Couldn't save this setting. Please try again.",
      );
    } finally {
      setSavingKeys((current) => {
        const next = new Set(current);
        next.delete(key);
        return next;
      });
    }
  };

  const handleRetry = async () => {
    try {
      await retryLoadSettings();
    } catch {
      // The context updates its error state.
    }
  };

  if (loading) {
    return (
      <main className="settings-page">
        <div className="settings-container">
          <div className="settings-page-header">
            <span className="settings-eyebrow">CINEBOX PREFERENCES</span>
            <h1>Settings</h1>
            <p>Fine-tune your personal cinema experience.</p>
          </div>

          <div className="settings-loading" role="status">
            <span className="settings-loading-spinner" />
            <span>Loading preferences...</span>
          </div>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="settings-page">
        <div className="settings-container">
          <div className="settings-page-header">
            <span className="settings-eyebrow">CINEBOX PREFERENCES</span>
            <h1>Settings</h1>
            <p>Fine-tune your personal cinema experience.</p>
          </div>

          <div className="settings-error" role="alert">
            <p>Settings are temporarily unavailable.</p>
            <span>{error}</span>

            <button
              type="button"
              className="settings-retry-button"
              onClick={handleRetry}
            >
              Try again
            </button>
          </div>
        </div>
      </main>
    );
  }

  const defaultMuted = settings?.playback?.defaultMuted ?? true;

  const showOnlyActorsWithProfile =
    settings?.discovery?.actors?.showOnlyWithProfile ?? false;

  const expandTechnicalInfo = settings?.library?.expandTechnicalInfo ?? false;

  const showMediaBar = settings?.home?.showMediaBar ?? true;

  const autoCreatePreviews = settings?.previews?.autoCreateAfterSync ?? false;

  const fasterPreviews = settings?.previews?.fasterCreation ?? false;

  return (
    <main className="settings-page">
      <div className="settings-container">
        <header className="settings-page-header">
          <span className="settings-eyebrow">CINEBOX PREFERENCES</span>
          <h1>Settings</h1>
          <p>Fine-tune your personal cinema experience.</p>
        </header>

        <div className="settings-sections">
          {isAdmin && (
            <SettingsSection
              title="Users"
              description="Who can sign in, and which collections each person sees."
            >
              <UserSettings />
            </SettingsSection>
          )}

          <SettingsSection
            title="Home"
            description="Customise the content displayed on your home page."
          >
            <SettingRow
              title="Show Media Bar"
              description="Display the featured movie carousel above Continue Watching on your home page."
              checked={showMediaBar}
              disabled={savingKeys.has("home.showMediaBar")}
              onChange={(value) =>
                handleSettingChange("home.showMediaBar", value)
              }
            />
          </SettingsSection>

          <SettingsSection
            title="Playback"
            description="Control how your videos start and play."
          >
            <SettingRow
              title="Default muted playback"
              description="Start every new playback session without audio."
              checked={defaultMuted}
              disabled={savingKeys.has("playback.defaultMuted")}
              onChange={(value) =>
                handleSettingChange("playback.defaultMuted", value)
              }
            />
          </SettingsSection>

          <SettingsSection
            title="Discovery"
            description="Personalise how people appear in your library."
          >
            <SettingRow
              title="Show actors with profile images only"
              description="Make actors with an available profile image the default view in the Actors directory."
              checked={showOnlyActorsWithProfile}
              disabled={savingKeys.has("discovery.actors.showOnlyWithProfile")}
              onChange={(value) =>
                handleSettingChange(
                  "discovery.actors.showOnlyWithProfile",
                  value,
                )
              }
            />
          </SettingsSection>

          <SettingsSection
            title="Library"
            description="Customise the information presented on movie pages."
          >
            <SettingRow
              title="Expand technical information by default"
              description="Automatically open the technical specifications section when viewing a movie."
              checked={expandTechnicalInfo}
              disabled={savingKeys.has("library.expandTechnicalInfo")}
              onChange={(value) =>
                handleSettingChange("library.expandTechnicalInfo", value)
              }
            />
          </SettingsSection>

          {isAdmin && (
            <SettingsSection
              title="Library maintenance"
              description="Keep hover previews up to date. They are saved inside each movie's own folder."
            >
              <PreviewMaintenanceRow />

              <SettingRow
                title="Create previews after each sync"
                description="When a collection sync finishes, automatically create previews for any new movies."
                checked={autoCreatePreviews}
                disabled={savingKeys.has("previews.autoCreateAfterSync")}
                onChange={(value) =>
                  handleSettingChange("previews.autoCreateAfterSync", value)
                }
              />

              <SettingRow
                title="Create previews faster"
                description="Process two movies at a time instead of one. Quicker, but it uses more of your computer while it works, so playback on a slower machine may be less smooth."
                checked={fasterPreviews}
                disabled={savingKeys.has("previews.fasterCreation")}
                onChange={(value) =>
                  handleSettingChange("previews.fasterCreation", value)
                }
              />
            </SettingsSection>
          )}

          <SettingsSection
            title="Photos"
            description="Albums, slideshows and photo thumbnails."
          >
            <PhotoSettings />
          </SettingsSection>

          {isAdmin && (
            <SettingsSection
              title="AI Assistant"
              description="Find movies in plain English with Knox."
            >
              <AssistantSettings />
            </SettingsSection>
          )}

          <p className="settings-legal">
            CineBox™ © 2026{" "}
            <a
              href="https://github.com/hmnhGeek"
              target="_blank"
              rel="noopener noreferrer"
            >
              Himanshu Sharma
            </a>
            . The CineBox name, logo and artwork are
            reserved and are not covered by the MIT licence of the code.
          </p>
        </div>
      </div>
    </main>
  );
}

export default SettingsPage;
