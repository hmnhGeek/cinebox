import { useState } from "react";
import { Check, Copy, LoaderCircle } from "lucide-react";
import { confirmRecoveryCode, newRecoveryCode } from "../../service/authApi";

/*
 * Makes a recovery code and shows it once. Used after sign-in for an administrator who has none,
 * and from the account menu, where `askPassword` protects the code already saved.
 */
export default function RecoveryCode({ askPassword, onDone }) {
  const [currentPassword, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async (action) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const create = (event) => {
    event.preventDefault();
    run(async () => setCode((await newRecoveryCode({ currentPassword })).code));
  };

  const finish = (event) => {
    event.preventDefault();
    run(async () => {
      await confirmRecoveryCode();
      await onDone();
    });
  };

  const copy = () =>
    run(async () => {
      // Not available over plain HTTP on another device; the code can still be selected.
      if (!navigator.clipboard) throw new Error("Select the code and copy it.");
      await navigator.clipboard.writeText(code);
      setCopied(true);
    });

  const message = error && (
    <p className="auth-error" role="alert">
      {error}
    </p>
  );
  const spinner = busy && <LoaderCircle className="auth-spinner" size={17} aria-hidden="true" />;

  if (!code) {
    return (
      <form onSubmit={create}>
        {askPassword && (
          <label className="auth-field">
            <span>Current password</span>
            <input
              type="password"
              value={currentPassword}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              autoFocus
              required
            />
            <small>Your old code stops working as soon as the new one is shown.</small>
          </label>
        )}
        {message}
        <button type="submit" className="auth-submit" disabled={busy}>
          {spinner}
          Show my recovery code
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={finish}>
      <p className="auth-code" aria-label="Your recovery code">
        {code}
      </p>
      <button type="button" className="auth-link auth-copy" onClick={copy}>
        {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
        {copied ? "Copied" : "Copy code"}
      </button>
      <label className="auth-check">
        <input type="checkbox" checked={saved} onChange={(event) => setSaved(event.target.checked)} />
        <span>I have written it down somewhere safe</span>
      </label>
      {message}
      <button type="submit" className="auth-submit" disabled={busy || !saved}>
        {spinner}
        Done
      </button>
    </form>
  );
}
