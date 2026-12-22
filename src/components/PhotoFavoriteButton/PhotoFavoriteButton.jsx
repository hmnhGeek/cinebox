import { Gem } from "lucide-react";
import { togglePhotoFavorite, usePhotoFavorite } from "../../service/photoFavorites";
import "./PhotoFavoriteButton.css";

/** The Gem for an album or photo. `variant` is "overlay" (on artwork) or "pill". */
export default function PhotoFavoriteButton({ item, name, variant = "overlay", className = "" }) {
  const on = usePhotoFavorite(item);
  const label = on ? "Remove from Favourites" : "Add to Favourites";

  return (
    <button
      type="button"
      className={`photofav photofav--${variant}${on ? " is-on" : ""} ${className}`}
      aria-pressed={on}
      aria-label={`${label}: ${name}`}
      title={label}
      onClick={(event) => {
        event.stopPropagation();
        togglePhotoFavorite(item, name);
      }}
    >
      <Gem size={variant === "pill" ? 17 : 16} strokeWidth={1.6} aria-hidden="true" />
      {variant === "pill" && <span>{on ? "In Favourites" : "Add to Favourites"}</span>}
    </button>
  );
}
