import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import "../AuthScreen/AuthScreen.css";
import "./UserMenu.css";

/* The modal used for account actions. */
export default function AccountDialog({ icon: Icon, title, description, className, onClose, children }) {
  const dialog = useRef(null);

  useEffect(() => {
    dialog.current.showModal();
  }, []);

  return (
    <dialog ref={dialog} className={className ? `user-menu-dialog ${className}` : "user-menu-dialog"} onClose={onClose} aria-labelledby="user-menu-title">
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
