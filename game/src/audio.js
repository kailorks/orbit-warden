// Sound, synthesised with the Web Audio API (no sound files): a soft blip per bolt, pops for kills
// pitched by enemy size, a rising chime for chains, a deep thump for a lost life, a swell for the
// flare and a slow two-note pulse under play that quickens with the wave. M mutes.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;
  let shotGate = 0;
  let pulseTimer = 0;
  let pulseStep = 0;

  function ensure() {
    if (context !== null) return true;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return false;
    context = new Context();
    master = context.createGain();
    master.gain.value = 0.32;
    master.connect(context.destination);
    return true;
  }

  function tone({ freq, to = freq, time = 0.1, type = 'square', gain = 0.2, delay = 0 }) {
    if (context === null || muted) return;
    const start = context.currentTime + delay;
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + time);
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.0005, start + time);
    osc.connect(amp).connect(master);
    osc.start(start);
    osc.stop(start + time + 0.02);
  }

  function noise(time, gain, cutoff) {
    if (context === null || muted) return;
    const length = Math.floor(context.sampleRate * time);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const amp = context.createGain();
    amp.gain.value = gain;
    source.connect(filter).connect(amp).connect(master);
    source.start();
  }

  const SIZE_PITCH = { mote: 660, spore: 880, weaver: 740, lancer: 520, seeder: 440, bulwark: 300, maw: 90, wyrm: 70, coil: 360 };
  const BIG = new Set(['maw', 'wyrm']);

  /** Plays the sounds for this frame's world events. */
  function play(events, chain) {
    for (const event of events) {
      switch (event.type) {
        case 'shoot':
          shotGate += 1;
          if (shotGate % 2 === 0) tone({ freq: 1400, to: 900, time: 0.05, type: 'triangle', gain: 0.05 });
          break;
        case 'kill': {
          const pitch = SIZE_PITCH[event.kind] ?? 600;
          const big = BIG.has(event.kind);
          tone({ freq: pitch * (1 + Math.min(chain, 40) * 0.02), to: pitch * 0.4, time: big ? 1.2 : 0.16, type: 'square', gain: 0.12 });
          noise(big ? 1.2 : 0.12, big ? 0.5 : 0.18, big ? 900 : 2600);
          break;
        }
        case 'hit':
          tone({ freq: 300, to: 220, time: 0.05, type: 'square', gain: 0.06 });
          break;
        case 'deflect':
          tone({ freq: 2200, to: 1800, time: 0.06, type: 'sine', gain: 0.08 });
          break;
        case 'graze':
          tone({ freq: 1800, to: 2600, time: 0.08, type: 'sine', gain: 0.07 });
          break;
        case 'flare':
          tone({ freq: 120, to: 1200, time: 0.5, type: 'sawtooth', gain: 0.16 });
          noise(0.6, 0.3, 4000);
          break;
        case 'lifeLost':
          tone({ freq: 220, to: 40, time: 0.7, type: 'sawtooth', gain: 0.25 });
          noise(0.5, 0.4, 700);
          break;
        case 'lancerDash':
          tone({ freq: 900, to: 300, time: 0.18, type: 'sawtooth', gain: 0.08 });
          break;
        case 'mawSpit':
          tone({ freq: 180, to: 90, time: 0.25, type: 'square', gain: 0.1 });
          break;
        case 'wyrmRears':
          tone({ freq: 140, to: 420, time: 0.9, type: 'sawtooth', gain: 0.14 });
          break;
        case 'draft':
          [659, 880].forEach((freq, index) => tone({ freq, time: 0.12, type: 'sine', gain: 0.1, delay: index * 0.1 }));
          break;
        case 'boon':
          [523, 784, 1047, 1568].forEach((freq, index) => tone({ freq, time: 0.12, type: 'square', gain: 0.07, delay: index * 0.06 }));
          break;
        case 'ward':
          tone({ freq: 1200, to: 600, time: 0.4, type: 'triangle', gain: 0.14 });
          break;
        case 'bossArrives':
          tone({ freq: 70, to: 50, time: 1.6, type: 'sawtooth', gain: 0.25 });
          break;
        case 'wave':
          [523, 659, 784].forEach((freq, index) => tone({ freq, time: 0.14, type: 'triangle', gain: 0.12, delay: index * 0.09 }));
          break;
        case 'waveClear':
          [784, 988, 1175, 1568].forEach((freq, index) => tone({ freq, time: 0.16, type: 'triangle', gain: 0.12, delay: index * 0.08 }));
          break;
        case 'extraLife':
          [988, 1319, 1976].forEach((freq, index) => tone({ freq, time: 0.12, type: 'square', gain: 0.08, delay: index * 0.07 }));
          break;
        case 'gameOver':
          [392, 330, 262, 196].forEach((freq, index) => tone({ freq, time: 0.3, type: 'triangle', gain: 0.14, delay: index * 0.22 }));
          break;
        default:
          break;
      }
    }
  }

  /** The heartbeat under play: two low notes, quicker on later waves. */
  function pulse(dt, wave, playing) {
    if (!playing || context === null || muted) return;
    pulseTimer -= dt;
    if (pulseTimer > 0) return;
    pulseTimer = Math.max(0.28, 0.62 - wave * 0.025);
    pulseStep += 1;
    tone({ freq: pulseStep % 2 === 0 ? 55 : 49, time: 0.22, type: 'triangle', gain: 0.18 });
  }

  return {
    unlock: () => {
      if (ensure() && context.state === 'suspended') context.resume();
    },
    play,
    pulse,
    toggleMute: () => {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
  };
}
