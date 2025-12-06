export interface Song {
  id: string;
  title: string;
  artist: string;
  style: string;
  lyrics: string;
  coverUrl: string;
  audioUrl: string; // Blob URL or Base64
  createdAt: number;
  duration: number; // in seconds
  // Sound Engineer Data
  mixingParams?: {
    reverb: number; // 0-100
    tempo: 'Slow' | 'Medium' | 'Fast';
    instruments: string[];
  };
  // AI Composer Data
  composition?: {
    bpm: number;
    key: string; // e.g., "C", "F#"
    scale: 'Major' | 'Minor';
    chords: string[]; // e.g. ["C", "Am", "F", "G"]
    beatStyle: 'Basic' | 'Trap' | 'Synthwave' | 'Rock';
  }
}

export interface Video {
  id: string;
  prompt: string;
  videoUrl: string;
  thumbnailUrl?: string; // Often just the video itself used as thumb
  createdAt: number;
  status: 'generating' | 'completed' | 'failed';
}

export type GenerationMode = 'simple' | 'custom';

export interface MusicGenerationParams {
  mode: GenerationMode;
  description: string; // Simple mode
  customLyrics?: string;
  customStyle?: string;
  customTitle?: string;
  instrumental: boolean;
  instruments?: string[]; // Pro
  reverb?: number; // Pro 0-100
  tempo?: 'Slow' | 'Medium' | 'Fast'; // Pro
}

export interface VideoGenerationParams {
  prompt: string;
  aspectRatio: '16:9' | '9:16';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
}

export type View = 'create' | 'library' | 'copilot' | 'live';
export type CreateTab = 'music' | 'video';