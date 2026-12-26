import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { ArrowLeft, ChevronRight, ImageOff, Play, RotateCw } from "lucide-react";
import PhotoCard from "../../components/PhotoCard/PhotoCard";
import PhotoHero from "../../components/PhotoHero/PhotoHero";
import PhotoAlbumLabels from "../../components/PhotoAlbumLabels/PhotoAlbumLabels";
import PhotoAlbumTags from "../../components/PhotoAlbumTags/PhotoAlbumTags";
import PhotoNewActors from "../../components/PhotoNewActors/PhotoNewActors";
import PhotoEmpty from "../../components/PhotoEmpty/PhotoEmpty";
import PhotoLoader from "../../components/PhotoLoader/PhotoLoader";
import PhotoViewer from "../../components/PhotoViewer/PhotoViewer";
import { savePhotoPrefs } from "../../service/photoPrefs";
import PhotoSlideshow from "../../components/PhotoSlideshow/PhotoSlideshow";
import {
  getPhotoBrowse,
  getPhotoImages,
  photoImageUrl,
} from "../../service/photoApi";
import { enterScreenFullscreen } from "../../service/fullscreen";
import { pluralize } from "../../service/photoFormat";
import "../../components/PhotoShared/PhotoShared.css";
import PhotoFavoriteButton from "../../components/PhotoFavoriteButton/PhotoFavoriteButton";
import "./PhotoAlbumPage.css";

const PAGE_SIZE = 60;
const GAP = 4;
const DENSITIES = [
  { id: "small", label: "Small", height: 130 },
  { id: "medium", label: "Medium", height: 200 },
  { id: "large", label: "Large", height: 290 },
];

function loadDensity() {
  try {
    const saved = window.localStorage.getItem("cinebox.photoDensity");
    return DENSITIES.some((item) => item.id === saved) ? saved : "medium";
  } catch {
    return "medium";
  }
}

/** Packs photos into rows of equal height that fill the full width. */
function buildRows(images, width, targetHeight) {
  const rows = [];
  let current = [];
  let ratioSum = 0;

  const flush = (stretch) => {
    if (current.length === 0) return;

    const gaps = GAP * (current.length - 1);
    const height = stretch
      ? Math.min((width - gaps) / ratioSum, targetHeight * 1.6)
      : targetHeight;

    rows.push({ height, items: current });
    current = [];
    ratioSum = 0;
  };

  for (const image of images) {
    const ratio =
      image.width > 0 && image.height > 0 ? image.width / image.height : 1.5;

    current.push({ image, ratio });
    ratioSum += ratio;

    const gaps = GAP * (current.length - 1);

    if ((width - gaps) / ratioSum <= targetHeight) flush(true);
  }

  flush(false);

  return rows;
}

function Thumb({ src, name, onClick, style, favorite }) {
  const [failed, setFailed] = useState(false);

  return (
    <span className="photoalbum-tile" style={style}>
    <button
      type="button"
      className="photoalbum-photo"
      style={{ width: "100%" }}
      onClick={onClick}
      aria-label={`Open ${name}`}
    >
      {failed ? (
        <span className="photoalbum-photo-missing" aria-hidden="true">
          <ImageOff size={20} strokeWidth={1.4} />
        </span>
      ) : (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
        />
      )}
    </button>
    <PhotoFavoriteButton item={favorite} name={name} />
    </span>
  );
}

