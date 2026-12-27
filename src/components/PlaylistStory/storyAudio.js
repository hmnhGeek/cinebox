/**
 * The story reader's sound, generated live with the Web Audio API: a chime that holds the title
 * card until reading starts, and a mood of music to read by. No audio files and nothing is
 * downloaded, so it is original and royalty free.
 */

/* ---------- Music, made in the browser: no files, no downloads ---------- */
const hz = (note) => 440 * 2 ** ((note - 69) / 12);
const MOODS = {
  // Four chords looping; "melody" notes fall sparsely over them.
  mystery: { bar: 9, chords: [[38, 50, 53, 57], [34, 46, 53, 58], [31, 50, 55, 58], [33, 45, 52, 57]],
             melody: [74, 77, 69, 76], every: .55, wave: "triangle", bright: 620, voice: "bell", wind: .05 },
  scifi:   { bar: 11, chords: [[36, 55, 62, 67], [32, 56, 63, 70], [39, 58, 65, 70], [34, 53, 60, 69]],
             melody: [84, 86, 91, 79], every: .5, wave: "sine", bright: 2400, voice: "glass", wind: .016 },
  adventure: { bar: 7, chords: [[38, 57, 62, 66], [37, 57, 61, 64], [35, 54, 59, 62], [31, 55, 59, 62]],
             melody: [69, 74, 76, 78, 81], every: .8, wave: "sawtooth", bright: 1000, voice: "horn", wind: .012 },
  nostalgia: { bar: 8, chords: [[41, 57, 60, 65], [40, 55, 60, 64], [38, 57, 62, 65], [34, 53, 58, 62]],
             melody: [77, 81, 84, 86, 89], every: .85, wave: "triangle", bright: 800, voice: "box", wind: 0 },
  // Written out rather than left to chance: eight bars of melody over harp and strings.
  golden:  { loud: 1.25, beat: 1.05, score: [
    { bass: 37, harp: [56, 60, 63, 65], strings: [53, 56, 60], tune: [[77, 0], [75, 3]] },
    { bass: 34, harp: [53, 56, 60, 61], strings: [53, 56, 61], tune: [[73, 0], [72, 2], [73, 3]] },
    { bass: 42, harp: [53, 58, 61, 65], strings: [54, 58, 65], tune: [[77, 0], [80, 2]] },
    { bass: 44, harp: [54, 58, 61, 65], strings: [54, 61, 63], tune: [[75, 0]] },
    { bass: 41, harp: [56, 60, 63, 68], strings: [56, 60, 63], tune: [[72, 0], [75, 1], [80, 2]] },
    { bass: 34, harp: [56, 61, 65, 68], strings: [53, 61, 65], tune: [[82, 0], [80, 3]] },
    { bass: 39, harp: [54, 58, 61, 65], strings: [54, 58, 63], tune: [[78, 0], [77, 2], [73, 3]] },
    { bass: 44, harp: [54, 58, 61, 63], strings: [54, 58, 61], tune: [[75, 0], [72, 2]] }
  ] }
};
let audio = null;

function room(ctx) {
  // A large hall: five seconds of fading noise used as the echo.
  const length = ctx.sampleRate * 5, buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let side = 0; side < 2; side++) {
    const data = buffer.getChannelData(side);
    let soft = 0;
    for (let i = 0; i < length; i++) { soft += 0.35 * (Math.random() * 2 - 1 - soft); data[i] = soft * (1 - i / length) ** 3; }
  }
  const convolver = ctx.createConvolver();
  convolver.buffer = buffer;
  return convolver;
}

function note(ctx, out, { freq, at, attack, hold, release, gain, type = "sine", detune = 0, pan = 0, cutoff }) {
  const osc = ctx.createOscillator(), env = ctx.createGain(), side = ctx.createStereoPanner();
  osc.type = type; osc.frequency.value = freq; osc.detune.value = detune; side.pan.value = pan;
  env.gain.setValueAtTime(0, at);
  env.gain.linearRampToValueAtTime(gain, at + attack);
  env.gain.setTargetAtTime(0, at + attack + hold, release / 4);
  let tail = osc;
  if (cutoff) {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(cutoff * .6, at);
    filter.frequency.linearRampToValueAtTime(cutoff, at + attack + hold * .6);
    filter.frequency.linearRampToValueAtTime(cutoff * .55, at + attack + hold + release);
    osc.connect(filter); tail = filter;
  }
  tail.connect(env); env.connect(side); side.connect(out);
  osc.start(at); osc.stop(at + attack + hold + release * 1.5);
}

