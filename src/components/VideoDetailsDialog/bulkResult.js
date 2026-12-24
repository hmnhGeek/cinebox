import cineToast from "../CineToast/CineToast";

/**
 * Says what a change to several movies did. The ones already as asked were left alone, so the
 * message counts them apart.
 */
export function announceTagChange(result, adding) {
  const { updated = 0, unchanged = 0, nfoFailed = 0 } = result || {};
  const movies = (count) => `${count} ${count === 1 ? "movie" : "movies"}`;
  const already = adding
    ? `${unchanged} already had ${unchanged === 1 ? "it" : "them"}`
    : `${unchanged} did not have ${unchanged === 1 ? "it" : "them"}`;

  if (!updated) {
    cineToast.info(
      adding
        ? "Nothing to change: the selected movies already have these tags."
        : "Nothing to change: the selected movies do not have these tags.",
    );
    return;
  }

  cineToast.success(
    `${adding ? "Tags added to" : "Tags removed from"} ${movies(updated)}.` +
      (unchanged ? ` ${already}, so ${unchanged === 1 ? "it was" : "they were"} left as before.` : ""),
  );

  if (nfoFailed) {
    cineToast.warning(
      `The change is saved, but ${nfoFailed === 1 ? "one NFO file" : `${nfoFailed} NFO files`} could not be updated. Check that the folder is available and writable.`,
    );
  }
}
