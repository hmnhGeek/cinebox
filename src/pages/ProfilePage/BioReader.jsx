import { useState } from "react";
import { BookOpen } from "lucide-react";
import AccountDialog from "../../components/UserMenu/AccountDialog";
import "./BioReader.css";

/* A long bio, read in a large window beside its writer's picture. */
export default function BioReader({ name, handle, picture, bio, onEdit, onClose }) {
  const [broken, setBroken] = useState(null);

  return (
    <AccountDialog
      className="bioreader"
      icon={BookOpen}
      title="Your bio"
      description="Shown on your profile."
      onClose={onClose}
    >
      <div className="bioreader-body">
        <div className="bioreader-who">
          <div className="bioreader-portrait" aria-hidden="true">
            {picture && broken !== picture ? (
              <img src={picture} alt="" onError={() => setBroken(picture)} />
            ) : (
              <span>{[...(name || "?")][0]?.toUpperCase()}</span>
            )}
          </div>
          <p className="bioreader-name">{name}</p>
          <p className="bioreader-handle">@{handle}</p>
        </div>

        <div className="bioreader-text" tabIndex={0} role="region" aria-label="Your bio">
          {bio}
        </div>
      </div>

      <footer className="profile-bio-actions">
        <button type="button" onClick={onClose}>
          Close
        </button>
        <button type="button" className="profile-bio-save" onClick={onEdit}>
          Edit bio
        </button>
      </footer>
    </AccountDialog>
  );
}
