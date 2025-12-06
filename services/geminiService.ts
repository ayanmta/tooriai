import { GoogleGenAI, Type, Modality } from "@google/genai";
import { MusicGenerationParams, Song, Video, VideoGenerationParams } from "../types";

// Helper to get fresh AI instance (crucial for Veo key selection)
const getAI = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

// --- Utils ---

// Decode base64 audio to Blob
const base64ToBlob = (base64: string, type: string) => {
  const binaryString = window.atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return new Blob([bytes], { type });
};

// --- Music Generation ---

export const generateSongMetadata = async (params: MusicGenerationParams): Promise<Partial<Song>> => {
  const ai = getAI();
  const model = "gemini-3-pro-preview";
  
  let prompt = "";
  if (params.mode === 'simple') {
    prompt = `Create a song based on this description: "${params.description}". 
    Generate a creative Title, a detailed musical Style description, full Lyrics, AND a musical Composition (chords, bpm, beat style).`;
  } else {
    prompt = `Create a song. 
    Title: ${params.customTitle || "Generate a title"}.
    Style: ${params.customStyle || "Generate a style"}.
    Lyrics: ${params.customLyrics || "Generate lyrics"}.
    Instruments: ${params.instruments?.join(", ") || "Standard"}.
    Tempo Preference: ${params.tempo || "Medium"}.
    ${params.instrumental ? "This is an instrumental track, keep lyrics empty or mark as [Instrumental]." : ""}
    
    IMPORTANT: Provide a cohesive chord progression and BPM that matches the style.
    `;
  }

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          style: { type: Type.STRING },
          lyrics: { type: Type.STRING },
          composition: {
            type: Type.OBJECT,
            properties: {
                bpm: { type: Type.INTEGER, description: "Beats per minute, typically 60-180" },
                key: { type: Type.STRING, description: "Root key, e.g. C, F#, Bb" },
                scale: { type: Type.STRING, description: "Major or Minor" },
                chords: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Array of 4 chord names for a loop, e.g. ['Am', 'F', 'C', 'G']" },
                beatStyle: { type: Type.STRING, description: "One of: Basic, Trap, Synthwave, Rock" }
            },
            required: ["bpm", "key", "scale", "chords", "beatStyle"]
          }
        },
        required: ["title", "style", "lyrics", "composition"],
      },
      thinkingConfig: { thinkingBudget: 32768 }, 
    },
  });

  return JSON.parse(response.text || "{}");
};

export const generateLyricsOnly = async (topic: string): Promise<string> => {
    const ai = getAI();
    const prompt = `Write song lyrics about: ${topic || "something random and creative"}. 
    Structure: [Verse], [Chorus], [Verse], [Chorus]. Keep it concise (under 20 lines).`;
    
    const response = await ai.models.generateContent({
        model: "gemini-3-pro-preview",
        contents: prompt,
    });
    return response.text || "";
};

export const generateAlbumArt = async (title: string, style: string): Promise<string> => {
  const ai = getAI();
  const prompt = `Album art for a song titled "${title}". Style: ${style}. High quality, abstract, artistic.`;
  
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-image",
    contents: prompt,
    config: {
      imageConfig: {
        aspectRatio: "1:1",
      }
    }
  });

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }
  return "https://picsum.photos/400/400"; // Fallback
};

export const generateAudioPreview = async (text: string): Promise<string> => {
  const ai = getAI();
  const previewText = text.length > 500 ? text.substring(0, 500) + "..." : text;
  const contentText = text.trim() === "" || text.includes("[Instrumental]") ? "This is an instrumental track preview." : previewText;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: { parts: [{ text: contentText }] },
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: 'Fenrir' },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) throw new Error("No audio generated");
  
  return base64Audio;
};

// --- Video Generation (Veo) ---

export const generateVideo = async (params: VideoGenerationParams): Promise<string> => {
  if (window.aistudio && !await window.aistudio.hasSelectedApiKey()) {
    throw new Error("API_KEY_REQUIRED");
  }

  const ai = getAI();
  let operation = await ai.models.generateVideos({
    model: 'veo-3.1-fast-generate-preview',
    prompt: params.prompt,
    config: {
      numberOfVideos: 1,
      resolution: '720p',
      aspectRatio: params.aspectRatio,
    }
  });

  while (!operation.done) {
    await new Promise(resolve => setTimeout(resolve, 5000));
    operation = await ai.operations.getVideosOperation({ operation: operation });
  }

  const videoUri = operation.response?.generatedVideos?.[0]?.video?.uri;
  if (!videoUri) throw new Error("Video generation failed");

  const response = await fetch(`${videoUri}&key=${process.env.API_KEY}`);
  const blob = await response.blob();
  return URL.createObjectURL(blob);
};

// --- Transcription ---

export const transcribeAudio = async (audioBlob: Blob): Promise<string> => {
  const ai = getAI();
  const reader = new FileReader();
  reader.readAsDataURL(audioBlob);
  const base64Data = await new Promise<string>((resolve) => {
    reader.onloadend = () => {
      resolve((reader.result as string).split(',')[1]);
    };
  });

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: audioBlob.type, 
            data: base64Data
          }
        },
        { text: "Transcribe exactly what is said." }
      ]
    }
  });

  return response.text || "";
};

// --- Chat Copilot ---

export const createChatSession = () => {
  const ai = getAI();
  return ai.chats.create({
    model: "gemini-3-pro-preview",
    config: {
      systemInstruction: "You are a helpful music theory and creative writing assistant for a music generation app called Toori AI.",
    }
  });
};