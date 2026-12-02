// Sound effects, generated with the Web Audio API — no audio files, nothing over the
// network. The context is created on the first user gesture (a key or a click), so the
// browser's autoplay rules never block it. M toggles mute; every method is a no-op when
// audio is unavailable, so the game never depends on sound.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.15;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  /** One tone: a sine or triangle voice that slides from `from` to `to` over `dur` seconds. */
  function tone(from, to, dur, type, volume, delay) {
    if (!ensure() || muted) return;
    try {
      const start = context.currentTime + (delay || 0);
      const voice = context.createOscillator();
      const gain = context.createGain();
      voice.type = type;
      voice.frequency.setValueAtTime(from, start);
      if (to !== from) voice.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + dur);
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      voice.connect(gain);
      gain.connect(master);
      voice.start(start);
      voice.stop(start + dur + 0.02);
    } catch {
      // Sound is decoration: a failure here must never stop the game.
    }
  }

  return {
    /** Call on any user gesture so the context exists before the first effect. */
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    /** A shard caught: a bright blip that climbs a little with the combo. */
    catch(combo) {
      const base = 520 + Math.min(combo, 5) * 60;
      tone(base, base * 1.5, 0.09, 'sine', 0.5, 0);
    },
    /** A supernova caught: a quick golden arpeggio. */
    supernova() {
      tone(660, 660, 0.08, 'triangle', 0.5, 0);
      tone(880, 880, 0.08, 'triangle', 0.5, 0.07);
      tone(1320, 1320, 0.14, 'triangle', 0.45, 0.14);
    },
    /** Debris hit: a low thud that falls away. */
    hit() {
      tone(180, 55, 0.22, 'sawtooth', 0.55, 0);
    },
    /** The pulse: a fast upward sweep. */
    pulse() {
      tone(240, 980, 0.18, 'sine', 0.5, 0);
    },
    /** A new wave: a soft two-note chime. */
    wave() {
      tone(440, 440, 0.1, 'sine', 0.35, 0);
      tone(660, 660, 0.16, 'sine', 0.35, 0.1);
    },
    /** Game over: three notes stepping down. */
    over() {
      tone(392, 392, 0.14, 'triangle', 0.45, 0);
      tone(311, 311, 0.14, 'triangle', 0.45, 0.14);
      tone(233, 233, 0.28, 'triangle', 0.45, 0.28);
    },
  };
}
