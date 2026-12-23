import { useState } from "react";
import "./Avatar.css";

/* A person's picture, or the first letter of their name. */
export default function Avatar({ name, src, size = 40 }) {
  const [broken, setBroken] = useState(null);

  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.4 }} aria-hidden="true">
      {src && broken !== src ? (
        <img src={src} alt="" onError={() => setBroken(src)} />
      ) : (
        [...(name || "?")][0]?.toUpperCase()
      )}
    </span>
  );
}
