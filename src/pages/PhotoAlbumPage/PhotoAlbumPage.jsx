import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ChevronRight, ImageOff, Play } from "lucide-react";
import PhotoCard from "../../components/PhotoCard/PhotoCard";
import PhotoViewer from "../../components/PhotoViewer/PhotoViewer";
import PhotoSlideshow from "../../components/PhotoSlideshow/PhotoSlideshow";
import {
  getPhotoBrowse,
  getPhotoImages,
  photoImageUrl,
} from "../../service/photoApi";
import { enterScreenFullscreen } from "../../service/fullscreen";
import { pluralize } from "../../service/photoFormat";
import "../PhotosPage/PhotosPage.css";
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

function Thumb({ src, name, onClick, style }) {
  const [failed, setFailed] = useState(false);

  return (
    <button
      type="button"
      className="photoalbum-photo"
      style={style}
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
  );
}

function AlbumContent({ collectionId, path }) {
  const navigate = useNavigate();

  const [album, setAlbum] = useState(null);
  const [images, setImages] = useState([]);
  const [nextPage, setNextPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [density, setDensity] = useState(loadDensity);
  const [viewerIndex, setViewerIndex] = useState(null);
  const [slideshowIndex, setSlideshowIndex] = useState(null);
  const [width, setWidth] = useState(0);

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
        setLoading(false);
      });

    return () => controller.abort();
  }, [collectionId, path]);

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
  };

  const openFolder = (albumPath) =>
    navigate(`/photos/${collectionId}?path=${encodeURIComponent(albumPath)}`);

  const target = DENSITIES.find((item) => item.id === density).height;
  // Narrow screens get smaller rows so two or three photos still fit side by side.
  const effectiveTarget =
    width > 0 && width < 520 ? Math.round(target * 0.62) : target;
  const rows = width > 0 ? buildRows(images, width, effectiveTarget) : [];
  const indexOf = new Map(images.map((image, index) => [image.id, index]));

  const crumbs = album?.breadcrumb || [];
  const atRoot = crumbs.length === 0;

  return (
    <div className="photos-page">
      <main className="photos-content">
        <nav className="photoalbum-crumbs" aria-label="Breadcrumb">
          <Link to="/photos">Photos</Link>
          <ChevronRight size={14} aria-hidden="true" />
          {crumbs.length === 0 ? (
            <span aria-current="page">{album?.collectionName || "..."}</span>
          ) : (
            <Link to={`/photos/${collectionId}`}>
              {album?.collectionName || "..."}
            </Link>
          )}
          {crumbs.map((crumb, index) => (
            <span className="photoalbum-crumb" key={crumb.path}>
              <ChevronRight size={14} aria-hidden="true" />
              {index === crumbs.length - 1 ? (
                <span aria-current="page">{crumb.name}</span>
              ) : (
                <Link
                  to={`/photos/${collectionId}?path=${encodeURIComponent(crumb.path)}`}
                >
                  {crumb.name}
                </Link>
              )}
            </span>
          ))}
        </nav>

        {loading && (
          <div className="photos-message" role="status">
            <span className="photos-loader" aria-hidden="true" />
            Loading album
          </div>
        )}

        {!loading && error && !album && (
          <div className="photos-message photos-error" role="alert">
            <span>{error}</span>
            <button
              type="button"
              className="photos-secondary-button"
              onClick={() => navigate("/photos")}
            >
              Back to Photos
            </button>
          </div>
        )}

        {album && (
          <>
            <header className="photos-heading">
              <div>
                {atRoot && <span className="photos-eyebrow">COLLECTION</span>}
                <h1>{album.name}</h1>
                <p className="photos-subtitle">
                  {[
                    album.albums.length > 0 &&
                      pluralize(album.albums.length, atRoot ? "album" : "folder"),
                    (album.photoCount > 0 || !atRoot) &&
                      pluralize(album.photoCount, "photo"),
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              </div>

              {album.photoCount > 0 && (
                <div className="photoalbum-actions">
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
                </div>
              )}
            </header>

            {album.albums.length > 0 && (
              <section
                aria-label={atRoot ? "Albums" : "Folders"}
                className="photoalbum-albums"
              >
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
                          .join(", ") || "Empty"
                      }
                      covers={child.covers}
                      onOpen={() => openFolder(child.path)}
                    />
                  ))}
                </div>
              </section>
            )}

            {album.photoCount > 0 && album.albums.length > 0 && (
              <h2 className="photoalbum-section-title">Photos</h2>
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
                  <span className="photos-loader" aria-label="Loading more" />
                )}
              </div>
            )}

            {error && images.length > 0 && (
              <p className="photos-dialog-error" role="alert">
                {error}
              </p>
            )}

            {album.photoCount === 0 && album.albums.length === 0 && (
              <section className="photos-empty">
                <h2>{atRoot ? "No albums yet" : "No photos here"}</h2>
                <p>
                  {atRoot
                    ? "Put photo folders inside this folder and they show up here as albums."
                    : "This folder has no JPG, PNG, WebP, GIF or BMP photos yet."}
                </p>
              </section>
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

  return (
    <AlbumContent
      key={`${collectionId}|${path}`}
      collectionId={collectionId}
      path={path}
    />
  );
}

export default PhotoAlbumPage;
