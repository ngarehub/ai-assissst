import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { ContextData, ConnectionState, TranscriptionItem, Suggestion } from './types';
import ContextSetup from './components/ContextSetup';
import LiveHUD from './components/LiveHUD';
import { createAudioBlob, base64ToArrayBuffer } from './utils/audioUtils';

const API_KEY = process.env.API_KEY || ''; // Ensure this is set in your environment
const MODEL = 'gemini-2.5-flash-native-audio-preview-09-2025';

function App() {
  const [connectionState, setConnectionState] = useState<ConnectionState>(ConnectionState.DISCONNECTED);
  const [contextData, setContextData] = useState<ContextData | null>(null);
  
  // UI State
  const [transcriptions, setTranscriptions] = useState<TranscriptionItem[]>([]);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [audioAnalyser, setAudioAnalyser] = useState<AnalyserNode | null>(null);
  const [isAiMuted, setIsAiMuted] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);

  // Audio Refs
  const audioContextRef = useRef<AudioContext | null>(null);
  const inputStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  // Screen Capture Refs
  const videoElementRef = useRef<HTMLVideoElement | null>(null);
  const canvasElementRef = useRef<HTMLCanvasElement | null>(null);
  const screenShareIntervalRef = useRef<number | null>(null);

  // Gemini Session Ref - VERY IMPORTANT to avoid stale closures
  const sessionPromiseRef = useRef<Promise<any> | null>(null);

  useEffect(() => {
    // Cleanup on unmount
    return () => {
      stopSession();
    };
  }, []);

  const startSession = async (data: ContextData) => {
    if (!API_KEY) {
      alert("Please provide a valid API Key in the environment.");
      return;
    }

    setContextData(data);
    setConnectionState(ConnectionState.CONNECTING);

    try {
      const ai = new GoogleGenAI({ apiKey: API_KEY });
      
      // Initialize Audio Contexts
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      audioContextRef.current = new AudioContext({ sampleRate: 16000 });
      outputAudioContextRef.current = new AudioContext({ sampleRate: 24000 });
      
      // Setup Analyser
      const analyser = audioContextRef.current.createAnalyser();
      analyser.fftSize = 256;
      setAudioAnalyser(analyser);

      // System Instructions
      const systemInstruction = `
        You are an elite, discreet real-time interview coach and meeting copilot named "Inflow". 
        
        CONTEXT:
        Job Description: ${data.jobDescription}
        My Resume: ${data.resume}
        Notes: ${data.notes}

        YOUR GOAL:
        Listen to the interview in real-time.
        1. If the user is speaking, listen silently.
        2. If the interviewer is speaking (or there is silence), and a difficult question is asked, provide concise, high-impact bullet points on what I should say.
        3. Keep your audio output very short and whisper-like or conversational if I ask you a direct question.
        4. MOST IMPORTANTLY: Generate "Suggestions" in your textual output format regularly to guide me.
        
        When you respond, prioritize giving me "Content Cues" - specific facts from my resume that match the question.
      `;

      // Connect to Gemini Live
      const sessionPromise = ai.live.connect({
        model: MODEL,
        config: {
          responseModalities: [Modality.AUDIO], // We must use AUDIO for live interaction
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
          },
          systemInstruction: systemInstruction,
          inputAudioTranscription: {},
          outputAudioTranscription: {} 
        },
        callbacks: {
          onopen: () => {
            console.log('Gemini Live Connected');
            setConnectionState(ConnectionState.CONNECTED);
            startAudioStream();
          },
          onmessage: (message: LiveServerMessage) => {
            handleServerMessage(message);
          },
          onclose: () => {
            console.log('Gemini Live Closed');
            setConnectionState(ConnectionState.DISCONNECTED);
          },
          onerror: (err) => {
            console.error('Gemini Live Error', err);
            setConnectionState(ConnectionState.ERROR);
          }
        }
      });

      sessionPromiseRef.current = sessionPromise;

    } catch (error) {
      console.error("Failed to start session:", error);
      setConnectionState(ConnectionState.ERROR);
    }
  };

  const startAudioStream = async () => {
    if (!audioContextRef.current || !sessionPromiseRef.current) return;

    try {
      inputStreamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      const source = audioContextRef.current.createMediaStreamSource(inputStreamRef.current);
      
      // Connect visualizer
      if (audioAnalyser) {
        source.connect(audioAnalyser);
      }

      // Process audio for Gemini
      // Buffer size 4096 = ~256ms latency at 16kHz
      processorRef.current = audioContextRef.current.createScriptProcessor(4096, 1, 1);
      
      processorRef.current.onaudioprocess = (e) => {
        const inputData = e.inputBuffer.getChannelData(0);
        const blob = createAudioBlob(inputData);
        
        // Send to Gemini
        sessionPromiseRef.current?.then(session => {
           session.sendRealtimeInput({ media: blob });
        });
      };

      source.connect(processorRef.current);
      processorRef.current.connect(audioContextRef.current.destination);

    } catch (err) {
      console.error("Microphone access denied:", err);
      setConnectionState(ConnectionState.ERROR);
    }
  };

  const startScreenShare = async () => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      setIsScreenSharing(true);
      
      // Setup hidden video element to draw frames from
      const video = document.createElement('video');
      video.srcObject = stream;
      video.play();
      videoElementRef.current = video;

      const canvas = document.createElement('canvas');
      canvasElementRef.current = canvas;

      // Send frame every 1 second (1 FPS is enough for context)
      screenShareIntervalRef.current = window.setInterval(async () => {
        if (!videoElementRef.current || !canvasElementRef.current || !sessionPromiseRef.current) return;
        
        const width = videoElementRef.current.videoWidth;
        const height = videoElementRef.current.videoHeight;
        
        if (width === 0 || height === 0) return;

        // Resize to something manageable for bandwidth (e.g. 640px width)
        const scale = Math.min(640 / width, 1);
        canvasElementRef.current.width = width * scale;
        canvasElementRef.current.height = height * scale;

        const ctx = canvasElementRef.current.getContext('2d');
        if (ctx) {
           ctx.drawImage(videoElementRef.current, 0, 0, canvasElementRef.current.width, canvasElementRef.current.height);
           const base64 = canvasElementRef.current.toDataURL('image/jpeg', 0.5).split(',')[1];
           
           sessionPromiseRef.current.then(session => {
              session.sendRealtimeInput({ 
                media: { 
                  mimeType: 'image/jpeg', 
                  data: base64 
                } 
              });
           });
        }
      }, 1000);

      stream.getVideoTracks()[0].onended = () => {
        stopScreenShare();
      };

    } catch (err) {
      console.error("Screen share failed", err);
      setIsScreenSharing(false);
    }
  };

  const stopScreenShare = () => {
    if (screenShareIntervalRef.current) {
      clearInterval(screenShareIntervalRef.current);
    }
    if (videoElementRef.current && videoElementRef.current.srcObject) {
      const stream = videoElementRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
    }
    setIsScreenSharing(false);
    videoElementRef.current = null;
    canvasElementRef.current = null;
  };

  const handleServerMessage = async (message: LiveServerMessage) => {
    const { serverContent } = message;
    if (!serverContent) return;

    // 1. Handle Transcriptions (User & Model)
    if (serverContent.modelTurn) {
        // Model turn implies audio output mostly, but we use the outputTranscription if available
        // Usually Live API sends audio chunks
    }

    if (serverContent.outputTranscription?.text) {
       // This is what the model said (or thought)
       // We treat short sentences as suggestions if they are imperative
       const text = serverContent.outputTranscription.text;
       addTranscription('assistant', text);
       
       // Heuristic: If text is short or bullet-like, add to suggestions
       if (text.length > 5 && text.length < 200) {
         addSuggestion(text);
       }
    }
    
    if (serverContent.inputTranscription?.text) {
      // This is what the user (me) said
      addTranscription('user', serverContent.inputTranscription.text);
    }

    // 2. Handle Audio Output (Playback)
    // We only play audio if not muted
    if (!isAiMuted && serverContent.modelTurn) {
      const parts = serverContent.modelTurn.parts;
      for (const part of parts) {
        if (part.inlineData && part.inlineData.data) {
          playAudioChunk(part.inlineData.data);
        }
      }
    }

    // 3. Handle Interruptions
    if (serverContent.interrupted) {
       stopAudioPlayback();
    }
  };

  const playAudioChunk = async (base64Data: string) => {
    if (!outputAudioContextRef.current) return;
    
    try {
      const arrayBuffer = base64ToArrayBuffer(base64Data);
      
      // Decode raw PCM? No, Gemini returns PCM via session usually, but the example shows manual decode.
      // However, the example uses a custom decodeAudioData.
      // Let's implement a standard PCM decode for the format Gemini sends (PCM 24kHz usually for output).
      // The prompt examples use 24000 for output context.
      
      const audioBuffer = await decodeAudioData(arrayBuffer, outputAudioContextRef.current);

      const source = outputAudioContextRef.current.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(outputAudioContextRef.current.destination);
      
      const now = outputAudioContextRef.current.currentTime;
      // Schedule next chunk
      const startTime = Math.max(now, nextStartTimeRef.current);
      source.start(startTime);
      nextStartTimeRef.current = startTime + audioBuffer.duration;
      
      source.onended = () => {
        sourcesRef.current.delete(source);
      };
      sourcesRef.current.add(source);

    } catch (e) {
      console.error("Error playing audio chunk", e);
    }
  };

  // Helper to decode raw PCM (16-bit little endian, usually 24kHz for model output)
  const decodeAudioData = (arrayBuffer: ArrayBuffer, ctx: AudioContext): AudioBuffer => {
      const dataView = new DataView(arrayBuffer);
      const float32 = new Float32Array(arrayBuffer.byteLength / 2);
      for (let i = 0; i < float32.length; i++) {
        float32[i] = dataView.getInt16(i * 2, true) / 32768; // Convert Int16 to Float32
      }
      
      const buffer = ctx.createBuffer(1, float32.length, 24000); // Model output is 24kHz
      buffer.getChannelData(0).set(float32);
      return buffer;
  };

  const stopAudioPlayback = () => {
    sourcesRef.current.forEach(source => source.stop());
    sourcesRef.current.clear();
    nextStartTimeRef.current = 0;
  };

  const addTranscription = (speaker: 'user' | 'assistant', text: string) => {
    // Debounce or aggregate logic could go here, for now simple append
    if (!text.trim()) return;
    
    setTranscriptions(prev => {
      const last = prev[prev.length - 1];
      // Append to last if same speaker and recent
      if (last && last.speaker === speaker && (new Date().getTime() - last.timestamp.getTime() < 2000)) {
         return [...prev.slice(0, -1), { ...last, text: last.text + " " + text }];
      }
      return [...prev, { id: Date.now().toString(), speaker, text, timestamp: new Date() }];
    });
  };

  const addSuggestion = (text: string) => {
     setSuggestions(prev => [
       { id: Date.now().toString(), text, type: text.length < 50 ? 'fact' : 'soft-skill' },
       ...prev
     ].slice(0, 5)); // Keep last 5
  };

  const stopSession = () => {
    // 1. Disconnect Gemini
    // sessionPromiseRef.current is a promise, we can't "cancel" it easily but we can close via connection
    // The library doesn't expose a clean 'close' on the promise wrapper easily in the new SDK unless we kept the session obj
    // We rely on window reload or just stopping inputs for MVP if SDK lacks explicit close on the `connect` return.
    // Actually, looking at docs: session.close() is available on the resolved session.
    
    sessionPromiseRef.current?.then(session => {
        // Not all type definitions might expose close immediately in previews, but let's try
        // If not available, we just stop sending data.
        // @ts-ignore
        if (session.close) session.close();
    });

    // 2. Stop Audio
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (inputStreamRef.current) {
      inputStreamRef.current.getTracks().forEach(track => track.stop());
      inputStreamRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
    }

    // 3. Stop Screen
    stopScreenShare();

    setConnectionState(ConnectionState.DISCONNECTED);
    setTranscriptions([]);
    setSuggestions([]);
  };

  return (
    <div className="min-h-screen bg-gray-950 text-white font-sans selection:bg-primary-500 selection:text-white">
      {connectionState === ConnectionState.DISCONNECTED || connectionState === ConnectionState.CONNECTING ? (
        <div className="flex items-center justify-center min-h-screen bg-[url('https://picsum.photos/1920/1080?blur=10')] bg-cover bg-center">
          <div className="absolute inset-0 bg-gray-950/90 backdrop-blur-sm"></div>
          <div className="relative z-10 w-full px-4">
             <ContextSetup onStart={startSession} isConnecting={connectionState === ConnectionState.CONNECTING} />
          </div>
        </div>
      ) : (
        <LiveHUD 
          transcription={transcriptions}
          suggestions={suggestions}
          connectionState={connectionState}
          onDisconnect={stopSession}
          audioAnalyser={audioAnalyser}
          toggleMute={() => setIsAiMuted(!isAiMuted)}
          isMuted={isAiMuted}
          toggleScreenShare={isScreenSharing ? stopScreenShare : startScreenShare}
          isScreenSharing={isScreenSharing}
        />
      )}
    </div>
  );
}

export default App;