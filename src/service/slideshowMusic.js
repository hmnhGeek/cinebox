/**
 * Slideshow music, generated live with the Web Audio API.
 *
 * There are no audio files and nothing is downloaded: every piece is built from
 * oscillators, a slow chord progression and a synthetic reverb, so it is
 * original and royalty free. Each track loops its four chords for as long as the
 * slideshow runs.
 */

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

/* ---------------------------------------------------------------- voices */

function tone(ctx, dest, o) {
  const {
    freq,
    t,
    dur,
    type = "sine",
    attack = 0.02,
    release = 0.4,
    gain = 0.1,
    detune = 0,
    lowpass,
  } = o;

  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  osc.detune.value = detune;

  const env = ctx.createGain();
  const hold = Math.max(dur, attack + 0.01);
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(gain, t + attack);
  env.gain.setTargetAtTime(0.0001, t + hold, release / 3);

  if (lowpass) {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = lowpass;
    osc.connect(filter);
    filter.connect(env);
  } else {
    osc.connect(env);
  }

  env.connect(dest);
  osc.start(t);
  osc.stop(t + hold + release + 0.1);
}

/** A warm sustained chord: every note doubled and slightly detuned. */
function pad(ctx, dest, notes, t, dur, { gain = 0.035, lowpass = 900, type = "triangle" } = {}) {
  notes.forEach((midi) => {
    [-7, 7].forEach((detune) =>
      tone(ctx, dest, {
        freq: hz(midi),
        t,
        dur,
        type,
        detune,
        gain: gain / notes.length ** 0.5,
        attack: Math.min(2.2, dur * 0.45),
        release: 2.2,
        lowpass,
      }),
    );
  });
}

/** A soft electric-piano note: a sine with two quiet overtones and a fast decay. */
function keys(ctx, dest, midi, t, gain = 0.07, decay = 1.8) {
  [
    [1, 1],
    [2, 0.28],
    [4, 0.08],
  ].forEach(([multiple, level]) =>
    tone(ctx, dest, {
      freq: hz(midi) * multiple,
      t,
      dur: 0.02,
      attack: 0.006,
      release: decay / multiple ** 0.4,
      gain: gain * level,
    }),
  );
}

/** A plucked string: a triangle wave through a lowpass, ringing out. */
function pluck(ctx, dest, midi, t, gain = 0.07, decay = 1.7) {
  tone(ctx, dest, {
    freq: hz(midi),
    t,
    dur: 0.02,
    attack: 0.004,
    release: decay,
    gain,
    type: "triangle",
    lowpass: 2600,
  });
}

/** A distant bell, for sparkle. */
function bell(ctx, dest, midi, t, gain = 0.04) {
  [
    [1, 1],
    [2.76, 0.25],
  ].forEach(([multiple, level]) =>
    tone(ctx, dest, {
      freq: hz(midi) * multiple,
      t,
      dur: 0.02,
      attack: 0.004,
      release: 3.2,
      gain: gain * level,
    }),
  );
}

function sub(ctx, dest, midi, t, dur, gain = 0.1) {
  tone(ctx, dest, {
    freq: hz(midi),
    t,
    dur,
    attack: 0.4,
    release: 1.6,
    gain,
  });
}

/** A deep drum-like boom: a sine that drops in pitch. */
function boom(ctx, dest, t, gain = 0.22) {
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(96, t);
  osc.frequency.exponentialRampToValueAtTime(34, t + 0.9);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(gain, t + 0.015);
  env.gain.setTargetAtTime(0.0001, t + 0.05, 0.5);

  osc.connect(env);
  env.connect(dest);
  osc.start(t);
  osc.stop(t + 3);
}

/** Strings that swell through the bar: sawtooth voices with an opening filter. */
function strings(ctx, dest, notes, t, dur, gain = 0.03) {
  notes.forEach((midi) => {
    [-9, 0, 9].forEach((detune) => {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = hz(midi);
      osc.detune.value = detune;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.Q.value = 0.6;
      filter.frequency.setValueAtTime(260, t);
      filter.frequency.exponentialRampToValueAtTime(1700, t + dur * 0.85);

      const env = ctx.createGain();
      const peak = gain / notes.length ** 0.5;
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(peak, t + dur * 0.8);
      env.gain.setTargetAtTime(0.0001, t + dur, 0.6);

      osc.connect(filter);
      filter.connect(env);
      env.connect(dest);
      osc.start(t);
      osc.stop(t + dur + 3);
    });
  });
}

