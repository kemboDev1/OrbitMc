import fs from 'fs';
import path from 'path';

const sampleRate = 44100;
const durationSec = 32;
const totalSamples = sampleRate * durationSec;
const numChannels = 2;

const buffer = Buffer.alloc(44 + totalSamples * numChannels * 2);

// WAV header
buffer.write('RIFF', 0);
buffer.writeUInt32LE(36 + totalSamples * numChannels * 2, 4);
buffer.write('WAVE', 8);
buffer.write('fmt ', 12);
buffer.writeUInt32LE(16, 16);
buffer.writeUInt16LE(1, 20);
buffer.writeUInt16LE(numChannels, 22);
buffer.writeUInt32LE(sampleRate, 24);
buffer.writeUInt32LE(sampleRate * numChannels * 2, 28);
buffer.writeUInt16LE(numChannels * 2, 32);
buffer.writeUInt16LE(16, 34);
buffer.write('data', 36);
buffer.writeUInt32LE(totalSamples * numChannels * 2, 40);

// Warm uplifting SaaS synth chords (Cm9 -> Abmaj7 -> Ebmaj7 -> Bb6)
const chords = [
  [130.81, 196.0, 233.08, 293.66, 311.13],
  [103.83, 155.56, 196.0, 246.94, 311.13],
  [155.56, 233.08, 293.66, 349.23, 392.0],
  [116.54, 174.61, 233.08, 293.66, 392.0],
];

const transitions = [0, 5, 12, 18, 25];

for (let i = 0; i < totalSamples; i++) {
  const t = i / sampleRate;
  const bar = Math.floor(t / 2) % chords.length;
  const beatPos = (t * 2) % 1; // 120 BPM
  const chord = chords[bar];

  // Smooth master fade-in and fade-out
  const fadeIn = Math.min(1, t / 0.8);
  const fadeOut = Math.min(1, (durationSec - t) / 1.4);
  const master = fadeIn * fadeOut;

  // Lush stereo synth pad
  let padL = 0;
  let padR = 0;
  const barEnv = Math.sin(Math.PI * Math.min(1, ((t % 2) / 2) * 0.92 + 0.04));
  for (let c = 0; c < chord.length; c++) {
    const f = chord[c];
    const detune = (c % 2 === 0 ? 1 : -1) * 0.0025;
    const s1 = Math.sin(2 * Math.PI * f * (1 + detune) * t);
    const s2 = Math.sin(2 * Math.PI * f * (1 - detune) * t);
    padL += s1 * (0.042 / chord.length);
    padR += s2 * (0.042 / chord.length);
  }
  const padGain = 0.65 + 0.35 * barEnv;

  // Soft kick / sub pulse on beats
  const kickEnv = Math.exp(-beatPos * 14);
  const kickFreq = 48 + 70 * Math.exp(-beatPos * 35);
  const kick = Math.sin(2 * Math.PI * kickFreq * t) * kickEnv * 0.17;

  // Subtle arpeggio sparkle
  const arpStep = Math.floor(t * 4) % chord.length;
  const arpPhase = (t * 4) % 1;
  const arpEnv = Math.exp(-arpPhase * 8);
  const arpFreq = chord[arpStep] * 2;
  const arp = Math.sin(2 * Math.PI * arpFreq * t) * arpEnv * 0.045;

  // Crisp transition chime on scene cuts
  let chime = 0;
  for (const tr of transitions) {
    const dt = t - tr;
    if (dt >= 0 && dt < 0.75) {
      const cEnv = Math.exp(-dt * 5.5) * Math.min(1, dt * 40);
      chime += (Math.sin(2 * Math.PI * 783.99 * dt) + 0.5 * Math.sin(2 * Math.PI * 1174.66 * dt)) * cEnv * 0.08;
    }
  }

  const l = Math.max(-0.95, Math.min(0.95, (padL * padGain + kick + arp * 0.9 + chime) * master));
  const r = Math.max(-0.95, Math.min(0.95, (padR * padGain + kick + arp * 1.1 + chime) * master));

  buffer.writeInt16LE(Math.round(l * 32767), 44 + i * 4);
  buffer.writeInt16LE(Math.round(r * 32767), 44 + i * 4 + 2);
}

const outDir = path.join(process.cwd(), 'promo-video', 'public');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'bgm.wav'), buffer);
console.log('Generated promo-video/public/bgm.wav:', buffer.length, 'bytes');
