const two = (value) => String(value).padStart(2, "0");

/** Today on this device, as yyyy-MM-dd. */
export function today() {
  const now = new Date();
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

/* A day has no time zone, so it is read as a local date. */
const asDate = (day) => {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
};

export const formatDay = (day) =>
  asDate(day).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

/** The parts of a day, for the diary's date column. */
export const dayParts = (day) => ({
  date: asDate(day).getDate(),
  weekday: asDate(day).toLocaleDateString(undefined, { weekday: "short" }),
});

export const formatMonth = (day) =>
  asDate(day).toLocaleDateString(undefined, { month: "long", year: "numeric" });
