/*
 * The database accepts one writer at a time, so changes made in quick succession
 * (two Gems clicked together) are sent one after the other.
 */
let tail = Promise.resolve();

export function queueWrite(task) {
  const result = tail.then(task);
  tail = result.catch(() => {});
  return result;
}
