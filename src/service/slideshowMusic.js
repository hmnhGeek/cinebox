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

const noiseBuffers = new WeakMap();

/** Two seconds of white noise, made once per audio context. */
function noiseBuffer(ctx) {
  let buffer = noiseBuffers.get(ctx);

  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    noiseBuffers.set(ctx, buffer);
  }

  return buffer;
}

/** Filtered noise, for rain, surf, claps, crackle and air. */
function noise(ctx, dest, t, dur, o = {}) {
  const {
    gain = 0.02,
    type = "lowpass",
    freq = 1200,
    q = 0.7,
    attack = 0.02,
    release = 0.2,
  } = o;

  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx);
  source.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = q;

  const env = ctx.createGain();
  const hold = Math.max(dur, attack + 0.01);
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(gain, t + attack);
  env.gain.setTargetAtTime(0.0001, t + hold, release / 3);

  source.connect(filter);
  filter.connect(env);
  env.connect(dest);
  source.start(t, Math.random() * 1.5);
  source.stop(t + hold + release + 0.1);
}

/** A wooden mallet: short and round. */
function marimba(ctx, dest, midi, t, gain = 0.07) {
  [
    [1, 1, 0.7],
    [4, 0.18, 0.15],
  ].forEach(([multiple, level, release]) =>
    tone(ctx, dest, {
      freq: hz(midi) * multiple,
      t,
      dur: 0.02,
      attack: 0.004,
      release,
      gain: gain * level,
    }),
  );
}

/* ---------------------------------------------------------------- tracks */

