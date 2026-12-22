import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import { changePassword, login, setUpCineBox } from "../../service/authApi";
import PasswordForm from "./PasswordForm";
import logo from "../../assets/logo.png";
import "./AuthScreen.css";

function Field({ label, hint, ...input }) {
  return (
    <label className="auth-field">
      <span>{label}</span>
      <input {...input} />
      {hint && <small>{hint}</small>}
    </label>
  );
}

function Frame({ title, subtitle, children }) {
  return (
    <main className="auth-screen">
      <section className="auth-card" aria-labelledby="auth-title">
        <img className="auth-logo" src={logo} alt="CineBox" />
        <h1 id="auth-title">{title}</h1>
        {subtitle && <p className="auth-subtitle">{subtitle}</p>}
        {children}
      </section>
    </main>
  );
}

function useSubmit(action, onDone) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await action();
      await onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return { busy, error, submit };
}

function Submit({ busy, error, children }) {
  return (
    <>
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="auth-submit" disabled={busy}>
        {busy && <LoaderCircle className="auth-spinner" size={17} aria-hidden="true" />}
        {children}
      </button>
    </>
  );
}

function SignInForm({ onDone }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const { busy, error, submit } = useSubmit(
    () => login({ username, password, remember }),
    onDone,
  );

  return (
    <Frame title="Welcome back" subtitle="Sign in to your cinema.">
      <form onSubmit={submit}>
        <Field
          label="User name"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          autoComplete="username"
          autoCapitalize="none"
          autoFocus
          required
        />
        <Field
          label="Password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="current-password"
          required
        />
        <label className="auth-check">
          <input
            type="checkbox"
            checked={remember}
            onChange={(event) => setRemember(event.target.checked)}
          />
          <span>Keep me signed in for 30 days</span>
        </label>
        <Submit busy={busy} error={error}>
          Sign in
        </Submit>
      </form>
    </Frame>
  );
}

function SetupForm({ onDone }) {
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const { busy, error, submit } = useSubmit(async () => {
    if (password !== again) throw new Error("The two passwords are different.");
    await setUpCineBox({ username, displayName, password });
  }, onDone);

  return (
    <Frame
      title="Create your admin account"
      subtitle="This account manages CineBox and who can watch what. Anything you have already watched or favourited stays with it."
    >
      <form onSubmit={submit}>
        <Field
          label="Your name"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          autoComplete="name"
          maxLength={64}
          autoFocus
        />
        <Field
          label="User name"
          hint="3 to 32 letters, numbers, dots, dashes or underscores."
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          autoComplete="username"
          autoCapitalize="none"
          required
        />
        <Field
          label="Password"
          hint="At least 10 characters."
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="new-password"
          minLength={10}
          required
        />
        <Field
          label="Password again"
          type="password"
          value={again}
          onChange={(event) => setAgain(event.target.value)}
          autoComplete="new-password"
          required
        />
        <Submit busy={busy} error={error}>
          Create account
        </Submit>
      </form>
    </Frame>
  );
}

export default function AuthScreen({ status, failed, onDone, onSignOut }) {
  if (!status) {
    return (
      <Frame title={failed ? "CineBox can't be reached" : "Starting CineBox"}>
        {failed ? (
          <button type="button" className="auth-submit" onClick={onDone}>
            Try again
          </button>
        ) : (
          <p className="auth-subtitle" role="status">
            <LoaderCircle className="auth-spinner" size={22} aria-hidden="true" />
          </p>
        )}
      </Frame>
    );
  }

  if (status.setupNeeded) {
    return status.canSetUpHere ? (
      <SetupForm onDone={onDone} />
    ) : (
      <Frame
        title="Almost ready"
        subtitle="Finish setting up CineBox on the computer it runs on, then come back here."
      >
        <button type="button" className="auth-submit" onClick={onDone}>
          Check again
        </button>
      </Frame>
    );
  }

  if (status.user?.mustChangePassword) {
    return (
      <Frame
        title="Choose your password"
        subtitle="The one you were given works once. Pick your own to continue."
      >
        <PasswordForm
          currentLabel="Password you were given"
          onSubmit={changePassword}
          onDone={onDone}
        />
        <button type="button" className="auth-link" onClick={onSignOut}>
          Sign out
        </button>
      </Frame>
    );
  }

  return <SignInForm onDone={onDone} />;
}
