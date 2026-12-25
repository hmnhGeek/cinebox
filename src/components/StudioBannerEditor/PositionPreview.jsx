import { useRef, useState } from "react";
import { Move } from "lucide-react";

const ARROWS = {
  ArrowLeft: ["x", -1],
  ArrowRight: ["x", 1],
  ArrowUp: ["y", -1],
  ArrowDown: ["y", 1],
};

const clamp = (value) => Math.min(100, Math.max(0, value));

/**
 * The banner's shape on this screen for a picture of the given shape. Follows
 * the hero rules in DiscoveryPage.css.
 */
function bannerFrameRatio(pictureRatio, width) {
  if (!width) return 24 / 11;

  const screen = window.innerWidth;
  if (pictureRatio > 1) {
    return Math.max(pictureRatio, width / (window.innerHeight * 0.8));
  }

  const [min, share, max] =
    screen <= 700
      ? [230, 0.66, 410]
      : screen <= 900
        ? [390, 0.54, 500]
        : [400, 0.46, 620];
  return width / Math.min(max, Math.max(min, screen * share));
}

/** A banner preview that is dragged, or moved with the arrow keys. */
function PositionPreview({ src, position, onChange, frameWidth, disabled }) {
  const [pictureRatio, setPictureRatio] = useState(24 / 11);
  const [broken, setBroken] = useState(false);
  const dragRef = useRef(null);

  const startDrag = (event) => {
    if (disabled || event.button !== 0) return;

    const image = event.currentTarget.querySelector("img");
    if (!image?.naturalWidth || !image.naturalHeight) return;

    // How far the picture overflows the frame is how far it can travel.
    const width = image.clientWidth;
    const height = image.clientHeight;
    const scale = Math.max(
      width / image.naturalWidth,
      height / image.naturalHeight,
    );

    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      from: position,
      spareX: image.naturalWidth * scale - width,
      spareY: image.naturalHeight * scale - height,
    };
  };

  const drag = (event) => {
    const start = dragRef.current;
    if (!start) return;

    // Dragging the picture right reveals more of its left side.
    const shift = (from, distance, spare) =>
      spare > 0.5 ? clamp(from - (distance / spare) * 100) : from;

    onChange({
      x: shift(start.from.x, event.clientX - start.startX, start.spareX),
      y: shift(start.from.y, event.clientY - start.startY, start.spareY),
    });
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  const nudge = (event) => {
    const arrow = ARROWS[event.key];
    if (!arrow || disabled) return;

    event.preventDefault();
    const [axis, direction] = arrow;
    const step = direction * (event.shiftKey ? 10 : 2);
    onChange({ ...position, [axis]: clamp(position[axis] + step) });
  };

  return (
    <div
      className="studio-editor-preview studio-editor-preview-movable"
      style={{ aspectRatio: bannerFrameRatio(pictureRatio, frameWidth) }}
      role="group"
      tabIndex={disabled ? -1 : 0}
      aria-label="Banner position. Drag the picture or use the arrow keys."
      onPointerDown={startDrag}
      onPointerMove={drag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onKeyDown={nudge}
    >
      {broken ? (
        <span className="studio-editor-placeholder" role="status">
          This picture can&rsquo;t be shown.
        </span>
      ) : (
        <>
          <img
            src={src}
            alt="Banner preview"
            draggable={false}
            onLoad={({ currentTarget: image }) =>
              setPictureRatio(image.naturalWidth / image.naturalHeight)
            }
            onError={() => setBroken(true)}
            style={{ objectPosition: `${position.x}% ${position.y}%` }}
          />
          <span className="studio-editor-preview-hint" aria-hidden="true">
            <Move size={14} strokeWidth={1.6} />
            Drag to reposition
          </span>
        </>
      )}
    </div>
  );
}

export default PositionPreview;
