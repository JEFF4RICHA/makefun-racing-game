// Sound, all synthesised with WebAudio: an engine hum that follows speed,
// a skid hiss, and countdown beeps. No audio files, nothing fetched.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let skidGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      ctx = new AudioCtx();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'square';
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engineOsc.connect(filter);
      engineOsc2.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      engineOsc2.start();
      // Skid: looped noise through a band-pass.
      const len = ctx.sampleRate * 1;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1400;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      noise.connect(band);
      band.connect(skidGain);
      skidGain.connect(ctx.destination);
      noise.start();
      return true;
    } catch {
      return false;
    }
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    setMuted(value) {
      muted = value;
      if (engineGain) engineGain.gain.value = 0;
      if (skidGain) skidGain.gain.value = 0;
    },
    isMuted() {
      return muted;
    },
    /** Call every frame with the player's speed and whether it is drifting. */
    update(speed, drifting, racing) {
      if (!ctx || muted || !racing) {
        if (engineGain) engineGain.gain.value = 0;
        if (skidGain) skidGain.gain.value = 0;
        return;
      }
      const ratio = Math.min(1, Math.abs(speed) / 445);
      const freq = 55 + ratio * 165;
      engineOsc.frequency.value = freq;
      engineOsc2.frequency.value = freq * 1.5 + 3;
      engineGain.gain.value = 0.045 + ratio * 0.05;
      skidGain.gain.value = drifting ? 0.05 : 0;
    },
    beep(final) {
      if (!ensure() || muted) return;
      try {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = final ? 880 : 440;
        gain.gain.setValueAtTime(0.12, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (final ? 0.5 : 0.18));
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + (final ? 0.5 : 0.18));
      } catch {
        // Sound is garnish: never let it break the game.
      }
    },
  };
}
