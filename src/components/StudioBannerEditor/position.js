/** The framing used until the user moves a picture. */
export const DEFAULT_POSITION = { x: 50, y: 45 };

export const roundPosition = ({ x, y }) => ({
  x: Math.round(x),
  y: Math.round(y),
});

export const samePosition = (a, b) => a.x === b.x && a.y === b.y;
