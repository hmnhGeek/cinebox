import { useEffect, useRef, useState } from "react";
import { loadFrame } from "./frameQueue";

// Asked for only when the card comes near the screen.
export default function MomentFrame({ id }) {
  const box = useRef(null);
  const [picture, setPicture] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    let url = null;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        loadFrame(id, controller.signal)
          .then((blob) => {
            if (controller.signal.aborted) return;
            url = URL.createObjectURL(blob);
            setPicture(url);
          })
          // Without a picture the card still shows its time and plays.
          .catch(() => {});
      },
      { rootMargin: "200px" },
    );
    observer.observe(box.current);

    return () => {
      observer.disconnect();
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [id]);

  return (
    <span className="moments-frame" ref={box}>
      {picture && <img src={picture} alt="" />}
    </span>
  );
}
