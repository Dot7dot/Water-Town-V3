// Short pentatonic water chimes, created only after enabling sound.
let context;
export function chime(notes) {
  if (!window.AudioContext) return;
  context ||= new AudioContext();
  if (context.state === 'suspended') context.resume();
  notes.forEach((freq, i) => {
    const at = context.currentTime + i * 0.145;
    const bell = context.createOscillator();
    const gain = context.createGain();
    bell.frequency.value = freq;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.065, at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.7);
    bell.connect(gain).connect(context.destination);
    bell.start(at);
    bell.stop(at + 1.8);
  });
}
