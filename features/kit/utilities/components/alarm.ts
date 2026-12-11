/** A short three-beep alarm made with Web Audio (no sound file to download). */
export function playAlarm(): void {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [0, 0.35, 0.7].forEach((at) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + at);
      gain.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + 0.25);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + at);
      osc.stop(ctx.currentTime + at + 0.3);
    });
    setTimeout(() => void ctx.close(), 1500);
  } catch {
    /* audio unavailable: the visual cue still shows */
  }
}

export const CARD = "rounded-[18px] bg-surface-container-lowest shadow-sm";
export const BTN =
  "inline-flex items-center justify-center gap-1.5 h-11 px-5 rounded-full text-body-md font-medium bg-surface-container hover:bg-surface-container-high text-on-surface transition-colors disabled:opacity-40";
export const BTN_MAIN =
  "inline-flex items-center justify-center gap-1.5 h-11 px-6 rounded-full text-body-md font-medium bg-on-surface text-surface hover:opacity-90 transition-opacity";
