import { useEffect, useState } from "react";
import VideoGrid from "../../components/videoGrid/VideoGrid";
import { getCollectionVideos } from "../../service/collectionApi";

const SHOWN = 4;

/** Other videos from the same folder, or from the collection for a top-level video. */
function MoreVideos({ collectionId, videoId, folder }) {
  const [videos, setVideos] = useState([]);

  useEffect(() => {
    let cancelled = false;

    getCollectionVideos(collectionId, {
      size: SHOWN + 1,
      sortBy: "lastModifiedAt",
      direction: "desc",
      folder: folder ? folder.replaceAll(" / ", "/") : undefined,
    }).then(
      (page) => {
        if (cancelled) return;
        setVideos(
          (page?.content || [])
            .filter((video) => video.id !== videoId)
            .slice(0, SHOWN),
        );
      },
      // The page is complete without this row.
      () => {},
    );

    return () => {
      cancelled = true;
    };
  }, [collectionId, videoId, folder]);

  if (videos.length === 0) return null;

  return (
    <div className="detail-section">
      <h2>{folder ? "More from this folder" : "More from this collection"}</h2>
      <VideoGrid videos={videos} collectionId={collectionId} />
    </div>
  );
}

export default MoreVideos;