const VOICES = {
  bell:  [[1, 1, 3.4], [2.76, .22, 1.6], [5.4, .06, .8]],
  piano: [[1, 1, 2.8], [2, .3, 1.5], [3, .1, .9]],
  glass: [[1, 1, 5], [1.5, .3, 4], [4.02, .07, 2.5]],
  horn:  [[1, 1, 3], [2, .45, 2.4], [3, .2, 1.8]],
  box:   [[1, 1, 2.2], [3.01, .18, 1.1], [6.02, .05, .6]],
  grand: [[1, 1, 4.2], [1.002, .55, 3.6], [2, .34, 2.2], [3.01, .12, 1.4], [4.02, .05, .8]],
  harp:  [[1, 1, 2.4], [2, .2, 1.2], [3, .06, .6]]
};

export function startMusic(name) {
  stopMusic();
  const mood = MOODS[name], ctx = new AudioContext();
  const master = ctx.createGain(), squeeze = ctx.createDynamicsCompressor();
  master.gain.setValueAtTime(0, ctx.currentTime);
  master.gain.linearRampToValueAtTime(.9 * (mood.loud || 1), ctx.currentTime + 4);
  master.connect(squeeze); squeeze.connect(ctx.destination);
  const bus = ctx.createGain(), dry = ctx.createGain(), wet = ctx.createGain(), hall = room(ctx);
  dry.gain.value = .55; wet.gain.value = .9;
  bus.connect(dry); dry.connect(master); bus.connect(hall); hall.connect(wet); wet.connect(master);

  if (mood.wind) {
    const length = ctx.sampleRate * 8, buffer = ctx.createBuffer(1, length, ctx.sampleRate), data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource(), band = ctx.createBiquadFilter(), level = ctx.createGain();
    const sway = ctx.createOscillator(), depth = ctx.createGain();
    noise.buffer = buffer; noise.loop = true; band.type = "bandpass"; band.frequency.value = 420; band.Q.value = 3;
    level.gain.value = mood.wind; sway.frequency.value = .07; depth.gain.value = 230;
    sway.connect(depth); depth.connect(band.frequency);
    noise.connect(band); band.connect(level); level.connect(bus);
    noise.start(); sway.start();
  }

  const strike = (voice, midi, at, gain, pan) => VOICES[voice].forEach(([multiple, level, ring]) => note(ctx, bus, {
    freq: hz(midi) * multiple, at, attack: voice === "glass" ? .8 : voice === "horn" ? .35 : .012,
    hold: voice === "horn" ? .7 : .05, release: ring, gain: gain * level, pan }));

  function playScore(at, bar) {
    const beat = mood.beat, long = beat * 4;
    [[0, 1], [12, .35]].forEach(([up, level]) => note(ctx, bus, {
      freq: hz(bar.bass + up), at, attack: .25, hold: long - 1.2, release: 3, gain: .085 * level }));
    // Strings: a slow swell, detuned either side so they shimmer.
    bar.strings.forEach((midi, i) => [-9, 0, 9].forEach((detune) => note(ctx, bus, {
      freq: hz(midi), at, attack: 1.9, hold: long - 1.6, release: 2.6, gain: .0085,
      type: "sawtooth", detune, pan: detune / 14 + (i - 1) * .2, cutoff: 1250 })));
    [0, 1, 2, 3, 2, 3, 1, 2].forEach((pick, step) => strike("harp", bar.harp[pick],
      at + step * beat / 2 + Math.random() * .018, step ? .017 : .024, -.45 + pick * .12));
    bar.tune.forEach(([midi, on]) => strike("grand", midi, at + on * beat + .04 + Math.random() * .025, .05, .18));
  }

  let next = ctx.currentTime + .1, count = 0;
  function plan() {
    while (next < ctx.currentTime + 2) {
      if (mood.score) {
        playScore(next, mood.score[count % mood.score.length]);
        next += mood.beat * 4; count++;
        continue;
      }
      const chord = mood.chords[count % mood.chords.length];
      chord.forEach((midi, i) => [-6, 6].forEach((detune) => note(ctx, bus, {
        freq: hz(midi), at: next, attack: 3.2, hold: mood.bar - 3.2, release: 5,
        gain: (i === 0 ? .07 : .03) * (mood.wave === "sawtooth" ? .6 : 1),
        type: i === 0 ? "sine" : mood.wave, detune, pan: detune / 14 + (i - 1.5) * .15, cutoff: mood.bright })));
      for (let beat = 1; beat < mood.bar - 1; beat += 2) {
        if (Math.random() > mood.every) continue;
        const midi = mood.melody[Math.floor(Math.random() * mood.melody.length)];
        const at = next + beat + Math.random() * .25, pan = Math.random() - .5;
        strike(mood.voice, midi, at, mood.voice === "horn" ? .03 : .045, pan);
      }
      next += mood.bar; count++;
    }
  }
  plan();
  audio = { ctx, master, timer: setInterval(plan, 500) };
}

