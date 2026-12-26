import ScrollRail from "../ScrollRail/ScrollRail";
import Poster from "./Poster";
import "./PosterRail.css";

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
