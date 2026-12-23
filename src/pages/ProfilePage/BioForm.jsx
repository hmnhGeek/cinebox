import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import { changeBio } from "../../service/authApi";

const WORDS = 60;

/* A few words about yourself. Saving it empty removes it. */
export default function BioForm({ current, onDone, onCancel }) {
  const [bio, setBio] = useState(current ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const words = bio.trim() ? bio.trim().split(/\s+/).length : 0;
  const tooLong = words > WORDS;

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
          maxLength={600}
          aria-invalid={tooLong}
          rows={5}
          autoFocus
        />
        <small className={tooLong ? "profile-bio-over" : ""} role="status">
          {words} of {WORDS} words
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
        <button type="submit" className="profile-bio-save" disabled={busy || tooLong}>
          {busy && <LoaderCircle className="auth-spinner" size={17} aria-hidden="true" />}
          Save bio
        </button>
      </footer>
    </form>
  );
}
