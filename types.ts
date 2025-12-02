export interface ContextData {
  jobDescription: string;
  resume: string;
  notes: string;
}

export interface TranscriptionItem {
  id: string;
  speaker: 'user' | 'assistant';
  text: string;
  timestamp: Date;
}

export enum ConnectionState {
  DISCONNECTED = 'DISCONNECTED',
  CONNECTING = 'CONNECTING',
  CONNECTED = 'CONNECTED',
  ERROR = 'ERROR',
}

export interface Suggestion {
  id: string;
  text: string;
  type: 'technical' | 'soft-skill' | 'fact';
}