import React, { useEffect, useRef } from 'react';
import { TranscriptionItem, Suggestion, ConnectionState } from '../types';
import Visualizer from './Visualizer';

interface LiveHUDProps {
  transcription: TranscriptionItem[];
  suggestions: Suggestion[];
  connectionState: ConnectionState;
  onDisconnect: () => void;
  audioAnalyser: AnalyserNode | null;
  toggleMute: () => void;
  isMuted: boolean;
  toggleScreenShare: () => void;
  isScreenSharing: boolean;
}

const LiveHUD: React.FC<LiveHUDProps> = ({
  transcription,
  suggestions,
  connectionState,
  onDisconnect,
  audioAnalyser,
  toggleMute,
  isMuted,
  toggleScreenShare,
  isScreenSharing
}) => {
  const transcriptRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (transcriptRef.current) {
      transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight;
    }
  }, [transcription]);

  return (
    <div className="flex h-screen bg-gray-950 text-white overflow-hidden">
      {/* Left Sidebar: Live Transcript */}
      <div className="w-1/3 border-r border-gray-800 flex flex-col bg-gray-900/50 backdrop-blur-sm">
        <div className="p-4 border-b border-gray-800 flex justify-between items-center">
          <h2 className="text-xs font-bold uppercase tracking-widest text-gray-400">Live Transcript</h2>
          <div className={`h-2 w-2 rounded-full ${connectionState === ConnectionState.CONNECTED ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`} />
        </div>
        <div 
          ref={transcriptRef} 
          className="flex-1 overflow-y-auto p-4 space-y-4"
        >
          {transcription.length === 0 && (
            <div className="text-gray-600 text-sm italic text-center mt-10">Waiting for audio input...</div>
          )}
          {transcription.map((item) => (
            <div key={item.id} className={`flex flex-col ${item.speaker === 'user' ? 'items-end' : 'items-start'}`}>
              <div className={`max-w-[85%] rounded-lg p-3 text-sm ${
                item.speaker === 'user' 
                  ? 'bg-gray-800 text-gray-200 rounded-br-none' 
                  : 'bg-primary-900/30 border border-primary-500/30 text-primary-100 rounded-bl-none'
              }`}>
                {item.text}
              </div>
              <span className="text-[10px] text-gray-600 mt-1 uppercase">{item.speaker}</span>
            </div>
          ))}
        </div>
        
        {/* Audio Visualizer Area */}
        <div className="p-4 border-t border-gray-800 bg-gray-900">
           <div className="text-[10px] text-gray-500 uppercase mb-2">Audio Input Signal</div>
           <Visualizer analyser={audioAnalyser} isActive={connectionState === ConnectionState.CONNECTED} />
        </div>
      </div>

      {/* Right Main Area: Context & Suggestions */}
      <div className="flex-1 flex flex-col relative bg-gradient-to-br from-gray-950 to-gray-900">
        
        {/* Top Control Bar */}
        <div className="absolute top-4 right-4 z-50 flex gap-2">
          <button 
            onClick={toggleScreenShare}
            className={`px-3 py-2 rounded-md text-xs font-bold border transition-colors flex items-center gap-2 ${
              isScreenSharing 
              ? 'bg-red-500/20 border-red-500 text-red-400 hover:bg-red-500/30' 
              : 'bg-gray-800 border-gray-700 text-gray-300 hover:bg-gray-700'
            }`}
          >
            {isScreenSharing ? (
              <>
                 <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>
                 Stop Sharing
              </>
            ) : (
              <>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>
                Share Screen Context
              </>
            )}
          </button>
          
          <button 
            onClick={toggleMute}
            className={`px-3 py-2 rounded-md text-xs font-bold border transition-colors ${
              isMuted 
              ? 'bg-yellow-500/20 border-yellow-500 text-yellow-400' 
              : 'bg-gray-800 border-gray-700 text-gray-300 hover:bg-gray-700'
            }`}
          >
            {isMuted ? 'UNMUTE AI' : 'MUTE AI'}
          </button>
          <button 
            onClick={onDisconnect}
            className="px-3 py-2 rounded-md text-xs font-bold bg-red-900/50 border border-red-800 text-red-400 hover:bg-red-900/80 transition-colors"
          >
            DISCONNECT
          </button>
        </div>

        {/* Suggestions Stream - Cluely Style */}
        <div className="flex-1 p-8 pt-20 flex flex-col justify-end space-y-4">
          
          <div className="text-center mb-10 opacity-30 pointer-events-none">
            <h3 className="text-4xl font-bold tracking-tighter text-gray-700">INFLOW</h3>
          </div>

          <div className="space-y-4 max-w-3xl mx-auto w-full">
             {suggestions.length === 0 && (
               <div className="text-center p-10 border-2 border-dashed border-gray-800 rounded-xl">
                 <p className="text-gray-500">AI is listening for context cues...</p>
               </div>
             )}
             
             {suggestions.map((suggestion) => (
                <div 
                  key={suggestion.id}
                  className="bg-gray-800/80 border-l-4 border-accent-500 rounded-r-lg p-5 shadow-xl backdrop-blur-md transform transition-all hover:scale-[1.01] animate-[fadeIn_0.5s_ease-out]"
                >
                  <div className="flex justify-between items-start mb-2">
                    <span className="text-[10px] uppercase font-bold text-accent-400 tracking-wider">
                      {suggestion.type}
                    </span>
                    <span className="text-[10px] text-gray-500">JUST NOW</span>
                  </div>
                  <p className="text-lg text-white font-medium leading-relaxed">
                    {suggestion.text}
                  </p>
                </div>
             ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default LiveHUD;