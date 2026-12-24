import { useRef, useState } from "react";
import PhotoDialog from "../PhotoDialog/PhotoDialog";
import { chooseThumbnail } from "../../service/videoDetailsApi";
import cineToast from "../CineToast/CineToast";
import "./ThumbnailDialog.css";

/** Pause anywhere in the video and use that frame as its thumbnail. */
function ThumbnailDialog({ videoUrl, mediaItemId, onClose, onSaved }) {
  const videoRef = useRef(null);
  const [failed, setFailed] = useState(false);
  const [resetting, setResetting] = useState(false);

  const save = async (seconds) => {
    await chooseThumbnail(mediaItemId, seconds);
    cineToast.success(
      seconds === null ? "Thumbnail is automatic again." : "Thumbnail saved.",
    );
    onSaved();
    onClose();
  };

  return (
    <PhotoDialog
      title="Choose thumbnail"
      note="Move to the moment you want, then use that frame. A picture of the same name beside the video still comes first."
      submitLabel="Use this frame"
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

      <button
        type="button"
        className="thumbnaildialog-reset"
        disabled={resetting}
        onClick={async () => {
          setResetting(true);
          try {
            await save(null);
          } catch (error) {
            cineToast.error(error.message);
            setResetting(false);
          }
        }}
      >
        Back to the automatic picture
      </button>
    </PhotoDialog>
  );
}

export default ThumbnailDialog;
