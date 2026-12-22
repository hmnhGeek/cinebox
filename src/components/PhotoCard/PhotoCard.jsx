import PhotoCovers from "../PhotoCovers/PhotoCovers";
import "../PhotoShared/PhotoShared.css";
import PhotoFavoriteButton from "../PhotoFavoriteButton/PhotoFavoriteButton";
import "./PhotoCard.css";

/** An album card: a cover collage with a caption. */
function PhotoCard({
  title,
  subtitle,
  covers,
  available = true,
  unavailableText = "Folder not found",
  index = 0,
  onOpen,
  favorite,
}) {
  return (
    <article
      className="photocard"
      style={{ "--photocard-delay": `${Math.min(index, 8) * 50}ms` }}
    >
      <button
        type="button"
        className="photocard-open"
        onClick={onOpen}
        aria-label={`Open ${title}`}
        disabled={!available}
      >
        {available ? (
          <PhotoCovers covers={covers} />
        ) : (
          <div className="photocard-missing">{unavailableText}</div>
        )}

        <span className="photocard-caption">
          <strong title={title}>{title}</strong>
          <span>{subtitle}</span>
        </span>
      </button>

      {favorite && <PhotoFavoriteButton item={favorite} name={title} />}
    </article>
  );
}

export default PhotoCard;
