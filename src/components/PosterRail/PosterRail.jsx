import { useState } from "react";
import { Link } from "react-router-dom";
import { Film } from "lucide-react";
import ScrollRail from "../ScrollRail/ScrollRail";
import "./PosterRail.css";

function Poster({ item }) {
  const [broken, setBroken] = useState(false);

  return (
    <li>
      <Link className="posterrail-card" to={item.to} state={item.state}>
        <span className="posterrail-art">
          {broken ? (
            <span className="posterrail-placeholder" aria-hidden="true">
              <Film size={28} strokeWidth={1.4} />
            </span>
          ) : (
            <img
              src={item.imageUrl}
              alt=""
              loading="lazy"
              draggable="false"
              onError={() => setBroken(true)}
            />
          )}
        </span>
        <span className="posterrail-title">{item.title}</span>
        {item.meta && <span className="posterrail-meta">{item.meta}</span>}
      </Link>
    </li>
  );
}

/** A sideways row of posters. */
function PosterRail({ label, items }) {
  return (
    <ScrollRail label={label} className="posters">
      {items.map((item) => (
        <Poster item={item} key={item.id} />
      ))}
    </ScrollRail>
  );
}

export default PosterRail;
