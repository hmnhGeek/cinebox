// What each kind of collection supports. Screens ask here instead of comparing names, so a
// new kind is described in one place.
const COLLECTION_TYPES = {
  MOVIES: {
    one: "movie",
    many: "movies",
    // Films keep a poster, preview, gallery and editable metadata beside each title.
    filmFeatures: true,
  },
  VIDEOS: {
    one: "video",
    many: "videos",
    filmFeatures: false,
  },
};

export const collectionType = (collection) =>
  COLLECTION_TYPES[collection?.type] || COLLECTION_TYPES.MOVIES;

// A video's details carry the sub-folder it is in; a movie's do not.
export const isPlainVideo = (video) => typeof video?.folder === "string";
