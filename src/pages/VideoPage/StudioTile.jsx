import { useEffect, useState } from "react";
import exploreApi from "../../service/exploreApi";
import studioBannerApi from "../../service/studioBannerApi";

/** The studio's backdrop first, then its thumbnail, then stills from its films. */
function StudioTile({ id, name, onOpen }) {
  const [art, setArt] = useState(null);

  useEffect(() => {
    if (!id) return undefined;
    const controller = new AbortController();
    const { signal } = controller;

    const load = async () => {
      // A studio whose artwork cannot be read still gets the stills.
      const studio = await studioBannerApi
        .getStudio(id, { signal })
        .catch(() => null);
      const x = studio?.bannerPositionX;
      const y = studio?.bannerPositionY;

      if (studio?.bannerUrl) {
        return [
          {
            url: studio.bannerUrl,
            position: x != null ? `${x}% ${y}%` : "center",
          },
        ];
      }
      if (studio?.thumbnailUrl) return [{ url: studio.thumbnailUrl }];

      const stills = await exploreApi.getStudioStills(id, { signal });
      return stills.map((url) => ({ url }));
    };

    load().then(
      (pictures) => {
        if (!signal.aborted) setArt(pictures);
      },
      // The name alone still makes a good tile.
      () => {},
    );

    return () => controller.abort();
  }, [id]);

  return (
    <button
      type="button"
      className="studio-tile"
      onClick={onOpen}
      disabled={!id}
      aria-label={id ? `Explore movies from ${name}` : undefined}
    >
      {art?.length > 0 && (
        <i className="studio-art" aria-hidden="true">
          {art.map((picture) => (
            <img
              key={picture.url}
              src={picture.url}
              alt=""
              style={{ objectPosition: picture.position }}
              onError={(event) => {
                event.currentTarget.style.visibility = "hidden";
              }}
            />
          ))}
        </i>
      )}
      <span>{name}</span>
    </button>
  );
}

export default StudioTile;
