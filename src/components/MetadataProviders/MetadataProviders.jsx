import { useEffect, useState } from "react";
import { Plus, ShieldAlert, SlidersHorizontal } from "lucide-react";
import CineDialog from "../CineDialog/CineDialog";
import cineToast from "../CineToast/CineToast";
import TmdbSettings from "../AssistantSettings/TmdbSettings";
import {
  approveProvider,
  disableProvider,
  getProviders,
  removeProvider,
  saveProviderSettings,
  testProvider,
  uploadProvider,
} from "../../service/providerApi";
import AddProviderDialog from "./AddProviderDialog";
import ProviderSettingsDialog from "./ProviderSettingsDialog";
import RemoveProviderDialog from "./RemoveProviderDialog";
import "./MetadataProviders.css";

const STATUS = {
  READY: "Ready",
  NEEDS_SETUP: "Needs setup",
  ERROR: "Error",
  DISABLED: "Off",
  INVALID: "Can't be used",
};

/** Settings section: where film details come from, and which programs may run. */
function MetadataProviders() {
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState("");
  // The provider a request is out for.
  const [busy, setBusy] = useState("");
  const [approving, setApproving] = useState(null);
  const [configuring, setConfiguring] = useState(null);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState(null);

  // The list updates at once, and approval is asked for straight away.
  const add = async (file) => {
    const { id, list } = await uploadProvider(file);
    setData(list);
    setAdding(false);

    const added = list.providers.find((item) => item.id === id);
    if (added?.status === "DISABLED") setApproving(added);
    else cineToast.success(`${added?.name ?? id} was added.`);
  };

  const load = () =>
    getProviders()
      .then((found) => {
        setData(found);
        setLoadError("");
      })
      .catch((error) => setLoadError(error.message));

  useEffect(() => {
    load();
  }, []);

  const run = async (id, action) => {
    setBusy(id);
    try {
      const next = await action();
      setData(next);
      return next;
    } catch (error) {
      cineToast.error(error.message);
      return null;
    } finally {
      setBusy("");
    }
  };

  const test = async (provider) => {
    const next = await run(provider.id, () => testProvider(provider.id));
    const after = next?.providers.find((item) => item.id === provider.id);
    if (after && after.status !== "ERROR") cineToast.success(`${provider.name} is working.`);
  };

  if (loadError) {
    return (
      <p className="providers-note is-error" role="alert">
        {loadError}
      </p>
    );
  }

  if (!data) {
    return (
      <p className="providers-note" role="status">
        Loading...
      </p>
    );
  }

  const external = data.providers.filter((provider) => !provider.builtIn);

  return (
    <div className="providers">
      <ul className="providers-list">
        {data.providers.map((provider) => {
          const on = provider.status !== "DISABLED" && provider.status !== "INVALID";
          const waiting = busy === provider.id;

          return (
            <li key={provider.id} className="providers-card">
              <div className="providers-head">
                <div className="providers-name">
                  <h3>{provider.name}</h3>
                  <span>
                    {provider.builtIn ? "Built in" : provider.version && `Version ${provider.version}`}
                  </span>
                </div>
                <span className={`providers-status is-${provider.status.toLowerCase()}`}>
                  {STATUS[provider.status]}
                </span>
                {!provider.builtIn && provider.status !== "INVALID" && (
                  <button
                    type="button"
                    className={`settings-switch${on ? " is-enabled" : ""}`}
                    role="switch"
                    aria-checked={on}
                    aria-label={`Use ${provider.name}`}
                    disabled={waiting || (!on && !data.local)}
                    onClick={() =>
                      on
                        ? run(provider.id, () => disableProvider(provider.id))
                        : setApproving(provider)
                    }
                  >
                    <span className="settings-switch-thumb" />
                  </button>
                )}
              </div>

              {provider.problem && <p className="providers-problem">{provider.problem}</p>}

              {provider.builtIn && <TmdbSettings onChange={load} />}

              {!provider.builtIn && (on || data.local) && (
                <div className="providers-actions">
                  {on && (
                    <button type="button" disabled={waiting} onClick={() => test(provider)}>
                      {waiting ? "Working..." : "Test"}
                    </button>
                  )}
                  {on && provider.settings.length > 0 && (
                    <button type="button" disabled={waiting} onClick={() => setConfiguring(provider)}>
                      Configure
                    </button>
                  )}
                  {data.local && (
                    <button
                      type="button"
                      className="providers-remove"
                      disabled={waiting}
                      onClick={() => setRemoving(provider)}
                    >
                      Remove
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {data.local ? (
        <button type="button" className="providers-add" onClick={() => setAdding(true)}>
          <span aria-hidden="true">
            <Plus size={18} strokeWidth={1.6} />
          </span>
          <span>
            <strong>Add provider</strong>
            <small>
              {external.length === 0 ? "Bring your own source of film details" : "Upload a .zip"}
            </small>
          </span>
        </button>
      ) : (
        <p className="providers-note">
          Providers can be added and turned on only on the computer CineBox runs on.
        </p>
      )}

      {adding && <AddProviderDialog onUpload={add} onClose={() => setAdding(false)} />}

      {removing && (
        <RemoveProviderDialog
          provider={removing}
          folder={data.folder}
          onRemove={async (withData) => {
            setData(await removeProvider(removing.id, withData));
            setRemoving(null);
            cineToast.success(`${removing.name} was removed.`);
          }}
          onClose={() => setRemoving(null)}
        />
      )}

      {approving && (
        <CineDialog
          icon={ShieldAlert}
          title={`Turn on ${approving.name}?`}
          note="This lets a program run on this computer whenever you search with it."
          submitLabel="Approve and turn on"
          busyLabel="Approving..."
          onSubmit={async () => {
            setData(await approveProvider(approving.id, approving.fingerprint));
            setApproving(null);
          }}
          onClose={() => setApproving(null)}
        >
          <div className="providers-approve">
            <span>It will run</span>
            <code>{approving.command.join(" ")}</code>
            <span>from</span>
            <code>
              {approving.uploaded
                ? "your uploaded package, unpacked for each search and removed afterwards"
                : `${data.folder}${data.folder?.includes("\\") ? "\\" : "/"}${approving.id}`}
            </code>
          </div>
          <p className="providers-warning">
            CineBox does not sandbox providers. It runs with your permissions, so it can read,
            change or delete your files. Turn it on only if you wrote it, or have read it and
            trust it. If its files change, it is turned off until you approve it again.
          </p>
        </CineDialog>
      )}

      {configuring && (
        <ProviderSettingsDialog
          icon={SlidersHorizontal}
          provider={configuring}
          onSave={async (values) => {
            setData(await saveProviderSettings(configuring.id, values));
            setConfiguring(null);
            cineToast.success("Settings saved.");
          }}
          onClose={() => setConfiguring(null)}
        />
      )}
    </div>
  );
}

export default MetadataProviders;
