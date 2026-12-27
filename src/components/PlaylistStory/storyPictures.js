/** Which pictures the story reader shows, and where. All of it is drawn afresh for each reading. */

const MOST = 12;

export const shuffled = (list) =>
  list
    .map((item) => [Math.random(), item])
    .sort((first, second) => first[0] - second[0])
    .map(([, item]) => item);

/**
 * A picture for about every other paragraph, never more than twelve. Posters and gallery pictures
 * take turns; without gallery pictures, posters take their place. No picture appears twice.
 *
 * @returns a map from paragraph index to the picture that goes before it. The index one past the
 * last paragraph means after the story, so even a one-paragraph story has a picture.
 */
export function arrangePictures(paragraphCount, posters, stills) {
  const placed = new Map();
  const count = Math.min(
    MOST,
    paragraphCount,
    Math.ceil(paragraphCount / 2) + 1,
    posters.length + stills.length,
  );
  if (count < 1) return placed;

  const posterPool = shuffled(posters);
  const stillPool = shuffled(stills);
  const gap = paragraphCount / count;
  let side = Math.random() < 0.5 ? 0 : 1;

  for (let i = 0; i < count; i += 1) {
    const wide = (i % 2 === 1 || posterPool.length === 0) && stillPool.length > 0;
    const picture = wide ? stillPool.pop() : posterPool.pop();

    // Never before the first paragraph, and never two in one place.
    const at = 1 + Math.floor(i * gap + Math.random() * (gap - 1));
    // A video's own thumbnail is wide, so it is shown wide like a gallery picture.
    const shape = wide || picture.wide ? "still" : side++ % 2 ? "left" : "right";
    placed.set(at, { ...picture, shape });
  }

  return placed;
}