/* ---------------------------------------------------------------- tracks */

const TRACKS = [
  {
    id: "soft-dawn",
    name: "Soft Dawn",
    mood: "Soft",
    description: "Warm pads with distant bells",
    bpm: 58,
    chords: [
      [48, 52, 55, 59, 62],
      [45, 52, 55, 60, 64],
      [41, 48, 52, 57, 60],
      [43, 50, 55, 59, 64],
    ],
    bar(ctx, dest, chord, t, len) {
      pad(ctx, dest, chord, t, len + 1.5, { gain: 0.045, lowpass: 950 });
      sub(ctx, dest, chord[0] - 12, t, len, 0.05);
      const beat = len / 4;
      [0.5, 1.5, 2.5, 3.5].forEach((b, i) => {
        if (Math.random() < 0.55) {
          bell(ctx, dest, chord[(i + 2) % chord.length] + 24, t + b * beat);
        }
      });
    },
  },
  {
    id: "velvet-evening",
    name: "Velvet Evening",
    mood: "Smooth",
    description: "Rolled electric-piano chords",
    bpm: 68,
    chords: [
      [41, 48, 52, 57, 60],
      [40, 47, 52, 55, 59],
      [38, 45, 48, 53, 64],
      [36, 48, 52, 55, 62],
    ],
    bar(ctx, dest, chord, t, len) {
      pad(ctx, dest, chord.slice(1), t, len + 1, { gain: 0.02, lowpass: 700 });
      sub(ctx, dest, chord[0], t, len, 0.07);
      const beat = len / 4;
      [0, 2].forEach((b) => {
        chord.slice(1).forEach((midi, i) => {
          keys(ctx, dest, midi + 12, t + b * beat + i * 0.07, 0.06, 2.2);
        });
      });
      keys(ctx, dest, chord[chord.length - 1] + 12, t + 3.5 * beat, 0.04, 1.6);
    },
  },
  {
    id: "moonlit-piano",
    name: "Moonlit Piano",
    mood: "Soft",
    description: "A slow, rolling arpeggio",
    bpm: 64,
    chords: [
      [45, 52, 57, 60, 64],
      [41, 48, 53, 57, 60],
      [48, 52, 55, 60, 64],
      [43, 50, 55, 59, 62],
    ],
    bar(ctx, dest, chord, t, len) {
      pad(ctx, dest, chord.slice(0, 3), t, len + 1.5, { gain: 0.022, lowpass: 600 });
      const step = len / 8;
      const up = [1, 2, 3, 4, 3, 2, 4, 3];
      up.forEach((i, n) => {
        pluck(ctx, dest, chord[i] + 12, t + n * step, n === 0 ? 0.085 : 0.06, 1.9);
      });
      pluck(ctx, dest, chord[0], t, 0.08, 2.6);
    },
  },
  {
    id: "storm-rising",
    name: "Storm Rising",
    mood: "Dramatic",
    description: "Swelling strings and deep drums",
    bpm: 70,
    chords: [
      [38, 45, 50, 53, 57],
      [34, 46, 50, 53, 58],
      [43, 46, 50, 55, 58],
      [33, 45, 49, 52, 57],
    ],
    bar(ctx, dest, chord, t, len, n) {
      strings(ctx, dest, chord.slice(1), t, len, 0.05);
      sub(ctx, dest, chord[0], t, len + 0.5, 0.11);
      if (n % 2 === 0) boom(ctx, dest, t, 0.26);
      const beat = len / 4;
      boom(ctx, dest, t + 3 * beat, 0.1);
      if (n % 4 === 3) boom(ctx, dest, t + 3.5 * beat, 0.14);
    },
  },
  {
    id: "golden-hour",
    name: "Golden Hour",
    mood: "Cinematic",
    description: "A slow, sweeping melody",
    bpm: 56,
    chords: [
      [38, 45, 50, 54, 57],
      [45, 52, 57, 61, 64],
      [47, 54, 59, 62, 66],
      [43, 50, 55, 59, 62],
    ],
    bar(ctx, dest, chord, t, len, n) {
      pad(ctx, dest, chord, t, len + 1.5, { gain: 0.05, lowpass: 800, type: "sawtooth" });
      sub(ctx, dest, chord[0] - 12, t, len, 0.07);
      const beat = len / 4;
      const melody = [chord[4] + 12, chord[3] + 12, chord[4] + 12, chord[2] + 12];
      const at = n % 2 === 0 ? [0, 2] : [0.5, 2.5];
      at.forEach((b, i) => {
        tone(ctx, dest, {
          freq: hz(melody[(i + n) % melody.length]),
          t: t + b * beat,
          dur: beat * 1.4,
          attack: 0.5,
          release: 2.4,
          gain: 0.045,
          type: "triangle",
          lowpass: 2200,
        });
      });
    },
  },
];

