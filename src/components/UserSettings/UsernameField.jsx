import { useEffect, useState } from "react";
import { isUsernameAvailable } from "../../service/authApi";

const VALID = /^[a-z0-9._-]{3,32}$/;

/*
 * A user name, checked against the others while it is typed. `current` is the name the account
 * has now, if it exists. `onTaken` says whether saving should be held back.
 */
export default function UsernameField({ value, onChange, userId, current, onTaken }) {
  const [answer, setAnswer] = useState({ name: "", available: false });
  const name = value.trim().toLowerCase();
  const askable = VALID.test(name) && name !== current;

  useEffect(() => {
    if (!askable) return undefined;
    let latest = true;
    const wait = setTimeout(() => {
      // If the check fails, saving still asks the server, which refuses a taken name.
      isUsernameAvailable(name, userId)
        .then(({ available }) => latest && setAnswer({ name, available }))
        .catch(() => {});
    }, 350);
    return () => {
      latest = false;
      clearTimeout(wait);
    };
  }, [name, askable, userId]);

  const answered = askable && answer.name === name;
  const taken = answered && !answer.available;

  useEffect(() => {
    onTaken(taken);
  }, [taken, onTaken]);

  let hint = "What they type to sign in: letters, numbers, dots, dashes, underscores.";
  if (answered) hint = taken ? `${name} is taken.` : `${name} is available.`;

  return (
    <label className="usersettings-field">
      <span>User name</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={32}
        required
      />
      <small className={answered ? (taken ? "is-taken" : "is-free") : ""} role="status">
        {hint}
      </small>
    </label>
  );
}
