// Procedural ambience for the audio cards.
//
// Every sound is synthesized in the Web Audio API from filtered noise and
// scheduled tones, so the page ships no audio files and each card gets a sound
// that matches its image. One AudioContext, one sound at a time: starting a
// card fades the previous one out, and each voice can be stopped cleanly.

export const SOUND_IDS = [
  "wave-ambience",
  "underwater-bubbles-audio",
  "breaking-surf-audio",
  "storm-ambience",
] as const;

export type SoundId = (typeof SOUND_IDS)[number];

export const isSoundId = (value: string): value is SoundId =>
  (SOUND_IDS as readonly string[]).includes(value);

type Voice = { stop: () => void };

const listeners = new Set<() => void>();

let context: AudioContext | null = null;
let master: GainNode | null = null;
let brownNoise: AudioBuffer | null = null;
let whiteNoise: AudioBuffer | null = null;
let playing: { id: SoundId; voice: Voice } | null = null;

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getPlayingId(): SoundId | null {
  return playing?.id ?? null;
}

// The page is pre-rendered on the server, where nothing is playing.
export function getServerPlayingId(): SoundId | null {
  return null;
}

function notify() {
  for (const listener of listeners) listener();
}

/* ---------- graph helpers ---------- */

type Studio = {
  ctx: AudioContext;
  out: GainNode;
  sources: AudioScheduledSourceNode[];
  timers: number[];
};

function makeNoise(ctx: AudioContext, kind: "brown" | "white"): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * 6);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  if (kind === "white") {
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }
  let last = 0;
  let peak = 0;
  for (let i = 0; i < length; i += 1) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    data[i] = last;
    peak = Math.max(peak, Math.abs(last));
  }
  const scale = peak > 0 ? 0.92 / peak : 1;
  for (let i = 0; i < length; i += 1) data[i] *= scale;
  return buffer;
}

function ensureContext(): AudioContext {
  if (context) {
    if (context.state === "suspended") void context.resume();
    return context;
  }
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) throw new Error("Web Audio is not available in this browser");
  const ctx = new Ctor();
  master = ctx.createGain();
  master.gain.value = 0.85;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -18;
  limiter.knee.value = 20;
  limiter.ratio.value = 3;
  limiter.attack.value = 0.008;
  limiter.release.value = 0.3;
  master.connect(limiter).connect(ctx.destination);
  brownNoise = makeNoise(ctx, "brown");
  whiteNoise = makeNoise(ctx, "white");
  context = ctx;
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function noiseSource(studio: Studio, buffer: AudioBuffer, offset = 0): AudioBufferSourceNode {
  const source = studio.ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.start(studio.ctx.currentTime, offset % (buffer.duration - 0.05));
  studio.sources.push(source);
  return source;
}

function gain(studio: Studio, value: number): GainNode {
  const node = studio.ctx.createGain();
  node.gain.value = value;
  return node;
}

function filter(studio: Studio, type: BiquadFilterType, frequency: number, q: number): BiquadFilterNode {
  const node = studio.ctx.createBiquadFilter();
  node.type = type;
  node.frequency.value = frequency;
  node.Q.value = q;
  return node;
}

// A slow sine sweeping one parameter: the swell, gust or drift of each scene.
function lfo(studio: Studio, rate: number, depth: number, target: AudioParam, base?: number) {
  if (base !== undefined) target.value = base;
  const osc = studio.ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.value = rate;
  const amount = studio.ctx.createGain();
  amount.gain.value = depth;
  osc.connect(amount).connect(target);
  osc.start();
  studio.sources.push(osc);
}

/* ---------- the four sounds ---------- */

// Slow filtered ocean swell: a low body that gathers and drains, a foam band
// that answers it, and a softer mid band so it breathes rather than rumbles.
function waveAmbience(studio: Studio) {
  const { out } = studio;

  const bed = noiseSource(studio, brownNoise!, 0);
  const body = filter(studio, "lowpass", 420, 0.7);
  const bodyGain = gain(studio, 0.22);
  bed.connect(body).connect(bodyGain).connect(out);
  lfo(studio, 0.085, 0.16, bodyGain.gain);
  lfo(studio, 0.085, 260, body.frequency, 620);

  const wash = noiseSource(studio, whiteNoise!, 2.3);
  const washBand = filter(studio, "bandpass", 1300, 0.6);
  const washGain = gain(studio, 0.042);
  wash.connect(washBand).connect(washGain).connect(out);
  lfo(studio, 0.085, -0.034, washGain.gain);

  const mid = noiseSource(studio, whiteNoise!, 4.1);
  const midBand = filter(studio, "bandpass", 640, 0.5);
  const midGain = gain(studio, 0.05);
  mid.connect(midBand).connect(midGain).connect(out);
  lfo(studio, 0.062, 0.03, midGain.gain);
}

