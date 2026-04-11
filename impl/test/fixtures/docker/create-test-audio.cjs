// Create a minimal WAV file (2 seconds of silence at 8000Hz mono 16-bit)
const fs = require('fs');
const path = require('path');

const sampleRate = 8000;
const numChannels = 1;
const bitsPerSample = 16;
const duration = 2; // seconds
const numSamples = sampleRate * duration;
const dataSize = numSamples * numChannels * (bitsPerSample / 8);
const headerSize = 44;
const fileSize = headerSize + dataSize;

const buffer = Buffer.alloc(fileSize);
let offset = 0;

// RIFF header
buffer.write('RIFF', offset); offset += 4;
buffer.writeUInt32LE(fileSize - 8, offset); offset += 4;
buffer.write('WAVE', offset); offset += 4;

// fmt subchunk
buffer.write('fmt ', offset); offset += 4;
buffer.writeUInt32LE(16, offset); offset += 4; // subchunk1 size
buffer.writeUInt16LE(1, offset); offset += 2;  // audio format (PCM)
buffer.writeUInt16LE(numChannels, offset); offset += 2;
buffer.writeUInt32LE(sampleRate, offset); offset += 4;
buffer.writeUInt32LE(sampleRate * numChannels * bitsPerSample / 8, offset); offset += 4;
buffer.writeUInt16LE(numChannels * bitsPerSample / 8, offset); offset += 2;
buffer.writeUInt16LE(bitsPerSample, offset); offset += 2;

// data subchunk
buffer.write('data', offset); offset += 4;
buffer.writeUInt32LE(dataSize, offset); offset += 4;

// Silence (all zeros already from Buffer.alloc)

fs.writeFileSync(path.join(__dirname, 'silence.wav'), buffer);
console.log('Created silence.wav', fileSize, 'bytes');
