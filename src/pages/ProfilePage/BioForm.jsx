import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import { changeBio } from "../../service/authApi";

const LIMIT = 6000;

/* Something about yourself. Saving it empty removes it. */
export default function BioForm({ current, onDone, onCancel }) {
  const [bio, setBio] = useState(current ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await changeBio(bio);
      await onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit}>
      <label className="auth-field">
        <span>Bio (optional)</span>
        <textarea
          className="profile-bio-input"
          value={bio}
          onChange={(event) => setBio(event.target.value)}
          maxLength={LIMIT}
          rows={8}
          autoFocus
        />
        <small>
          {bio.length.toLocaleString("en-US")} / {LIMIT.toLocaleString("en-US")} characters
        </small>
      </label>
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      <footer className="profile-bio-actions">
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="profile-bio-save" disabled={busy}>
          {busy && <LoaderCircle className="auth-spinner" size={17} aria-hidden="true" />}
          Save bio
        </button>
      </footer>
    </form>
  );
}
