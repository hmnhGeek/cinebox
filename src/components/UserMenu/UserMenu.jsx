import { useEffect, useRef, useState } from "react";
import { Camera, KeyRound, LogOut, Trash2, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { changePassword, removeMyPicture, setMyPicture } from "../../service/authApi";
import Avatar from "../Avatar/Avatar";
import preparePicture from "../Avatar/preparePicture";
import PasswordForm from "../AuthScreen/PasswordForm";
import cineToast from "../CineToast/CineToast";
import "../AuthScreen/AuthScreen.css";
import "./UserMenu.css";

function PasswordDialog({ onClose }) {
  const dialog = useRef(null);

  useEffect(() => {
    dialog.current.showModal();
  }, []);

  return (
    <dialog ref={dialog} className="user-menu-dialog" onClose={onClose} aria-labelledby="user-menu-password">
      <header className="user-menu-heading">
        <div className="user-menu-icon" aria-hidden="true">
          <KeyRound size={21} />
        </div>
        <div>
          <h2 id="user-menu-password">Change password</h2>
          <p>Every other browser signed in to your account is signed out.</p>
        </div>
        <button type="button" className="user-menu-close" onClick={onClose} aria-label="Close">
          <X size={19} aria-hidden="true" />
        </button>
      </header>
      <PasswordForm
        currentLabel="Current password"
        onSubmit={changePassword}
        onDone={() => {
          cineToast.success("Your password was changed.");
          onClose();
        }}
      />
    </dialog>
  );
}

export default function UserMenu() {
  const { user, isAdmin, signOut, refresh } = useAuth();
  const [open, setOpen] = useState(false);
  const [changing, setChanging] = useState(false);
  const root = useRef(null);
  const trigger = useRef(null);
  const picker = useRef(null);
  const [busy, setBusy] = useState(false);

  const savePicture = async (action, done) => {
    setBusy(true);
    try {
      await action();
      await refresh();
      cineToast.success(done);
    } catch (err) {
      cineToast.error(err.message, { title: "Profile photo" });
    } finally {
      setBusy(false);
    }
  };

  const choosePicture = (event) => {
    const file = event.target.files[0];
    event.target.value = "";
    if (file) {
      savePicture(async () => setMyPicture(await preparePicture(file)), "Your photo was saved.");
    }
  };

  useEffect(() => {
    if (!open) return undefined;

    const onPointer = (event) => {
      if (!root.current.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current.focus();
      }
    };

    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="user-menu" ref={root}>
      <button
        type="button"
        ref={trigger}
        className="user-menu-trigger"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={`Account: ${user.displayName}`}
        title={user.displayName}
      >
        <Avatar name={user.displayName} src={user.avatar} size={38} />
      </button>

      {open && (
        <div className="user-menu-panel">
          <div className="user-menu-who">
            <Avatar name={user.displayName} src={user.avatar} size={48} />
            <div>
              <p className="user-menu-name">{user.displayName}</p>
              <p className="user-menu-role">{isAdmin ? "Administrator" : "Member"}</p>
            </div>
          </div>
          <input ref={picker} type="file" accept="image/*" onChange={choosePicture} hidden />
          <button type="button" disabled={busy} onClick={() => picker.current.click()}>
            <Camera size={16} strokeWidth={1.6} aria-hidden="true" />
            {user.avatar ? "Change photo" : "Add photo"}
          </button>
          {user.avatar && (
            <button type="button" disabled={busy} onClick={() => savePicture(removeMyPicture, "Your photo was removed.")}>
              <Trash2 size={16} strokeWidth={1.6} aria-hidden="true" />
              Remove photo
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setChanging(true);
            }}
          >
            <KeyRound size={16} strokeWidth={1.6} aria-hidden="true" />
            Change password
          </button>
          <button type="button" onClick={signOut}>
            <LogOut size={16} strokeWidth={1.6} aria-hidden="true" />
            Sign out
          </button>
        </div>
      )}

      {changing && <PasswordDialog onClose={() => setChanging(false)} />}
    </div>
  );
}