export const MUSIC_TRACKS = TRACKS.map(({ id, name, mood, description }) => ({
  id,
  name,
  mood,
  description,
}));

/* --------------------------------------------------------------- engine */

function impulseResponse(ctx, seconds = 3.6) {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * seconds);
  const buffer = ctx.createBuffer(2, length, rate);

  for (let channel = 0; channel < 2; channel += 1) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 2.6;
    }
  }

  return buffer;
}

/** Builds the output chain (reverb, gentle compression) and returns its input and master gain. */
function buildChain(ctx) {
  const input = ctx.createGain();
  const reverb = ctx.createConvolver();
  reverb.buffer = impulseResponse(ctx);
  const wet = ctx.createGain();
  wet.gain.value = 0.55;
  const compressor = ctx.createDynamicsCompressor();
  const master = ctx.createGain();
  master.gain.value = 0;

  input.connect(compressor);
  input.connect(reverb);
  reverb.connect(wet);
  wet.connect(compressor);
  compressor.connect(master);
  master.connect(ctx.destination);

  return { input, master };
}

function findTrack(id) {
  return TRACKS.find((track) => track.id === id) || TRACKS[0];
}

/**
 * Plays a track until stop() is called. Must be started from a user action
 * (a click or key press), as browsers do not allow sound before that.
 */
export function startMusic(trackId, volume = 0.6) {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;

  if (!AudioContextClass) return { setVolume() {}, stop() {} };

  const track = findTrack(trackId);
  const ctx = new AudioContextClass();
  const { input, master } = buildChain(ctx);
  const barLength = 240 / track.bpm;

  let nextBar = ctx.currentTime + 0.2;
  let barNumber = 0;
  let stopped = false;

  const level = (value) => Math.max(0, Math.min(1, value)) * 0.9;

  const schedule = () => {
    while (nextBar < ctx.currentTime + 3) {
      track.bar(
        ctx,
        input,
        track.chords[barNumber % track.chords.length],
        nextBar,
        barLength,
        barNumber,
      );
      nextBar += barLength;
      barNumber += 1;
    }
  };

  ctx.resume?.();
  master.gain.setTargetAtTime(level(volume), ctx.currentTime, 1.2);
  schedule();
  const timer = window.setInterval(schedule, 800);

  return {
    setVolume(value) {
      if (!stopped) master.gain.setTargetAtTime(level(value), ctx.currentTime, 0.15);
    },
    stop() {
      if (stopped) return;
      stopped = true;
      window.clearInterval(timer);
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.35);
      window.setTimeout(() => ctx.close().catch(() => {}), 1800);
    },
  };
}

/**
 * Renders a few seconds of a track without playing it, and measures the result.
 * Used to check that every track makes sound and does not clip.
 */
export async function measureTrack(trackId, seconds = 24, sampleRate = 22050) {
  const track = findTrack(trackId);
  const ctx = new OfflineAudioContext(2, sampleRate * seconds, sampleRate);
  const { input, master } = buildChain(ctx);
  master.gain.value = 0.9 * 0.6;

  const barLength = 240 / track.bpm;
  for (let n = 0, t = 0.1; t < seconds; n += 1, t += barLength) {
    track.bar(ctx, input, track.chords[n % track.chords.length], t, barLength, n);
  }

  const rendered = await ctx.startRendering();
  const data = rendered.getChannelData(0);
  let peak = 0;
  let sum = 0;

  for (let i = 0; i < data.length; i += 1) {
    peak = Math.max(peak, Math.abs(data[i]));
    sum += data[i] * data[i];
  }

  return { id: track.id, peak, rms: Math.sqrt(sum / data.length) };
}
