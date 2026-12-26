/*
 * What a browse page last showed, so that Back returns to the same pictures and
 * place. It is kept in memory only, for the signed-in user.
 */
const pages = new Map();

export const recall = (page, userId) => {
  const kept = pages.get(page);
  return kept && kept.userId === userId ? kept.state : null;
};

export const remember = (page, userId, state) => {
  pages.set(page, { userId, state });
};
