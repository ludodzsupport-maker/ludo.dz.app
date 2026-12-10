// Decode an MP3 to interleaved float WAV for independent analysis.
import fs from 'node:fs';
import { MPEGDecoder } from 'mpg123-decoder';

const input = process.argv[2];
if (!input) throw new Error('Usage: node decode.mjs <input.mp3> [output.wav]');
const output = process.argv[3] || input.replace(/\.mp3$/i, '.decoded.wav');
const decoder = new MPEGDecoder();
await decoder.ready;
const { channelData, sampleRate, samplesDecoded, errors } = decoder.decode(new Uint8Array(fs.readFileSync(input)));
const channels = channelData.length;
const dataBytes = samplesDecoded * channels * 4;
const wav = Buffer.alloc(44 + dataBytes);
wav.write('RIFF', 0);
wav.writeUInt32LE(36 + dataBytes, 4);
wav.write('WAVE', 8);
wav.write('fmt ', 12);
wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(3, 20);
wav.writeUInt16LE(channels, 22);
wav.writeUInt32LE(sampleRate, 24);
wav.writeUInt32LE(sampleRate * channels * 4, 28);
wav.writeUInt16LE(channels * 4, 32);
wav.writeUInt16LE(32, 34);
wav.write('data', 36);
wav.writeUInt32LE(dataBytes, 40);
for (let i = 0; i < samplesDecoded; i++) {
  for (let c = 0; c < channels; c++) {
    wav.writeFloatLE(channelData[c][i], 44 + (i * channels + c) * 4);
  }
}
fs.writeFileSync(output, wav);
console.log(JSON.stringify({
  input,
  output,
  sampleRate,
  channels,
  samplesDecoded,
  durationSeconds: samplesDecoded / sampleRate,
  decodeErrors: errors?.length || 0,
}));