const TRACKS = [
  {
    id: "soft-dawn",
    name: "Soft Dawn",
    mood: "Calm",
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
    mood: "Warm",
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
    mood: "Dreamy",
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
    mood: "Happy",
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
  {
    id: "rainy-window",
    name: "Rainy Window",
    mood: "Calm",
    description: "Soft rain and mellow keys",
    bpm: 62,
    chords: [
      [45, 52, 55, 60, 64],
      [38, 50, 53, 57, 60],
      [43, 50, 53, 59, 64],
      [36, 48, 52, 55, 59],
    ],
    bar(ctx, dest, chord, t, len) {
      noise(ctx, dest, t, len, { gain: 0.012, type: "bandpass", freq: 2400, q: 0.4, attack: 0.6, release: 1.2 });
      for (let i = 0; i < 14; i += 1) {
        noise(ctx, dest, t + Math.random() * len, 0.01, { gain: 0.02, type: "highpass", freq: 4200, attack: 0.002, release: 0.05 });
      }
      pad(ctx, dest, chord.slice(1), t, len + 1, { gain: 0.02, lowpass: 650 });
      sub(ctx, dest, chord[0], t, len, 0.05);
      const beat = len / 4;
      [0, 1.5, 2.5].forEach((b, i) => {
        keys(ctx, dest, chord[(i * 2) % chord.length] + 12, t + b * beat, 0.055, 2.4);
      });
    },
  },
  {
    id: "ocean-drift",
    name: "Ocean Drift",
    mood: "Calm",
    description: "Rolling waves under airy chords",
    bpm: 50,
    chords: [
      [43, 50, 55, 57, 62],
      [48, 52, 55, 59, 62],
      [45, 52, 55, 59, 60],
      [41, 48, 52, 55, 57],
    ],
    bar(ctx, dest, chord, t, len, n) {
      noise(ctx, dest, t, len * 0.55, { gain: 0.05, freq: 520, attack: len * 0.45, release: len * 0.7 });
      noise(ctx, dest, t + len * 0.35, len * 0.2, { gain: 0.008, type: "highpass", freq: 3000, attack: 1.1, release: 2.4 });
      pad(ctx, dest, chord, t, len + 1.8, { gain: 0.04, lowpass: 1100 });
      sub(ctx, dest, chord[0] - 12, t, len, 0.05);
      if (n % 2 === 1) bell(ctx, dest, chord[3] + 24, t + len * 0.5, 0.025);
    },
  },
  {
    id: "candlelight",
    name: "Candlelight",
    mood: "Warm",
    description: "Slow, warm strings",
    bpm: 54,
    chords: [
      [41, 53, 57, 60, 64],
      [38, 50, 53, 57, 60],
      [46, 53, 58, 62, 65],
      [36, 52, 55, 58, 62],
    ],
    bar(ctx, dest, chord, t, len) {
      pad(ctx, dest, chord.slice(1), t, len + 1.6, { gain: 0.042, lowpass: 750, type: "sawtooth" });
      sub(ctx, dest, chord[0], t, len, 0.06);
      const beat = len / 4;
      [
        [1, 4],
        [2.5, 3],
      ].forEach(([b, i]) =>
        tone(ctx, dest, {
          freq: hz(chord[i] + 12),
          t: t + b * beat,
          dur: beat,
          attack: 0.35,
          release: 2,
          gain: 0.035,
          type: "triangle",
          lowpass: 1800,
        }),
      );
    },
  },
  {
    id: "first-dance",
    name: "First Dance",
    mood: "Warm",
    description: "A gentle piano waltz",
    bpm: 68,
    chords: [
      [48, 55, 60, 64],
      [45, 52, 57, 60],
      [41, 53, 57, 60],
      [43, 53, 59, 62],
    ],
    bar(ctx, dest, chord, t, len, n) {
      const beat = len / 6;
      pad(ctx, dest, chord.slice(1), t, len + 0.8, { gain: 0.016, lowpass: 650 });
      [0, 3].forEach((start, half) => {
        keys(ctx, dest, chord[0] + (half ? 7 : 0), t + start * beat, 0.075, 2);
        [1, 2].forEach((b) =>
          chord.slice(1).forEach((midi) => {
            keys(ctx, dest, midi, t + (start + b) * beat, 0.022, 1.1);
          }),
        );
      });
      keys(ctx, dest, chord[(n % 3) + 1] + 12, t, 0.06, 2.6);
      keys(ctx, dest, chord[((n + 1) % 3) + 1] + 12, t + 4 * beat, 0.045, 2);
    },
  },
  {
    id: "midnight-lounge",
    name: "Midnight Lounge",
    mood: "Warm",
    description: "A slow bass line and smoky keys",
    bpm: 66,
    chords: [
      [38, 53, 57, 60, 64],
      [43, 53, 59, 64, 69],
      [36, 52, 55, 59, 62],
      [45, 55, 58, 61, 64],
    ],
    bar(ctx, dest, chord, t, len) {
      const beat = len / 4;
      [0, 7, 10, 7].forEach((step, i) => {
        pluck(ctx, dest, chord[0] + step, t + i * beat, 0.1, 1.1);
      });
      [1.62, 3.62].forEach((b) => {
        chord.slice(1).forEach((midi, i) => {
          keys(ctx, dest, midi, t + b * beat + i * 0.025, 0.03, 1.6);
        });
      });
      // Brushes on the second and fourth beats, with a lazy swing between.
      [1, 3].forEach((b) => {
        noise(ctx, dest, t + b * beat, 0.12, { gain: 0.018, type: "bandpass", freq: 3200, q: 0.6, attack: 0.03, release: 0.25 });
        noise(ctx, dest, t + (b + 0.66) * beat, 0.03, { gain: 0.009, type: "highpass", freq: 5000, attack: 0.004, release: 0.1 });
      });
      pad(ctx, dest, chord.slice(1), t, len + 0.8, { gain: 0.016, lowpass: 600 });
    },
  },
  {
    id: "silk",
    name: "Silk",
    mood: "Warm",
    description: "A soft pulse under hushed chords",
    bpm: 58,
    chords: [
      [40, 55, 59, 62, 66],
      [36, 52, 55, 59, 64],
      [45, 55, 60, 64, 71],
      [35, 54, 57, 63, 66],
    ],
    bar(ctx, dest, chord, t, len, n) {
      const beat = len / 4;
      pad(ctx, dest, chord.slice(1), t, len + 1.4, { gain: 0.036, lowpass: 750, type: "sawtooth" });
      sub(ctx, dest, chord[0], t, len * 0.9, 0.07);
      [0, 0.45, 2, 2.45].forEach((b, i) => {
        boom(ctx, dest, t + b * beat, i % 2 ? 0.03 : 0.06);
      });
      noise(ctx, dest, t + 2.6 * beat, beat * 0.5, { gain: 0.006, type: "bandpass", freq: 1800, q: 0.8, attack: beat * 0.4, release: 0.8 });
      const at = n % 2 ? 1.5 : 1;
      tone(ctx, dest, {
        freq: hz(chord[4] + 12),
        t: t + at * beat,
        dur: beat * 1.3,
        attack: 0.3,
        release: 1.8,
        gain: 0.028,
        lowpass: 2000,
        type: "triangle",
      });
    },
  },
  {
    id: "sunday-stroll",
    name: "Sunday Stroll",
    mood: "Happy",
    description: "Light, bouncing strings",
    bpm: 92,
    chords: [
      [48, 60, 64, 67],
      [43, 59, 62, 67],
      [45, 60, 64, 69],
      [41, 60, 65, 69],
    ],
    bar(ctx, dest, chord, t, len) {
      const beat = len / 4;
      [0, 2].forEach((b, i) => {
        pluck(ctx, dest, chord[0] + (i ? 7 : 0), t + b * beat, 0.09, 0.9);
      });
      [1, 2, 3, 2, 1, 3, 2, 3].forEach((i, n) => {
        const swing = n % 2 ? beat * 0.08 : 0;
        pluck(ctx, dest, chord[i] + 12, t + n * beat * 0.5 + swing, 0.05, 0.8);
      });
      pad(ctx, dest, chord.slice(1), t, len, { gain: 0.012, lowpass: 900 });
    },
  },
  {
    id: "picnic",
    name: "Picnic",
    mood: "Happy",
    description: "Cheerful marimba and soft claps",
    bpm: 104,
    chords: [
      [41, 65, 69, 72],
      [46, 65, 70, 74],
      [48, 64, 67, 72],
      [41, 65, 69, 72],
    ],
    bar(ctx, dest, chord, t, len, n) {
      const beat = len / 4;
      [0, 1.5, 2, 3.5].forEach((b) => marimba(ctx, dest, chord[0], t + b * beat, 0.08));
      const tune = n % 2 ? [3, 2, 1, 2, 3, 1] : [1, 2, 3, 1, 3, 2];
      [0, 0.5, 1.5, 2, 2.5, 3].forEach((b, i) => {
        marimba(ctx, dest, chord[tune[i]], t + b * beat, 0.065);
      });
      [1, 3].forEach((b) => {
        noise(ctx, dest, t + b * beat, 0.02, { gain: 0.05, type: "bandpass", freq: 1500, q: 1.2, attack: 0.003, release: 0.12 });
      });
    },
  },
  {
    id: "lemonade",
    name: "Lemonade",
    mood: "Happy",
    description: "A sunny, strummed tune",
    bpm: 96,
    chords: [
      [48, 60, 64, 67, 72],
      [45, 60, 64, 69, 72],
      [41, 60, 65, 69, 72],
      [43, 59, 62, 67, 74],
    ],
    bar(ctx, dest, chord, t, len, n) {
      const beat = len / 4;
      // Down and up strums, like a ukulele.
      [0, 1, 1.5, 2.5, 3, 3.5].forEach((b, i) => {
        const strings = chord.slice(1);
        if (i === 2 || i === 3 || i === 5) strings.reverse();
        strings.forEach((midi, k) => {
          pluck(ctx, dest, midi, t + b * beat + k * 0.018, 0.032, 0.6);
        });
      });
      [0, 2].forEach((b, i) => {
        pluck(ctx, dest, chord[0] + (i ? 7 : 0), t + b * beat, 0.09, 0.8);
      });
      if (n % 2 === 1) {
        [2, 3, 4, 3].forEach((i, k) => {
          marimba(ctx, dest, chord[i] + 12, t + (2 + k * 0.5) * beat, 0.04);
        });
      }
    },
  },
  {
    id: "confetti",
    name: "Confetti",
    mood: "Happy",
    description: "A bright, skipping beat",
    bpm: 112,
    chords: [
      [43, 62, 67, 71],
      [48, 64, 67, 72],
      [40, 64, 67, 71],
      [50, 62, 66, 69],
    ],
    bar(ctx, dest, chord, t, len) {
      const beat = len / 4;
      [0, 1, 2, 3].forEach((b) => {
        boom(ctx, dest, t + b * beat, 0.07);
        noise(ctx, dest, t + (b + 0.5) * beat, 0.02, { gain: 0.02, type: "highpass", freq: 6000, attack: 0.002, release: 0.07 });
        pluck(ctx, dest, chord[0] + (b % 2 ? 12 : 0), t + (b + 0.5) * beat, 0.07, 0.5);
      });
      [1, 3].forEach((b) => {
        noise(ctx, dest, t + b * beat, 0.02, { gain: 0.045, type: "bandpass", freq: 1600, q: 1.1, attack: 0.003, release: 0.14 });
      });
      [1, 2, 3, 2, 3, 1, 2, 3].forEach((i, k) => {
        bell(ctx, dest, chord[i] + 12, t + k * beat * 0.5, k % 2 ? 0.018 : 0.03);
      });
      [0.5, 2.5].forEach((b) => {
        chord.slice(1).forEach((midi) => keys(ctx, dest, midi, t + b * beat, 0.022, 0.8));
      });
    },
  },
  {
    id: "old-cinema",
    name: "Old Cinema",
    mood: "Nostalgic",
    description: "A vintage piano with crackle",
    bpm: 76,
    chords: [
      [45, 52, 57, 60],
      [38, 53, 57, 62],
      [40, 52, 56, 62],
      [45, 52, 57, 60],
    ],
    bar(ctx, dest, chord, t, len, n) {
      noise(ctx, dest, t, len, { gain: 0.004, type: "bandpass", freq: 3200, q: 0.5, attack: 0.3, release: 0.4 });
      for (let i = 0; i < 9; i += 1) {
        noise(ctx, dest, t + Math.random() * len, 0.006, { gain: 0.035 * Math.random(), type: "highpass", freq: 2200, attack: 0.001, release: 0.02 });
      }
      const beat = len / 6;
      [0, 3].forEach((start) => {
        pluck(ctx, dest, chord[0], t + start * beat, 0.085, 1.2);
        [1, 2].forEach((b) =>
          chord.slice(1).forEach((midi) => {
            pluck(ctx, dest, midi, t + (start + b) * beat, 0.022, 0.7);
          }),
        );
      });
      const tune = [3, 2, 1, 2];
      keys(ctx, dest, chord[tune[n % 4]] + 12, t, 0.06, 1.8);
      keys(ctx, dest, chord[tune[(n + 1) % 4]] + 12, t + 4 * beat, 0.045, 1.4);
    },
  },
  {
    id: "music-box",
    name: "Music Box",
    mood: "Nostalgic",
    description: "A delicate, chiming melody",
    bpm: 66,
    chords: [
      [72, 76, 79, 84],
      [69, 72, 76, 81],
      [65, 69, 72, 77],
      [67, 71, 74, 79],
    ],
    bar(ctx, dest, chord, t, len) {
      const step = len / 8;
      [0, 2, 1, 3, 2, 1, 3, 2].forEach((i, n) => {
        bell(ctx, dest, chord[i] + 12, t + n * step, n % 4 === 0 ? 0.05 : 0.034);
      });
      pad(ctx, dest, [chord[0] - 24, chord[1] - 24, chord[2] - 24], t, len + 1, { gain: 0.016, lowpass: 700 });
    },
  },
  {
    id: "starfield",
    name: "Starfield",
    mood: "Dreamy",
    description: "Deep pads and faint sparkles",
    bpm: 46,
    chords: [
      [36, 48, 55, 62, 64],
      [44, 51, 55, 60, 63],
      [41, 48, 55, 57, 64],
      [39, 46, 53, 55, 62],
    ],
    bar(ctx, dest, chord, t, len) {
      pad(ctx, dest, chord.slice(1), t, len + 2.5, { gain: 0.05, lowpass: 700, type: "sawtooth" });
      sub(ctx, dest, chord[0] - 12, t, len + 1, 0.06);
      for (let i = 0; i < 5; i += 1) {
        const midi = chord[1 + Math.floor(Math.random() * 4)] + 36;
        bell(ctx, dest, midi, t + Math.random() * len, 0.014);
      }
    },
  },
  {
    id: "snowfall",
    name: "Snowfall",
    mood: "Dreamy",
    description: "Sparse bells over a soft hush",
    bpm: 52,
    chords: [
      [50, 57, 62, 66, 69],
      [47, 54, 59, 62, 66],
      [43, 55, 59, 62, 66],
      [45, 52, 57, 61, 64],
    ],
    bar(ctx, dest, chord, t, len) {
      noise(ctx, dest, t, len, { gain: 0.006, freq: 900, attack: 1.5, release: 2 });
      pad(ctx, dest, chord.slice(0, 3), t, len + 2, { gain: 0.028, lowpass: 800 });
      const beat = len / 4;
      [0, 1.5, 2.5, 3.25].forEach((b, i) => {
        bell(ctx, dest, chord[4 - (i % 3)] + 12, t + b * beat, 0.035);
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
