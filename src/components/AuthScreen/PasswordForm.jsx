import { useState } from "react";
import { LoaderCircle } from "lucide-react";

/* Used on the first-sign-in screen and in the "Change password" dialog. */
export default function PasswordForm({ currentLabel, onSubmit, onDone }) {
  const [currentPassword, setCurrent] = useState("");
  const [newPassword, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    if (newPassword !== again) {
      setError("The two new passwords are different.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await onSubmit({ currentPassword, newPassword });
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
        <span>{currentLabel}</span>
        <input
          type="password"
          value={currentPassword}
          onChange={(event) => setCurrent(event.target.value)}
          autoComplete="current-password"
          autoFocus
          required
        />
      </label>
      <label className="auth-field">
        <span>New password</span>
        <input
          type="password"
          value={newPassword}
          onChange={(event) => setNext(event.target.value)}
          autoComplete="new-password"
          minLength={10}
          required
        />
        <small>At least 10 characters.</small>
      </label>
      <label className="auth-field">
        <span>New password again</span>
        <input
          type="password"
          value={again}
          onChange={(event) => setAgain(event.target.value)}
          autoComplete="new-password"
          required
        />
      </label>
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="auth-submit" disabled={busy}>
        {busy && <LoaderCircle className="auth-spinner" size={17} aria-hidden="true" />}
        Save password
      </button>
    </form>
  );
}
