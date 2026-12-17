/** "1 photo", "2 photos", with thousands separators. */
export function pluralize(count, word) {
  return `${count.toLocaleString()} ${word}${count === 1 ? "" : "s"}`;
}
