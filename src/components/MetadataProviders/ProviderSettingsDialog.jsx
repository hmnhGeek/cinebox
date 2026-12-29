import { useState } from "react";
import CineDialog from "../CineDialog/CineDialog";
import Picker from "../Picker/Picker";

const initial = (setting) =>
  setting.type === "secret" ? "" : (setting.value ?? setting.defaultValue ?? "");

/** The form a provider's settings describe. Saved secrets are never shown. */
function ProviderSettingsDialog({ icon, provider, onSave, onClose }) {
  const [values, setValues] = useState(() =>
    Object.fromEntries(provider.settings.map((setting) => [setting.key, initial(setting)])),
  );
  // Secrets the user asked to forget.
  const [removed, setRemoved] = useState([]);

  const change = (key, value) => setValues((current) => ({ ...current, [key]: value }));

  const save = () => {
    const changed = {};

    provider.settings.forEach((setting) => {
      const value = values[setting.key];
      if (setting.type === "secret") {
        if (value.trim()) changed[setting.key] = value;
        else if (removed.includes(setting.key)) changed[setting.key] = "";
      } else if (value !== initial(setting)) {
        changed[setting.key] = value;
      }
    });

    return onSave(changed);
  };

  return (
    <CineDialog
      icon={icon}
      title={provider.name}
      note="These are stored on this computer, in CineBox's database, and sent only to this provider."
      submitLabel="Save"
      onSubmit={save}
      onClose={onClose}
    >
      {provider.settings.map((setting) => {
        const id = `provider-setting-${setting.key}`;
        const label = `${setting.label}${setting.required ? "" : " (optional)"}`;
        const value = values[setting.key];

        if (setting.type === "select") {
          return (
            <div key={setting.key}>
              <Picker
                label={label}
                options={setting.options.map((option) => ({ id: option, title: option }))}
                chosen={value}
                onChoose={(option) => change(setting.key, option)}
                emptyText="Choose one"
              />
              {setting.help && <p className="providers-help">{setting.help}</p>}
            </div>
          );
        }

        if (setting.type === "boolean") {
          const on = value === "true";
          return (
            <div key={setting.key} className="providers-toggle">
              <div>
                <span>{setting.label}</span>
                {setting.help && <p className="providers-help">{setting.help}</p>}
              </div>
              <button
                type="button"
                className={`settings-switch${on ? " is-enabled" : ""}`}
                role="switch"
                aria-checked={on}
                aria-label={setting.label}
                onClick={() => change(setting.key, on ? "false" : "true")}
              >
                <span className="settings-switch-thumb" />
              </button>
            </div>
          );
        }

        const secret = setting.type === "secret";
        const kept = secret && setting.saved && !removed.includes(setting.key);

        return (
          <div key={setting.key} className="providers-field">
            <label htmlFor={id}>{label}</label>
            <input
              id={id}
              type={secret ? "password" : "text"}
              inputMode={setting.type === "number" ? "decimal" : undefined}
              value={value}
              onChange={(event) => change(setting.key, event.target.value)}
              placeholder={kept ? "Saved. Type to replace it" : ""}
              autoComplete="off"
              spellCheck="false"
              maxLength={500}
            />
            {setting.help && <p className="providers-help">{setting.help}</p>}
            {kept && (
              <button
                type="button"
                className="providers-forget"
                onClick={() => setRemoved([...removed, setting.key])}
              >
                Remove the saved value
              </button>
            )}
          </div>
        );
      })}
    </CineDialog>
  );
}

export default ProviderSettingsDialog;