function AlbumContent({ collectionId, path, autoPlay }) {
  // Kept in state: the router state is cleared once it has been used.
  const [requested] = useState(autoPlay);
  const navigate = useNavigate();

  const [album, setAlbum] = useState(null);
  // Bumped after tagging, so the names under the title are read again.
  const [labelsVersion, setLabelsVersion] = useState(0);
  const [images, setImages] = useState([]);
  const [nextPage, setNextPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [errorStatus, setErrorStatus] = useState(0);
  const [density, setDensity] = useState(loadDensity);
  const [viewerIndex, setViewerIndex] = useState(null);
  // Set when Knox asked for a slideshow: it starts as soon as the photos arrive.
  const [slideshowIndex, setSlideshowIndex] = useState(autoPlay ? 0 : null);
  const [width, setWidth] = useState(0);

  // Used once: a reload or the back button must not start the slideshow again.
  useEffect(() => {
    if (autoPlay) {
      window.history.replaceState({ ...window.history.state, usr: null }, "");
    }
  }, [autoPlay]);

  // An album opened from Favourites leads back there, in its folders too.
  const { state: locationState } = useLocation();
  const fromFavorites = locationState?.from?.type === "favorites";
  const keptState = fromFavorites ? { from: { type: "favorites" } } : undefined;
  const homePath = fromFavorites ? "/favorites" : "/";
  const homeName = fromFavorites ? "Favourites" : "Collections";

  const gridRef = useRef(null);
  const sentinelRef = useRef(null);
  const loadingMoreRef = useRef(false);

  // Load the album and its first page of photos whenever the folder changes.
  useEffect(() => {
    const controller = new AbortController();

    Promise.all([
      getPhotoBrowse(collectionId, path, controller.signal),
      getPhotoImages(collectionId, path, 0, PAGE_SIZE, controller.signal),
    ])
      .then(([albumData, imageData]) => {
        setAlbum(albumData);
        setImages(imageData.images);
        setHasMore(imageData.hasNext);
        setNextPage(1);
        setLoading(false);
      })
      .catch((err) => {
        if (err.name === "AbortError") return;
        setError(err.message);
        setErrorStatus(err.status || 0);
        setLoading(false);
      });

    return () => controller.abort();
  }, [collectionId, path]);

  // The server answers from its last count and recounts in the background, so ask once more a
  // moment later to pick up anything that changed in the folders.
  useEffect(() => {
    const controller = new AbortController();
    const again = window.setTimeout(() => {
      getPhotoBrowse(collectionId, path, controller.signal)
        .then((fresh) => setAlbum((current) => (current ? fresh : current)))
        .catch(() => {});
    }, 4000);

    return () => {
      window.clearTimeout(again);
      controller.abort();
    };
  }, [collectionId, path]);

  // A collection that is not there (removed, or its folder cannot be reached) is never
  // mentioned: the link just leads home.
  const missing = errorStatus === 404 && error === "Collection not found";
  useEffect(() => {
    if (missing) navigate("/", { replace: true });
  }, [missing, navigate]);

  const loadMore = useCallback(async () => {
    if (loadingMoreRef.current || !hasMore) return;

    loadingMoreRef.current = true;
    setLoadingMore(true);

    try {
      const data = await getPhotoImages(collectionId, path, nextPage, PAGE_SIZE);

      setImages((current) => [...current, ...data.images]);
      setHasMore(data.hasNext);
      setNextPage((current) => current + 1);
    } catch (err) {
      setError(err.message);
      setHasMore(false);
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [collectionId, path, nextPage, hasMore]);

  // Infinite scroll.
  useEffect(() => {
    const sentinel = sentinelRef.current;

    if (!sentinel || !hasMore) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) loadMore();
      },
      { rootMargin: "900px 0px" },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loadMore, images.length]);

  // Track the grid width so rows can fill it exactly.
  useLayoutEffect(() => {
    const element = gridRef.current;

    if (!element) return undefined;

    const update = () => setWidth(Math.floor(element.clientWidth));

    update();

    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [loading, album]);

  const changeDensity = (id) => {
    setDensity(id);

    try {
      window.localStorage.setItem("cinebox.photoDensity", id);
    } catch {
      // Storage may be unavailable; the choice then lasts for this visit only.
    }

    savePhotoPrefs({ density: id }).catch(() => {});
  };

  const openFolder = (albumPath) =>
    navigate(`/photos/${collectionId}?path=${encodeURIComponent(albumPath)}`, {
      state: keptState,
    });

  const target = DENSITIES.find((item) => item.id === density).height;
  // Narrow screens get smaller rows so two or three photos still fit side by side.
  const effectiveTarget =
    width > 0 && width < 520 ? Math.round(target * 0.62) : target;
  const rows = width > 0 ? buildRows(images, width, effectiveTarget) : [];
  const indexOf = new Map(images.map((image, index) => [image.id, index]));

  const crumbs = album?.breadcrumb || [];
  const atRoot = crumbs.length === 0;
  // Photos in this folder plus those directly in each album, the same way the cards count.
  const photoTotal = album
    ? album.photoCount +
      album.albums.reduce((sum, child) => sum + child.photoCount, 0)
    : 0;

  const breadcrumb = (
    <nav className="photoalbum-crumbs" aria-label="Breadcrumb">
      <Link to={homePath}>{homeName}</Link>
      {/* From Favourites an album is named without its collection. */}
      {!(fromFavorites && (loading || crumbs.length > 0)) && (
        <>
          {(album || loading) && (
            <ChevronRight size={14} aria-hidden="true" />
          )}
          {!album && !loading ? null : crumbs.length === 0 ? (
            <span aria-current="page" title={album?.collectionName}>
              {album?.collectionName || "..."}
            </span>
          ) : (
            <Link
              to={`/photos/${collectionId}`}
              state={keptState}
              title={album?.collectionName}
            >
              {album?.collectionName || "..."}
            </Link>
          )}
        </>
      )}
      {crumbs.map((crumb, index) => (
        <span className="photoalbum-crumb" key={crumb.path}>
          <ChevronRight size={14} aria-hidden="true" />
          {index === crumbs.length - 1 ? (
            <span aria-current="page" title={crumb.name}>
              {crumb.name}
            </span>
          ) : (
            <Link
              to={`/photos/${collectionId}?path=${encodeURIComponent(crumb.path)}`}
              state={keptState}
              title={crumb.name}
            >
              {crumb.name}
            </Link>
          )}
        </span>
      ))}
    </nav>
  );

  const heroStats =
    album &&
    [
      album.albums.length > 0 &&
        pluralize(album.albums.length, atRoot ? "album" : "folder"),
      photoTotal > 0 && pluralize(photoTotal, "photo"),
    ]
      .filter(Boolean)
      .join(" · ");

  return (
    <div className="photos-page">
      <main className="photos-content">
        <PhotoHero
          crumbs={breadcrumb}
          loading={loading}
          eyebrow={atRoot ? "PHOTO COLLECTION" : "ALBUM"}
          title={album?.name}
          stats={heroStats}
          description={atRoot ? album?.collectionDescription : ""}
          covers={album?.covers}
          details={
            album && album.photoCount > 0 ? (
              <PhotoAlbumLabels
                collectionId={collectionId}
                path={path}
                version={labelsVersion}
              />
            ) : null
          }
        >
          {album && album.photoCount > 0 && (
            <button
              type="button"
              className="app-level-button"
              onClick={() => {
                enterScreenFullscreen();
                setSlideshowIndex(0);
              }}
            >
              <Play size={16} aria-hidden="true" />
              Slideshow
            </button>
          )}
          {album && (
            <PhotoFavoriteButton
              variant="pill"
              item={{ collectionId, path }}
              name={album.name}
            />
          )}
          {album && (
            <PhotoAlbumTags
              collectionId={collectionId}
              path={path}
              hasPhotos={album.photoCount > 0}
              atRoot={atRoot}
              onChanged={() => setLabelsVersion((v) => v + 1)}
            />
          )}
        </PhotoHero>

        {loading && <PhotoLoader variant="grid" label="Loading album" />}

        {!loading && error && !album && !missing && (
          <PhotoEmpty
            tone="error"
            title={
              errorStatus === 404
                ? "This folder isn't available"
                : errorStatus
                  ? "Something went wrong"
                  : "Can't reach CineBox"
            }
            text={
              errorStatus === 404
                ? "It may have been moved, renamed or disconnected, such as an unplugged drive. Your photos are safe; reconnect the folder and try again."
                : errorStatus
                  ? error
                  : "Check that CineBox is running, then try again."
            }
          >
            <button
              type="button"
              className="app-level-button"
              onClick={() => window.location.reload()}
            >
              <RotateCw size={16} aria-hidden="true" />
              Try again
            </button>
            <button
              type="button"
              className="photos-secondary-button"
              onClick={() => navigate(homePath)}
            >
              <ArrowLeft size={16} aria-hidden="true" />
              {fromFavorites ? "Back to Favourites" : "Back to collections"}
            </button>
          </PhotoEmpty>
        )}

        {album && (
          <>
            {atRoot && <PhotoNewActors collectionId={collectionId} />}

            {album.albums.length > 0 && (
              <section
                aria-label={atRoot ? "Albums" : "Folders"}
                className="photoalbum-albums"
              >
                <div className="photoalbum-toolbar">
                  <span className="photoalbum-eyebrow">
                    {atRoot ? "ALBUMS" : "FOLDERS"}
                  </span>
                  <span className="photoalbum-count">
                    <strong>{album.albums.length}</strong>
                    {album.albums.length === 1
                      ? atRoot ? " album" : " folder"
                      : atRoot ? " albums" : " folders"}
                  </span>
                </div>
                <div className="photos-grid">
                  {album.albums.map((child, index) => (
                    <PhotoCard
                      key={child.path}
                      index={index}
                      title={child.name}
                      subtitle={
                        [
                          child.subAlbumCount > 0 &&
                            pluralize(child.subAlbumCount, "folder"),
                          child.photoCount > 0 &&
                            pluralize(child.photoCount, "photo"),
                        ]
                          .filter(Boolean)
                          .join(", ") || "No photos yet"
                      }
                      covers={child.covers}
                      favorite={{ collectionId, path: child.path }}
                      onOpen={() => openFolder(child.path)}
                    />
                  ))}
                </div>
              </section>
            )}

            {album.photoCount > 0 && (
              <div className="photoalbum-toolbar">
                <span className="photoalbum-eyebrow">PHOTOS</span>

                <div className="photoalbum-toolbar-end">
                  <div
                    className="photoalbum-density"
                    role="group"
                    aria-label="Photo size"
                  >
                    {DENSITIES.map((item) => (
                      <button
                        type="button"
                        key={item.id}
                        className={density === item.id ? "is-active" : ""}
                        aria-pressed={density === item.id}
                        onClick={() => changeDensity(item.id)}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  <span className="photoalbum-count">
                    <strong>{album.photoCount.toLocaleString()}</strong>
                    {album.photoCount === 1 ? " photo" : " photos"}
                  </span>
                </div>
              </div>
            )}

            <div className="photoalbum-grid" ref={gridRef}>
              {rows.map((row, rowIndex) => (
                <div
                  className="photoalbum-row"
                  key={rowIndex}
                  style={{ height: `${row.height}px` }}
                >
                  {row.items.map(({ image, ratio }) => (
                    <Thumb
                      key={image.id}
                      name={image.name}
                      favorite={{ collectionId, path, imageId: image.id }}
                      src={photoImageUrl(
                        collectionId,
                        path,
                        image.id,
                        row.height > 200 ? 640 : 320,
                      )}
                      style={{ width: `${row.height * ratio}px` }}
                      onClick={() => setViewerIndex(indexOf.get(image.id))}
                    />
                  ))}
                </div>
              ))}
            </div>

            {hasMore && (
              <div className="photoalbum-more" ref={sentinelRef}>
                {loadingMore && (
                  <PhotoLoader variant="more" label="Loading more" />
                )}
              </div>
            )}

            {error && images.length > 0 && (
              <p className="photos-dialog-error" role="alert">
                {error}
              </p>
            )}

            {album.photoCount === 0 && album.albums.length === 0 && (
              <PhotoEmpty
                title={atRoot ? "No albums yet" : "Nothing to show here yet"}
                text={
                  atRoot
                    ? "Put photo folders inside this collection's folder and they appear here as albums, no sync needed."
                    : "This folder has no photos right now. Add some and they appear here the next time you open it."
                }
                showFormats={!atRoot}
              >
                <button
                  type="button"
                  className="photos-secondary-button"
                  onClick={() =>
                    atRoot || crumbs.length === 1
                      ? navigate(atRoot ? homePath : `/photos/${collectionId}`, {
                          state: keptState,
                        })
                      : openFolder(crumbs[crumbs.length - 2].path)
                  }
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                  {atRoot
                    ? fromFavorites
                      ? "Back to Favourites"
                      : "Back to collections"
                    : `Back to ${crumbs.length === 1 ? album.collectionName : crumbs[crumbs.length - 2].name}`}
                </button>
              </PhotoEmpty>
            )}
          </>
        )}
      </main>

      {viewerIndex !== null && images[viewerIndex] && (
        <PhotoViewer
          albumId={collectionId}
          path={path}
          images={images}
          index={viewerIndex}
          total={album?.photoCount ?? images.length}
          hasMore={hasMore}
          onNeedMore={loadMore}
          onIndexChange={setViewerIndex}
          onSlideshow={(index) => {
            enterScreenFullscreen();
            setViewerIndex(null);
            setSlideshowIndex(index);
          }}
          onClose={() => setViewerIndex(null)}
        />
      )}

      {slideshowIndex !== null && images.length > 0 && (
        <PhotoSlideshow
          albumId={collectionId}
          path={path}
          images={images}
          initialMusic={requested?.music}
          initialSeconds={requested?.seconds}
          startIndex={Math.min(slideshowIndex, images.length - 1)}
          hasMore={hasMore}
          onNeedMore={loadMore}
          onClose={() => setSlideshowIndex(null)}
        />
      )}
    </div>
  );
}

// A new folder gets a fresh page, so every piece of state starts clean.
function PhotoAlbumPage() {
  const { collectionId } = useParams();
  const [searchParams] = useSearchParams();
  const path = searchParams.get("path") || "";
  const location = useLocation();
  const autoPlay = location.state?.slideshow || null;

  return (
    <AlbumContent
      // A slideshow request starts fresh even when this album is already open.
      key={`${collectionId}|${path}|${autoPlay ? location.key : ""}`}
      autoPlay={autoPlay}
      collectionId={collectionId}
      path={path}
    />
  );
}

export default PhotoAlbumPage;
