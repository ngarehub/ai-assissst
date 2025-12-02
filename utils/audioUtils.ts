import { Blob } from '@google/genai';

export const float32ToInt16 = (float32Array: Float32Array): Int16Array => {
  const int16Array = new Int16Array(float32Array.length);
  for (let i = 0; i < float32Array.length; i++) {
    const s = Math.max(-1, Math.min(1, float32Array[i]));
    int16Array[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return int16Array;
};

export const createAudioBlob = (data: Float32Array, sampleRate: number = 16000): Blob => {
  const int16Data = float32ToInt16(data);
  const uint8Data = new Uint8Array(int16Data.buffer);
  
  let binary = '';
  const len = uint8Data.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(uint8Data[i]);
  }
  const base64 = btoa(binary);

  return {
    data: base64,
    mimeType: `audio/pcm;rate=${sampleRate}`,
  };
};

export const arrayBufferToBase64 = (buffer: ArrayBuffer): string => {
  let binary = '';
  const bytes = new Uint8Array(buffer);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
};

export const base64ToArrayBuffer = (base64: string): ArrayBuffer => {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
};