let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  return audioCtx;
}

/**
 * Plays a quick, pleasant electronic beep for adding an item to the cart.
 */
export function playAddToCartSound() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);

    // Modern professional receipt scanner chirp
    osc.type = 'sine';
    const now = ctx.currentTime;
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.08);

    // Short decay
    gainNode.gain.setValueAtTime(0.1, now); // Comfortable volume
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.start(now);
    osc.stop(now + 0.08);
  } catch (error) {
    console.warn("Audio play failed (add to cart):", error);
  }
}

/**
 * Plays an upbeat double-chime (success sound) for sales finalization.
 */
export function playSaleSuccessSound() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    const now = ctx.currentTime;

    // First note: Warm introductory tone
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(523.25, now); // C5
    gain1.gain.setValueAtTime(0.12, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    
    osc1.start(now);
    osc1.stop(now + 0.15);

    // Second note: High resolution pure octave/major interval staggered sound
    setTimeout(() => {
      try {
        const freshCtx = getAudioContext();
        if (!freshCtx || freshCtx.state === 'closed') return;
        const now2 = freshCtx.currentTime;
        const osc2 = freshCtx.createOscillator();
        const gain2 = freshCtx.createGain();
        osc2.connect(gain2);
        gain2.connect(freshCtx.destination);

        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(659.25, now2); // E5
        osc2.frequency.exponentialRampToValueAtTime(783.99, now2 + 0.15); // slide up to G5
        gain2.gain.setValueAtTime(0.12, now2);
        gain2.gain.exponentialRampToValueAtTime(0.001, now2 + 0.22);

        osc2.start(now2);
        osc2.stop(now2 + 0.22);
      } catch (e) {
        // Fallback or silent fail if context state was closed mid-play
      }
    }, 80);

  } catch (error) {
    console.warn("Audio play failed (sale success):", error);
  }
}
