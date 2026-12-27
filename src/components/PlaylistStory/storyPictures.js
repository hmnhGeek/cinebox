/** Which pictures the story reader shows, and where. All of it is drawn afresh for each reading. */

// The most of each shape: landscapes across the column, portraits beside the words.
export const MOST = 12;
// A long paragraph is read in passages of about this many characters, so pictures can sit in it.
const PASSAGE = 280;

export const shuffled = (list) =>
  list
    .map((item) => [Math.random(), item])
    .sort((first, second) => first[0] - second[0])
    .map(([, item]) => item);

/** The story as passages of whole sentences. A short last piece stays with the one before it. */
export function toPassages(story) {
  return story
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .flatMap((paragraph) => {
      const passages = [];
      let passage = "";
      for (const sentence of paragraph.split(/(?<=[.!?\u2026]["'\u201d\u2019)]?)\s+/)) {
        passage = passage ? `${passage} ${sentence}` : sentence;
        if (passage.length >= PASSAGE) {
          passages.push(passage);
          passage = "";
        }
      }
      if (passage && passages.length && passage.length < PASSAGE / 2) {
        passages.push(`${passages.pop()} ${passage}`);
      } else if (passage) {
        passages.push(passage);
      }
      return passages;
    });
}

/**
 * Pictures set through the whole story, about as many landscapes as portraits: a portrait beside a
 * passage and a landscape after it, spread evenly when there are fewer pictures than passages. The
 * preferred pictures of each shape are used first and the others make up the number. No picture
 * appears twice.
 *
 * @returns a map from passage index to `{ beside, after }`.
 */
export function arrangePictures(passageCount, preferred, others) {
  // Taken from the end, so the preferred ones go last in the pool.
  const pool = [...shuffled(others), ...shuffled(preferred)];
  const unique = [...new Map(pool.map((picture) => [picture.src, picture])).values()];
  const placed = new Map();
  let side = Math.random() < 0.5 ? 0 : 1;

  const spread = (shapePool, slots, put) => {
    const count = Math.min(MOST, slots, shapePool.length);
    for (let n = 0; n < count; n += 1) {
      const at = Math.floor((n * slots) / count);
      if (!placed.has(at)) placed.set(at, {});
      put(placed.get(at), shapePool.pop());
    }
  };

  spread(
    unique.filter((picture) => !picture.wide),
    passageCount,
    (place, picture) => {
      place.beside = { ...picture, shape: side++ % 2 ? "left" : "right" };
    },
  );
  // None after the last passage: the opening picture already makes the numbers even.
  spread(
    unique.filter((picture) => picture.wide),
    Math.max(1, passageCount - 1),
    (place, picture) => {
      place.after = { ...picture, shape: "still" };
    },
  );

  return placed;
}
