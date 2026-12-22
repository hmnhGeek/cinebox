import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Camera, KeyRound, LifeBuoy, LogOut, Settings, Trash2, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { changePassword, removeMyPicture, setMyPicture } from "../../service/authApi";
import Avatar from "../Avatar/Avatar";
import preparePicture from "../Avatar/preparePicture";
import PasswordForm from "../AuthScreen/PasswordForm";
import RecoveryCode from "../AuthScreen/RecoveryCode";
import cineToast from "../CineToast/CineToast";
import "../AuthScreen/AuthScreen.css";
import "./UserMenu.css";

function AccountDialog({ icon: Icon, title, description, onClose, children }) {
  const dialog = useRef(null);

  useEffect(() => {
    dialog.current.showModal();
  }, []);

  return (
    <dialog ref={dialog} className="user-menu-dialog" onClose={onClose} aria-labelledby="user-menu-title">
      <header className="user-menu-heading">
        <div className="user-menu-icon" aria-hidden="true">
          <Icon size={21} />
        </div>
        <div>
          <h2 id="user-menu-title">{title}</h2>
          <p>{description}</p>
        </div>
        <button type="button" className="user-menu-close" onClick={onClose} aria-label="Close">
          <X size={19} aria-hidden="true" />
        </button>
      </header>
      {children}
    </dialog>
  );
}

export default function UserMenu() {
  const { user, isAdmin, signOut, refresh } = useAuth();
  const [open, setOpen] = useState(false);
  const [dialog, setDialog] = useState(null);
  const closeDialog = () => setDialog(null);
  const root = useRef(null);
  const trigger = useRef(null);
  const picker = useRef(null);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const onSettings = useLocation().pathname.startsWith("/settings");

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
        className={`user-menu-trigger ${onSettings ? "is-active" : ""}`}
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
          <button
            type="button"
            className="user-menu-settings"
            aria-current={onSettings ? "page" : undefined}
            onClick={() => {
              setOpen(false);
              navigate("/settings");
            }}
          >
            <Settings size={16} strokeWidth={1.6} aria-hidden="true" />
            Settings
          </button>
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
              setDialog("password");
            }}
          >
            <KeyRound size={16} strokeWidth={1.6} aria-hidden="true" />
            Change password
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setDialog("recovery");
              }}
            >
              <LifeBuoy size={16} strokeWidth={1.6} aria-hidden="true" />
              New recovery code
            </button>
          )}
          <button type="button" onClick={signOut}>
            <LogOut size={16} strokeWidth={1.6} aria-hidden="true" />
            Sign out
          </button>
        </div>
      )}

      {dialog === "password" && (
        <AccountDialog
          icon={KeyRound}
          title="Change password"
          description="Every other browser signed in to your account is signed out."
          onClose={closeDialog}
        >
          <PasswordForm
            currentLabel="Current password"
            onSubmit={changePassword}
            onDone={() => {
              cineToast.success("Your password was changed.");
              closeDialog();
            }}
          />
        </AccountDialog>
      )}
      {dialog === "recovery" && (
        <AccountDialog
          icon={LifeBuoy}
          title="New recovery code"
          description="It replaces the one you saved before, and is shown only once."
          onClose={closeDialog}
        >
          <RecoveryCode
            askPassword
            onDone={() => {
              cineToast.success("Your new recovery code is saved.");
              closeDialog();
            }}
          />
        </AccountDialog>
      )}
    </div>
  );
}
