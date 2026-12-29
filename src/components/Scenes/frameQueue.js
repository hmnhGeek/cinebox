import { getBookmarkFrame } from "../../service/sceneApi";

// A few at a time: the rest of the page keeps its connections to the server.
const AT_ONCE = 3;
const waiting = [];
let running = 0;

function next() {
  while (running < AT_ONCE && waiting.length) {
    const job = waiting.shift();
    running += 1;
    getBookmarkFrame(job.id, job.signal)
      .then(job.resolve, job.reject)
      .finally(() => {
        running -= 1;
        next();
      });
  }
}

/** A bookmark's picture as a blob, in turn. Aborting takes it out of the line. */
export function loadFrame(id, signal) {
  return new Promise((resolve, reject) => {
    const job = { id, signal, resolve, reject };
    signal.addEventListener("abort", () => {
      const at = waiting.indexOf(job);
      if (at >= 0) waiting.splice(at, 1);
    });
    waiting.push(job);
    next();
  });
}
