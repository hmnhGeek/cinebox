// What the add-subtitle screens share: which files, and which language.

export const SUBTITLE_ACCEPT = ".srt,.vtt,.ass,.ssa";
const MOST_BYTES = 5 * 1024 * 1024;

export const SUBTITLE_LANGUAGES = [
  ["en", "English", "eng"], ["hi", "Hindi", "hin"], ["es", "Spanish", "spa"],
  ["fr", "French", "fre", "fra"], ["de", "German", "ger", "deu"], ["it", "Italian", "ita"],
  ["pt", "Portuguese", "por"], ["ru", "Russian", "rus"], ["ja", "Japanese", "jpn"],
  ["ko", "Korean", "kor"], ["zh", "Chinese", "chi", "zho"], ["ar", "Arabic", "ara"],
  ["bn", "Bengali", "ben"], ["ta", "Tamil", "tam"], ["te", "Telugu", "tel"],
  ["mr", "Marathi", "mar"], ["pa", "Punjabi", "pan"], ["ur", "Urdu", "urd"],
  ["gu", "Gujarati", "guj"], ["ml", "Malayalam", "mal"], ["kn", "Kannada", "kan"],
  ["nl", "Dutch", "dut", "nld"], ["sv", "Swedish", "swe"], ["tr", "Turkish", "tur"],
  ["pl", "Polish", "pol"],
];

export function subtitleProblem(file) {
  if (!/\.(srt|vtt|ass|ssa)$/i.test(file.name)) {
    return "Choose a .srt, .vtt, .ass or .ssa file.";
  }
  if (file.size === 0 || file.size > MOST_BYTES) {
    return "That file is empty or larger than 5 MB.";
  }
  return "";
}

/** The language a file name ends with, such as "Film.en.srt"; empty when it says none. */
export function languageOf(fileName) {
  const words = fileName.toLowerCase().replace(/\.[^.]+$/, "").split(/[^a-z]+/);
  const last = words.filter((word) => word && !["forced", "sdh", "cc"].includes(word)).pop();
  const found = SUBTITLE_LANGUAGES.find(
    ([code, name, ...others]) =>
      last === code || last === name.toLowerCase() || others.includes(last),
  );
  return found ? found[0] : "";
}

/** The film's name as far as a subtitle file name tells it. */
export const titleGuess = (fileName) =>
  fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[._]+/g, " ")
    .split(/[([]|\b(?:19|20)\d\d\b|\b(?:720p|1080p|2160p|bluray|webrip|web-dl)\b/i)[0]
    .replace(/\s+(?:en|eng|english|hi|hin|hindi)$/i, "")
    .trim();