// Muffled bubbling: a low passed water bed with resonant chirps clustered like
// exhaled breaths.
function underwaterBubbles(studio: Studio) {
  const { ctx, out } = studio;

  const bed = noiseSource(studio, brownNoise!, 1.7);
  const muffled = filter(studio, "lowpass", 300, 0.5);
  const bedGain = gain(studio, 0.2);
  bed.connect(muffled).connect(bedGain).connect(out);
  lfo(studio, 0.058, 70, muffled.frequency, 300);
  lfo(studio, 0.11, 0.055, bedGain.gain);

  const bus = gain(studio, 0.9);
  bus.connect(out);

  const pop = (at: number, strength: number) => {
    const start = 380 + Math.random() * 620;
    const duration = 0.05 + Math.random() * 0.16;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    const env = gain(studio, 0.0001);
    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(0.018 + 0.1 * strength, at + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.frequency.setValueAtTime(start, at);
    osc.frequency.exponentialRampToValueAtTime(start * (1.7 + Math.random() * 0.8), at + duration * 0.7);
    const resonance = filter(studio, "bandpass", start * 1.3, 7);
    osc.connect(resonance).connect(env).connect(bus);
    osc.start(at);
    osc.stop(at + duration + 0.05);
    studio.sources.push(osc);
  };

  const breathe = () => {
    const now = ctx.currentTime;
    const count = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < count; i += 1) pop(now + 0.02 + Math.random() * 0.26, Math.random());
    studio.timers.push(window.setTimeout(breathe, 240 + Math.random() * 460));
  };
  breathe();
}

// Rhythmic surf: a steady hiss, then every few seconds a break that dumps its
// weight (low thump), crumbles (broadband body) and drains (wash).
function breakingSurf(studio: Studio) {
  const { ctx, out } = studio;

  const hiss = noiseSource(studio, whiteNoise!, 0.9);
  const hissFilter = filter(studio, "highpass", 1100, 0.6);
  const hissGain = gain(studio, 0.05);
  hiss.connect(hissFilter).connect(hissGain).connect(out);
  lfo(studio, 0.12, 0.022, hissGain.gain);

  const crash = (at: number) => {
    const body = ctx.createBufferSource();
    body.buffer = whiteNoise!;
    body.loop = true;
    body.start(at);
    body.stop(at + 2.6);
    const bodyBand = filter(studio, "lowpass", 2400, 0.7);
    const bodyEnv = gain(studio, 0.0001);
    bodyEnv.gain.setValueAtTime(0.0001, at);
    bodyEnv.gain.exponentialRampToValueAtTime(0.3, at + 0.07);
    bodyEnv.gain.exponentialRampToValueAtTime(0.0001, at + 2.4);
    body.connect(bodyBand).connect(bodyEnv).connect(out);
    studio.sources.push(body);

    const thump = ctx.createOscillator();
    thump.type = "sine";
    thump.frequency.setValueAtTime(95, at);
    thump.frequency.exponentialRampToValueAtTime(42, at + 0.45);
    thump.start(at);
    thump.stop(at + 0.9);
    const thumpEnv = gain(studio, 0.0001);
    thumpEnv.gain.setValueAtTime(0.0001, at);
    thumpEnv.gain.exponentialRampToValueAtTime(0.22, at + 0.03);
    thumpEnv.gain.exponentialRampToValueAtTime(0.0001, at + 0.8);
    thump.connect(thumpEnv).connect(out);
    studio.sources.push(thump);

    const wash = ctx.createBufferSource();
    wash.buffer = brownNoise!;
    wash.loop = true;
    wash.start(at + 0.1);
    wash.stop(at + 3.8);
    const washBand = filter(studio, "lowpass", 700, 0.5);
    const washEnv = gain(studio, 0.0001);
    washEnv.gain.setValueAtTime(0.0001, at + 0.1);
    washEnv.gain.linearRampToValueAtTime(0.16, at + 0.6);
    washEnv.gain.exponentialRampToValueAtTime(0.0001, at + 3.6);
    wash.connect(washBand).connect(washEnv).connect(out);
    studio.sources.push(wash);
  };

  const roll = () => {
    crash(ctx.currentTime + 0.06);
    studio.timers.push(window.setTimeout(roll, 5200 + Math.random() * 3200));
  };
  roll();
}