export function stopMusic() {
  if (!audio) return;
  const { ctx, master, timer } = audio;
  clearInterval(timer);
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.setTargetAtTime(0, ctx.currentTime, .35);
  setTimeout(() => ctx.close(), 1600);
  audio = null;
}
/* ---------- Opening chimes: one of five, never the same twice running ---------- */
// Heavenly: a choir-like glow that swells and fades, with bells drifting down through it.
// "halo" is the held chord; each bell is [note, seconds after the start].
const CHIMES = {
  "Seraph":    { halo: [60, 67, 71, 74], bells: [[83, .4], [86, .9], [90, 1.5], [95, 2.3], [91, 3.6]] },
  "Aurora":    { halo: [62, 69, 73, 76], bells: [[88, .3], [92, .65], [93, 1.05], [97, 1.6], [100, 2.4], [93, 4]] },
  "Ascension": { halo: [57, 64, 71, 73], bells: [[76, .5], [80, .95], [83, 1.4], [87, 1.85], [88, 2.3], [92, 2.8]] },
  "Stardust":  { halo: [65, 72, 76, 79], bells: [[96, .2], [91, .5], [95, 1.1], [88, 1.5], [100, 2.6], [93, 3.9], [96, 4.6]] },
  "Sanctuary": { halo: [55, 62, 66, 69, 73], bells: [[81, 1], [85, 1.5], [90, 2.2], [86, 3.8]] }
};
VOICES.halo = [[1, 1, 5], [2, .09, 3], [3, .02, 1.6]];
const EVERY = 7;
let chime = null, lastChime = "";
export function stopChime() {
  if (!chime) return;
  const { ctx, out, timer } = chime;
  clearInterval(timer);
  out.gain.setTargetAtTime(0, ctx.currentTime, .5);
  setTimeout(() => ctx.close(), 2200);
  chime = null;
}
export function playChime() {
  stopChime();
  const names = Object.keys(CHIMES).filter((name) => name !== lastChime);
  lastChime = names[Math.floor(Math.random() * names.length)];
  const phrase = CHIMES[lastChime];
  const ctx = new AudioContext(), out = ctx.createGain(), hall = room(ctx), wet = ctx.createGain();
  wet.gain.value = 1.3;
  out.connect(ctx.destination); out.connect(hall); hall.connect(wet); wet.connect(ctx.destination);
  let next = ctx.currentTime + .2, round = 0;
  function plan() {
    while (next < ctx.currentTime + 1.5) {
      // The choir: each note sung by two voices a hair apart, so it shimmers.
      phrase.halo.forEach((midi, i) => [-5, 5].forEach((detune) => note(ctx, out, {
        freq: hz(midi), at: next, attack: 2.4, hold: EVERY - 3.6, release: 5, gain: .0075,
        type: "triangle", detune, pan: detune / 9 + (i - 1.5) * .12, cutoff: 2600 })));
      phrase.bells.forEach(([midi, after], i) => VOICES.halo.forEach(([multiple, level, ring]) => note(ctx, out, {
        freq: hz(midi) * multiple, at: next + after, attack: .05, hold: .05, release: ring,
        gain: (round % 2 ? .009 : .013) * level, pan: i % 2 ? .45 : -.45 })));
      next += EVERY; round++;
    }
  }
  plan();
  chime = { ctx, out, timer: setInterval(plan, 500) };
}
