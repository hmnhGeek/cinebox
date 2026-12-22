import { useCallback, useEffect, useRef, useState } from "react";
import { LoaderCircle, Plus, UserCog, UserPlus, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  createUser,
  deleteUser,
  getUsers,
  removeUserPicture,
  resetUserPassword,
  setUserAccess,
  setUserPicture,
  updateUser,
} from "../../service/authApi";
import { getAllCollections } from "../../service/collectionApi";
import { getPhotoCollections } from "../../service/photoApi";
import Avatar from "../Avatar/Avatar";
import preparePicture from "../Avatar/preparePicture";
import cineToast from "../CineToast/CineToast";
import "./UserSettings.css";

const describe = (account) => {
  if (account.role === "ADMIN") return "Everything";
  const movies = account.movieCollectionIds.length;
  const photos = account.photoCollectionIds.length;
  if (movies + photos === 0) return "No collections yet";
  return [
    movies > 0 && `${movies} movie ${movies === 1 ? "collection" : "collections"}`,
    photos > 0 && `${photos} photo ${photos === 1 ? "collection" : "collections"}`,
  ]
    .filter(Boolean)
    .join(" · ");
};

function Access({ legend, items, chosen, onChange }) {
  if (items.length === 0) return null;

  const toggle = (id) =>
    onChange(chosen.includes(id) ? chosen.filter((item) => item !== id) : [...chosen, id]);

  return (
    <fieldset className="usersettings-access">
      <legend>{legend}</legend>
      {items.map((item) => (
        <label key={item.id}>
          <input
            type="checkbox"
            checked={chosen.includes(item.id)}
            onChange={() => toggle(item.id)}
          />
          <span>{item.name}</span>
        </label>
      ))}
    </fieldset>
  );
}

