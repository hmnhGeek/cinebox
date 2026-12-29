import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import cineToast from "../../components/CineToast/CineToast";
import { useSettings } from "../../context/SettingsContext";
import PhotoSettings from "../../components/PhotoSettings/PhotoSettings";
import UserSettings from "../../components/UserSettings/UserSettings";
import AssistantSettings from "../../components/AssistantSettings/AssistantSettings";
import MetadataProviders from "../../components/MetadataProviders/MetadataProviders";
import AboutSettings from "../../components/AboutSettings/AboutSettings";
import { SECTIONS, searchSettings } from "./sections";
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

function SettingsMenu({ sections, current }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const results = searchSettings(sections, query);
  const groups = [...new Set(sections.map((section) => section.group))];

  const open = ({ section, title }) => {
    setQuery("");
    navigate(`/settings/${section.id}`, { state: { find: title } });
  };

  return (
    <nav className="settings-menu" aria-label="Settings sections">
      <form
        className="settings-search"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          if (results.length > 0) open(results[0]);
        }}
      >
        <Search size={15} strokeWidth={1.6} aria-hidden="true" />
        <input
          type="text"
          value={query}
          placeholder="Search settings"
          aria-label="Search settings"
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setQuery("");
          }}
        />
        {query && (
          <button type="button" aria-label="Clear search" onClick={() => setQuery("")}>
            <X size={14} strokeWidth={1.6} aria-hidden="true" />
          </button>
        )}
      </form>

      {query.trim() ? (
        <ul className="settings-results">
          {results.map((result) => (
            <li key={`${result.section.id}-${result.title}`}>
              <button type="button" onClick={() => open(result)}>
                <span>{result.title}</span>
                <small>{result.section.title}</small>
              </button>
            </li>
          ))}
          {results.length === 0 && (
            <li className="settings-no-results" role="status">
              No setting matches that.
            </li>
          )}
        </ul>
      ) : (
        groups.map((group) => (
          <div key={group} className="settings-group">
            <h2>{group}</h2>
            <ul>
              {sections
                .filter((section) => section.group === group)
                .map(({ id, title, icon: Icon }) => (
                  <li key={id}>
                    <Link
                      to={`/settings/${id}`}
                      className={current === id ? "is-current" : ""}
                      aria-current={current === id ? "page" : undefined}
                    >
                      <Icon size={17} strokeWidth={1.6} aria-hidden="true" />
                      <span>{title}</span>
                      <ChevronRight className="settings-menu-chevron" size={16} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
            </ul>
          </div>
        ))
      )}
    </nav>
  );
}

/* Scrolls to the setting picked in the search, once it has loaded, and lights it up. */
function useFoundSetting(panel) {
  const location = useLocation();

  useEffect(() => {
    const find = location.state?.find;
    if (!find) return undefined;

    let tries = 0;
    let lit = null;
    let done = null;
    const look = window.setInterval(() => {
      tries += 1;
      const heading = [...(panel.current?.querySelectorAll("h3, strong") ?? [])].find(
        (node) => node.textContent.trim() === find,
      );
      if (heading) {
        lit = heading.closest(".settings-row, .providers-card, .providers-add, .assistant-settings-key");
        lit = lit ?? heading;
        lit.scrollIntoView({ block: "center" });
        lit.classList.add("settings-found");
        done = window.setTimeout(() => lit.classList.remove("settings-found"), 2200);
      }
      if (heading || tries > 30) window.clearInterval(look);
    }, 100);

    return () => {
      window.clearInterval(look);
      window.clearTimeout(done);
      lit?.classList.remove("settings-found");
    };
  }, [location, panel]);
}

function SettingsPage() {
  const { isAdmin } = useAuth();
  const { section: chosen } = useParams();
  const { settings, loading, error, retryLoadSettings, updateSettings } =
    useSettings();
  const panel = useRef(null);
  useFoundSetting(panel);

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

  const sections = SECTIONS.filter((section) => isAdmin || !section.admin).map(
    (section) => ({
      ...section,
      entries: section.entries.filter(([, , adminOnly]) => isAdmin || !adminOnly),
    }),
  );
  // With no section in the address a wide screen shows the first one, a phone shows the menu.
  const current = sections.find((section) => section.id === chosen) ?? sections[0];

  const toggle = (key, title, description, checked) => (
    <SettingRow
      title={title}
      description={description}
      checked={checked}
      disabled={savingKeys.has(key)}
      onChange={(value) => handleSettingChange(key, value)}
    />
  );

  /* These sections read the shared settings, so they wait for them; the rest load their own. */
  const needsSettings = ["home", "playback", "library"].includes(current.id);

  const content = () => {
    if (needsSettings && loading) {
      return (
        <div className="settings-loading" role="status">
          <span className="settings-loading-spinner" />
          <span>Loading preferences...</span>
        </div>
      );
    }

    if (needsSettings && error) {
      return (
        <div className="settings-error" role="alert">
          <p>Settings are temporarily unavailable.</p>
          <span>{error}</span>
          <button type="button" className="settings-retry-button" onClick={handleRetry}>
            Try again
          </button>
        </div>
      );
    }

    switch (current.id) {
      case "home":
        return (
          <>
            {toggle(
              "home.showMediaBar",
              "Show Media Bar",
              "Display the featured movie carousel above Continue Watching on your home page.",
              settings?.home?.showMediaBar ?? true,
            )}
            {toggle(
              "discovery.actors.showOnlyWithProfile",
              "Show actors with profile images only",
              "Make actors with an available profile image the default view in the Actors directory.",
              settings?.discovery?.actors?.showOnlyWithProfile ?? false,
            )}
          </>
        );
      case "playback":
        return toggle(
          "playback.defaultMuted",
          "Default muted playback",
          "Start every new playback session without audio.",
          settings?.playback?.defaultMuted ?? true,
        );
      case "photos":
        return <PhotoSettings />;
      case "library":
        return (
          <>
            <PreviewMaintenanceRow />
            {toggle(
              "previews.autoCreateAfterSync",
              "Create previews after each sync",
              "When a collection sync finishes, automatically create previews for any new movies.",
              settings?.previews?.autoCreateAfterSync ?? false,
            )}
            {toggle(
              "previews.fasterCreation",
              "Create previews faster",
              "Process two movies at a time instead of one. Quicker, but it uses more of your computer while it works, so playback on a slower machine may be less smooth.",
              settings?.previews?.fasterCreation ?? false,
            )}
          </>
        );
      case "metadata":
        return <MetadataProviders />;
      case "knox":
        return <AssistantSettings />;
      case "users":
        return <UserSettings />;
      default:
        return <AboutSettings />;
    }
  };

  return (
    <main className={`settings-page ${chosen ? "is-section" : "is-index"}`}>
      <div className="settings-container">
        <header className="settings-page-header">
          <span className="settings-eyebrow">CINEBOX PREFERENCES</span>
          <h1>Settings</h1>
          <p>Fine-tune your personal cinema experience.</p>
        </header>

        <div className="settings-layout">
          <SettingsMenu sections={sections} current={current.id} />

          <div className="settings-panel" ref={panel} key={current.id}>
            <Link className="settings-back" to="/settings">
              <ChevronLeft size={16} aria-hidden="true" />
              All settings
            </Link>
            <div className="settings-panel-heading">
              <h2>{current.title}</h2>
              <p>{current.description}</p>
            </div>
            {/* Providers are cards of their own, so they get no card around them. */}
            <section
              className={`settings-section${current.id === "metadata" ? " is-bare" : ""}`}
              aria-label={current.title}
            >
              <div className="settings-section-content">{content()}</div>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}

export default SettingsPage;
