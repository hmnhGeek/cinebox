import { useRef, useState } from "react";
import { Image } from "lucide-react";
import CineDialog from "../CineDialog/CineDialog";
import { chooseThumbnail } from "../../service/videoDetailsApi";
import cineToast from "../CineToast/CineToast";
import "./ThumbnailDialog.css";

/** Pause anywhere in the video and use that frame as its thumbnail. */
function ThumbnailDialog({ videoUrl, mediaItemId, onClose, onSaved }) {
  const videoRef = useRef(null);
  const [failed, setFailed] = useState(false);

  const save = async (seconds) => {
    await chooseThumbnail(mediaItemId, seconds);
    cineToast.success(
      seconds === null ? "Thumbnail is automatic again." : "Thumbnail saved.",
    );
    onSaved();
    onClose();
  };

  return (
    <CineDialog
      icon={Image}
      title="Choose thumbnail"
      note="Pause on the moment you want. A picture of the same name beside the video still comes first."
      submitLabel="Use this frame"
      submitDisabled={failed}
      extra={{ label: "Use automatic picture", onClick: () => save(null) }}
      onSubmit={() => save(videoRef.current?.currentTime || 0)}
      onClose={onClose}
    >
      {failed ? (
        <p className="thumbnaildialog-error" role="alert">
          This video can't be played in the browser, so a frame can't be picked here.
        </p>
      ) : (
        <video
          ref={videoRef}
          className="thumbnaildialog-video"
          src={videoUrl}
          controls
          muted
          playsInline
          preload="metadata"
          onError={() => setFailed(true)}
        />
      )}
    </CineDialog>
  );
}

export default ThumbnailDialog;