function TemporaryPassword({ label, value, onChange, required }) {
  const [shown, setShown] = useState(false);

  return (
    <div className="usersettings-field">
      <label>
        <span>{label}</span>
        <input
          type={shown ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete="new-password"
          minLength={10}
          required={required}
        />
      </label>
      <button type="button" className="usersettings-reveal" onClick={() => setShown(!shown)}>
        {shown ? "Hide" : "Show"}
      </button>
      <small>
        At least 10 characters. Give it to them; they choose their own when they first sign in.
      </small>
    </div>
  );
}

const ROLES = [
  { value: "MEMBER", title: "Member", detail: "Watches the collections you choose" },
  { value: "ADMIN", title: "Administrator", detail: "Manages everything" },
];

function RolePicker({ value, onChange, disabled }) {
  return (
    <fieldset className="usersettings-roles" disabled={disabled}>
      <legend>Role</legend>
      {ROLES.map((role) => (
        <label key={role.value} className={value === role.value ? "is-chosen" : ""}>
          <input
            type="radio"
            name="usersettings-role"
            value={role.value}
            checked={value === role.value}
            onChange={() => onChange(role.value)}
          />
          <span>
            <strong>{role.title}</strong>
            <small>{role.detail}</small>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

/* `picture` is a newly chosen file, null to remove the current one, or undefined to leave it. */
function PictureField({ name, current, picture, onChange, onError }) {
  const input = useRef(null);
  const [preview, setPreview] = useState(null);
  const shown = picture === undefined ? current : preview;

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const choose = async (event) => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    try {
      const ready = await preparePicture(file);
      setPreview(URL.createObjectURL(ready));
      onChange(ready);
      onError("");
    } catch (err) {
      onError(err.message);
    }
  };

  return (
    <div className="usersettings-picture">
      <Avatar name={name} src={shown} size={72} />
      <div>
        <input ref={input} type="file" accept="image/*" onChange={choose} hidden />
        <button type="button" onClick={() => input.current.click()}>
          {shown ? "Change photo" : "Add photo"}
        </button>
        {shown && (
          <button
            type="button"
            className="is-quiet"
            onClick={() => {
              setPreview(null);
              onChange(current ? null : undefined);
            }}
          >
            Remove
          </button>
        )}
      </div>
    </div>
  );
}

/* Adding someone (no account) or changing them. */
function UserDialog({ account, movies, photos, onClose, onSaved }) {
  const { user, refresh } = useAuth();
  const dialog = useRef(null);
  const [displayName, setDisplayName] = useState(account?.displayName ?? "");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState(account?.role ?? "MEMBER");
  const [enabled, setEnabled] = useState(account?.enabled ?? true);
  const [movieIds, setMovieIds] = useState(account?.movieCollectionIds ?? []);
  const [photoIds, setPhotoIds] = useState(account?.photoCollectionIds ?? []);
  const [picture, setPicture] = useState(undefined);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Kept when creating succeeded but a later step failed, so a retry does not create twice.
  const [createdId, setCreatedId] = useState(null);

  const self = account?.id === user.id;
  // The first administrator carries the history from before accounts and stays.
  const removable = account && !self && account.id !== "local";

  useEffect(() => {
    dialog.current.showModal();
  }, []);

  const run = async (action, done) => {
    setBusy(true);
    setError("");
    try {
      await action();
      cineToast.success(done, { title: "Users" });
      onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
      onSaved();
    } finally {
      setBusy(false);
    }
  };

  const save = (event) => {
    event.preventDefault();
    run(
      async () => {
        let id = account?.id ?? createdId;
        if (!id) {
          id = (await createUser({ username, displayName, role, password })).id;
          setCreatedId(id);
        } else {
          await updateUser(id, { displayName, role, enabled });
          if (account && password) await resetUserPassword(id, password);
        }
        if (role === "MEMBER") {
          await setUserAccess(id, {
            shownMovieCollectionIds: movies.map((item) => item.id),
            movieCollectionIds: movieIds,
            shownPhotoCollectionIds: photos.map((item) => item.id),
            photoCollectionIds: photoIds,
          });
        }
        if (picture) await setUserPicture(id, picture);
        if (picture === null) await removeUserPicture(id);
        if (self && picture !== undefined) await refresh();
      },
      account ? "Changes saved." : `${displayName || username} can now sign in.`,
    );
  };

  return (
    <dialog
      ref={dialog}
      className="usersettings-dialog"
      onClose={onClose}
      aria-labelledby="usersettings-title"
    >
      <form onSubmit={save}>
        <header>
          <div className="usersettings-icon" aria-hidden="true">
            {account ? <UserCog size={21} /> : <UserPlus size={21} />}
          </div>
          <div className="usersettings-heading">
            <h2 id="usersettings-title">{account ? account.displayName : "Add a user"}</h2>
            <p>
              {account
                ? "Change what they can watch and how they sign in."
                : "Give someone their own place in your cinema."}
            </p>
          </div>
          <button type="button" className="usersettings-close" onClick={onClose} aria-label="Close">
            <X size={19} aria-hidden="true" />
          </button>
        </header>

        <div className="usersettings-body">
          <PictureField
            name={displayName || username || "?"}
            current={account?.avatar}
            picture={picture}
            onChange={setPicture}
            onError={setError}
          />

          <label className="usersettings-field">
            <span>Name</span>
            <input
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              maxLength={64}
              autoFocus
            />
          </label>

          {!account && (
            <label className="usersettings-field">
              <span>User name</span>
              <input
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                autoComplete="off"
                autoCapitalize="none"
                required
              />
              <small>What they type to sign in: letters, numbers, dots, dashes, underscores.</small>
            </label>
          )}

          {!self && (
            <TemporaryPassword
              label={account ? "New temporary password (optional)" : "Temporary password"}
              value={password}
              onChange={setPassword}
              required={!account}
            />
          )}

          <RolePicker value={role} onChange={setRole} disabled={self} />

          {account && !self && (
            <label className="usersettings-check">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(event) => setEnabled(event.target.checked)}
              />
              <span>Allowed to sign in</span>
            </label>
          )}

          {role === "MEMBER" && (
            <>
              <Access legend="Movie collections" items={movies} chosen={movieIds} onChange={setMovieIds} />
              <Access legend="Photo collections" items={photos} chosen={photoIds} onChange={setPhotoIds} />
              {movies.length + photos.length === 0 && (
                <p className="usersettings-note">
                  There are no collections yet. Create one, then choose it here.
                </p>
              )}
            </>
          )}
        </div>

        {/* Outside the scrolling part, so it is never out of sight. */}
        {error && (
          <p className="usersettings-error" role="alert">
            {error}
          </p>
        )}

        {confirming && (
          <p className="usersettings-warning" role="alert">
            Delete {account.displayName}? Their watch history, favourites and settings are removed
            too. No movie or photo file is touched.
          </p>
        )}

        <footer>
          {removable && (
            <button
              type="button"
              className="usersettings-delete"
              disabled={busy}
              onClick={() =>
                confirming
                  ? run(() => deleteUser(account.id), `${account.displayName} was deleted.`)
                  : setConfirming(true)
              }
            >
              {confirming ? "Yes, delete" : "Delete user"}
            </button>
          )}
          <button type="button" className="usersettings-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="usersettings-primary" disabled={busy}>
            {busy && <LoaderCircle className="usersettings-spinner" size={16} aria-hidden="true" />}
            {account ? "Save" : "Add user"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}

export default function UserSettings() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    try {
      const [users, movies, photos] = await Promise.all([
        getUsers(),
        getAllCollections(),
        getPhotoCollections(),
      ]);
      setData({
        users,
        movies: movies.map((item) => ({ id: String(item.id), name: item.title })),
        photos: photos.map((item) => ({ id: String(item.id), name: item.name })),
      });
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  // Again when your own photo changes from the account menu.
  useEffect(() => {
    const first = window.setTimeout(load, 0);
    return () => window.clearTimeout(first);
  }, [load, user.avatar]);

  if (!data) {
    return failed ? (
      <div className="usersettings-state" role="alert">
        <p>Users are temporarily unavailable.</p>
        <button type="button" className="settings-retry-button" onClick={load}>
          Try again
        </button>
      </div>
    ) : (
      <div className="settings-loading" role="status">
        <span className="settings-loading-spinner" />
        <span>Loading users...</span>
      </div>
    );
  }

  return (
    <div className="usersettings">
      <ul>
        {data.users.map((account) => (
          <li key={account.id}>
            <button type="button" onClick={() => setEditing({ account })}>
              <Avatar name={account.displayName} src={account.avatar} />
              <span className="usersettings-who">
                <strong>
                  {account.displayName}
                  {account.id === user.id && <em>You</em>}
                  {!account.enabled && <em className="is-off">Disabled</em>}
                </strong>
                <small>
                  {account.username} · {account.role === "ADMIN" ? "Administrator" : "Member"} ·{" "}
                  {describe(account)}
                </small>
              </span>
              <span className="usersettings-edit">Manage</span>
            </button>
          </li>
        ))}
      </ul>

      <button type="button" className="usersettings-add" onClick={() => setEditing({})}>
        <Plus size={17} strokeWidth={1.6} aria-hidden="true" />
        Add user
      </button>

      {editing && (
        <UserDialog
          account={editing.account}
          movies={data.movies}
          photos={data.photos}
          onClose={() => setEditing(null)}
          onSaved={load}
        />
      )}
    </div>
  );
}
