// Reading WebVTT, and what should be on screen at a given moment.

const TIMING = /((?:\d+:)?\d{2}:\d{2}\.\d{3})\s*-->\s*((?:\d+:)?\d{2}:\d{2}\.\d{3})/;

const seconds = (stamp) =>
  stamp.split(":").reduce((total, part) => total * 60 + Number(part), 0);

const ENTITIES = { "&lt;": "<", "&gt;": ">", "&nbsp;": " ", "&amp;": "&" };

// Styling tags are dropped: the words are shown as plain text.
const plain = (line) =>
  line
    .replace(/<[^>]*>/g, "")
    .replace(/\{\\[^}]*\}/g, "")
    .replace(/&(?:lt|gt|nbsp|amp);/g, (entity) => ENTITIES[entity]);

export function parseVtt(text) {
  const cues = [];
  for (const block of String(text).replace(/\r\n?/g, "\n").split(/\n{2,}/)) {
    const lines = block.split("\n");
    const at = lines.findIndex((line) => TIMING.test(line));
    if (at < 0) continue;
    const [, start, end] = lines[at].match(TIMING);
    const words = lines.slice(at + 1).map(plain).join("\n").trim();
    if (words) cues.push({ start: seconds(start), end: seconds(end), text: words });
  }
  return cues.sort((a, b) => a.start - b.start);
}

/** A positive delay shows each line later, as "H" does in VLC. */
export function textAt(cues, time, delayMs = 0) {
  const moment = time - delayMs / 1000;
  const showing = [];
  for (const cue of cues) {
    if (cue.start > moment) break;
    if (moment < cue.end) showing.push(cue.text);
  }
  return showing.join("\n");
}
