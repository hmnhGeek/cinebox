/** Which pictures the story reader shows, and where. All of it is drawn afresh for each reading. */

const MOST = 20;
const FINALE = 6;

export const shuffled = (list) =>
  list
    .map((item) => [Math.random(), item])
    .sort((first, second) => first[0] - second[0])
    .map(([, item]) => item);

/**
 * A picture for every paragraph, never more than twenty, and up to six more gathered after the
 * story. Landscape pictures run across the column; portraits sit beside the words, left and right
 * in turn. No picture appears twice.
 *
 * @returns `placed`, a map from paragraph index to the picture that goes before it, and `finale`,
 * the pictures shown together after the last paragraph.
 */
export function arrangePictures(paragraphCount, pictures) {
  const placed = new Map();
  const pool = shuffled(pictures);
  const count = Math.min(MOST, paragraphCount, pool.length);
  let side = Math.random() < 0.5 ? 0 : 1;

  for (let at = 1; at <= count; at += 1) {
    const picture = pool.pop();
    const shape = picture.wide ? "still" : side++ % 2 ? "left" : "right";
    placed.set(at, { ...picture, shape });
  }

  return { placed, finale: pool.slice(0, FINALE) };
}