// Deep storm: wind that gusts and rises in pitch, a veil of rain and spray, and
// distant thunder rolling under it.
function stormAmbience(studio: Studio) {
  const { ctx, out } = studio;

  const wind = noiseSource(studio, brownNoise!, 3.4);
  const windFilter = filter(studio, "lowpass", 520, 0.9);
  const windGain = gain(studio, 0.2);
  wind.connect(windFilter).connect(windGain).connect(out);
  lfo(studio, 0.052, 300, windFilter.frequency, 520);
  lfo(studio, 0.078, 0.08, windGain.gain);

  const rain = noiseSource(studio, whiteNoise!, 1.2);
  const rainFilter = filter(studio, "highpass", 3200, 0.5);
  const rainGain = gain(studio, 0.055);
  rain.connect(rainFilter).connect(rainGain).connect(out);
  lfo(studio, 0.14, 0.014, rainGain.gain);

  const spray = noiseSource(studio, whiteNoise!, 5.5);
  const sprayBand = filter(studio, "bandpass", 5200, 1.1);
  const sprayGain = gain(studio, 0.02);
  spray.connect(sprayBand).connect(sprayGain).connect(out);
  lfo(studio, 0.031, 0.016, sprayGain.gain);

  const rumble = (at: number) => {
    const burst = ctx.createBufferSource();
    burst.buffer = brownNoise!;
    burst.loop = true;
    burst.start(at);
    burst.stop(at + 4.4);
    const low = filter(studio, "lowpass", 140, 1.4);
    const env = gain(studio, 0.0001);
    env.gain.setValueAtTime(0.0001, at);
    env.gain.linearRampToValueAtTime(0.32, at + 0.4);
    env.gain.exponentialRampToValueAtTime(0.0001, at + 4.2);
    burst.connect(low).connect(env).connect(out);
    studio.sources.push(burst);

    const deep = ctx.createOscillator();
    deep.type = "sine";
    deep.frequency.setValueAtTime(46, at);
    deep.frequency.linearRampToValueAtTime(33, at + 2.5);
    deep.start(at);
    deep.stop(at + 3.6);
    const deepEnv = gain(studio, 0.0001);
    deepEnv.gain.setValueAtTime(0.0001, at);
    deepEnv.gain.linearRampToValueAtTime(0.15, at + 0.6);
    deepEnv.gain.exponentialRampToValueAtTime(0.0001, at + 3.4);
    deep.connect(deepEnv).connect(out);
    studio.sources.push(deep);
  };

  const reign = () => {
    rumble(ctx.currentTime + 0.2);
    studio.timers.push(window.setTimeout(reign, 9000 + Math.random() * 7000));
  };
  studio.timers.push(window.setTimeout(reign, 3500 + Math.random() * 2000));
}

const BUILDERS: Record<SoundId, (studio: Studio) => void> = {
  "wave-ambience": waveAmbience,
  "underwater-bubbles-audio": underwaterBubbles,
  "breaking-surf-audio": breakingSurf,
  "storm-ambience": stormAmbience,
};

/* ---------- playback ---------- */

function startVoice(id: SoundId): Voice {
  const ctx = ensureContext();
  const out = ctx.createGain();
  const now = ctx.currentTime;
  out.gain.setValueAtTime(0, now);
  out.gain.linearRampToValueAtTime(0.9, now + 0.3);
  out.connect(master!);

  const studio: Studio = { ctx, out, sources: [], timers: [] };
  BUILDERS[id](studio);

  return {
    stop: () => {
      for (const timer of studio.timers) window.clearTimeout(timer);
      studio.timers.length = 0;
      const at = ctx.currentTime;
      out.gain.cancelScheduledValues(at);
      out.gain.setValueAtTime(out.gain.value, at);
      out.gain.linearRampToValueAtTime(0, at + 0.35);
      window.setTimeout(() => {
        for (const source of studio.sources) {
          try {
            source.stop();
          } catch {
            // a one-shot voice that already ended on its own
          }
        }
        out.disconnect();
      }, 500);
    },
  };
}

export function toggleSound(id: SoundId) {
  if (playing?.id === id) {
    playing.voice.stop();
    playing = null;
    notify();
    return;
  }
  if (playing) {
    playing.voice.stop();
    playing = null;
  }
  playing = { id, voice: startVoice(id) };
  notify();
}

export function stopSound(id: SoundId) {
  if (playing?.id !== id) return;
  playing.voice.stop();
  playing = null;
  notify();
}

export function stopAll() {
  if (!playing) return;
  playing.voice.stop();
  playing = null;
  notify();
}
