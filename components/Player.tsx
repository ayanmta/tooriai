import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, SkipBack, SkipForward, Volume2, Mic2 } from 'lucide-react';
import { Song } from '../types';

// --- Note Frequencies (Simplified 4th Octave) ---
const NOTES: Record<string, number> = {
  "C": 261.63, "C#": 277.18, "D": 293.66, "D#": 311.13, "E": 329.63, "F": 349.23,
  "F#": 369.99, "G": 392.00, "G#": 415.30, "A": 440.00, "A#": 466.16, "B": 493.88
};

function getChordFrequencies(chordName: string): number[] {
  // Simple parser: "Am" -> ["A", "C", "E"], "C" -> ["C", "E", "G"]
  // This is a basic implementation for the demo.
  let root = chordName.replace(/m|maj|dim|7/g, "");
  let isMinor = chordName.includes("m");
  
  let rootFreq = NOTES[root] || 261.63;
  // Intervals: Major (0, 4, 7), Minor (0, 3, 7) semitones
  // Frequency multiplier approx: f * 2^(n/12)
  const getFreq = (semitones: number) => rootFreq * Math.pow(2, semitones / 12);
  
  if (isMinor) {
    return [getFreq(0), getFreq(3), getFreq(7)];
  } else {
    return [getFreq(0), getFreq(4), getFreq(7)];
  }
}

// --- Synth Engine ---

const playKick = (ctx: AudioContext, time: number) => {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.frequency.setValueAtTime(150, time);
  osc.frequency.exponentialRampToValueAtTime(0.01, time + 0.5);
  
  gain.gain.setValueAtTime(1, time);
  gain.gain.exponentialRampToValueAtTime(0.01, time + 0.5);

  osc.start(time);
  osc.stop(time + 0.5);
};

const playSnare = (ctx: AudioContext, time: number) => {
    // Noise buffer
    const bufferSize = ctx.sampleRate * 0.2; // 200ms
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'highpass';
    noiseFilter.frequency.value = 1000;
    const noiseEnvelope = ctx.createGain();
    
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseEnvelope);
    noiseEnvelope.connect(ctx.destination);

    noiseEnvelope.gain.setValueAtTime(1, time);
    noiseEnvelope.gain.exponentialRampToValueAtTime(0.01, time + 0.2);
    noise.start(time);
};

const playHiHat = (ctx: AudioContext, time: number) => {
    // Shorter noise
    const bufferSize = ctx.sampleRate * 0.05;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 5000;
    const gain = ctx.createGain();

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    
    gain.gain.setValueAtTime(0.3, time);
    gain.gain.exponentialRampToValueAtTime(0.01, time + 0.05);
    noise.start(time);
};

const playChord = (ctx: AudioContext, freqs: number[], time: number, duration: number, dest: AudioNode) => {
    freqs.forEach(f => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = f;
        
        // Lowpass for "Pad" sound
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 800;

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(dest);

        gain.gain.setValueAtTime(0, time);
        gain.gain.linearRampToValueAtTime(0.1, time + 0.1); // Attack
        gain.gain.setValueAtTime(0.1, time + duration - 0.1); // Sustain
        gain.gain.linearRampToValueAtTime(0, time + duration); // Release

        osc.start(time);
        osc.stop(time + duration);
    });
};

// --- Player Component ---

// Raw PCM Decoding Utils
function decode(base64: string) {
  const binaryString = window.atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number = 24000
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length;
  const buffer = ctx.createBuffer(1, frameCount, sampleRate);
  const channelData = buffer.getChannelData(0);
  for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i] / 32768.0;
  }
  return buffer;
}

// Create an Impulse Response for Reverb
function createReverbImpulse(ctx: AudioContext, duration: number = 2.0, decay: number = 2.0) {
  const rate = ctx.sampleRate;
  const length = rate * duration;
  const impulse = ctx.createBuffer(2, length, rate);
  const left = impulse.getChannelData(0);
  const right = impulse.getChannelData(1);
  for (let i = 0; i < length; i++) {
    const n = i / length;
    const factor = Math.pow(1 - n, decay);
    left[i] = (Math.random() * 2 - 1) * factor;
    right[i] = (Math.random() * 2 - 1) * factor;
  }
  return impulse;
}

interface PlayerProps {
  currentSong: Song | null;
}

const Player: React.FC<PlayerProps> = ({ currentSong }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  
  // Audio Graph Refs
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const schedulerTimerRef = useRef<number | null>(null);
  const nextNoteTimeRef = useRef<number>(0);
  const currentBeatRef = useRef<number>(0);
  
  // Effects Refs
  const reverbNodeRef = useRef<ConvolverNode | null>(null);
  const dryGainRef = useRef<GainNode | null>(null);
  
  const startTimeRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (currentSong) {
      stopAudio();
      playAudio(currentSong);
    }
    return () => stopAudio();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSong]);

  const stopAudio = () => {
    if (sourceRef.current) {
      try { sourceRef.current.stop(0); } catch (e) {}
      try { sourceRef.current.disconnect(); } catch (e) {}
      sourceRef.current = null;
    }
    if (schedulerTimerRef.current) {
        window.clearTimeout(schedulerTimerRef.current);
        schedulerTimerRef.current = null;
    }
    if (reverbNodeRef.current) try { reverbNodeRef.current.disconnect(); } catch(e) {}
    
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    setIsPlaying(false);
    setProgress(0);
  };

  const setupEffects = (ctx: AudioContext, mixParams: NonNullable<Song['mixingParams']>) => {
    const master = ctx.createGain();
    master.connect(ctx.destination);
    masterGainRef.current = master;

    const reverbAmt = (mixParams.reverb || 0) / 100;
    const convolver = ctx.createConvolver();
    convolver.buffer = createReverbImpulse(ctx, 2.5, 2.0);
    reverbNodeRef.current = convolver;

    const dryGain = ctx.createGain();
    const wetGain = ctx.createGain();
    dryGain.gain.value = 1.0 - (reverbAmt * 0.4); 
    wetGain.gain.value = reverbAmt;

    dryGainRef.current = dryGain;
    
    // Connect Chain
    dryGain.connect(master);
    convolver.connect(wetGain);
    wetGain.connect(master);

    return { master, convolver, dryGain };
  };

  // --- Scheduler Logic ---
  const scheduleNextBeat = (song: Song, ctx: AudioContext, destination: AudioNode) => {
    const secondsPerBeat = 60.0 / (song.composition?.bpm || 100);
    const lookahead = 0.1; // 100ms
    
    const schedule = () => {
        while (nextNoteTimeRef.current < ctx.currentTime + lookahead) {
            if (!isPlaying && nextNoteTimeRef.current > ctx.currentTime) return; // Stop if paused

            const beatTime = nextNoteTimeRef.current;
            const beatIndex = currentBeatRef.current; // 0 to 15 (4 bars of 16th notes usually, but keeping simple)
            
            // Simple 4-beat loop (Quarter notes)
            const beatInBar = beatIndex % 4;

            // --- DRUMS ---
            const style = song.composition?.beatStyle || 'Basic';
            if (style === 'Basic' || style === 'Rock') {
                if (beatInBar === 0) playKick(ctx, beatTime);
                if (beatInBar === 2) playSnare(ctx, beatTime);
                playHiHat(ctx, beatTime); // Every beat
            } else if (style === 'Trap') {
                if (beatInBar === 0) playKick(ctx, beatTime);
                if (beatInBar === 2) playSnare(ctx, beatTime);
                if (beatIndex % 2 === 0) playHiHat(ctx, beatTime); // 8th notes
            } else if (style === 'Synthwave') {
                if (beatInBar === 0 || beatInBar === 2) playKick(ctx, beatTime);
                if (beatInBar === 1 || beatInBar === 3) playSnare(ctx, beatTime);
            }

            // --- CHORDS ---
            if (song.composition?.chords && song.composition.chords.length > 0) {
                 // Change chord every 4 beats (1 bar)
                 if (beatInBar === 0) {
                     const chordIndex = Math.floor(beatIndex / 4) % song.composition.chords.length;
                     const chordName = song.composition.chords[chordIndex];
                     const freqs = getChordFrequencies(chordName);
                     playChord(ctx, freqs, beatTime, secondsPerBeat * 4, destination);
                 }
            }

            // Advance
            nextNoteTimeRef.current += secondsPerBeat;
            currentBeatRef.current++;
        }
        schedulerTimerRef.current = window.setTimeout(schedule, 25);
    };
    schedule();
  };

  const playAudio = async (song: Song) => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    }

    const ctx = audioContextRef.current;
    if (ctx.state === 'suspended') await ctx.resume();

    try {
      const bytes = decode(song.audioUrl);
      const buffer = await decodeAudioData(bytes, ctx);

      // Effects
      const effects = setupEffects(ctx, song.mixingParams || { reverb: 0, tempo: 'Medium', instruments: [] });
      
      // Vocals
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(effects.dryGain);
      source.connect(effects.convolver as any);

      sourceRef.current = source;
      
      source.onended = () => {
         stopAudio();
      };

      source.start(0);
      startTimeRef.current = ctx.currentTime;
      setIsPlaying(true);

      // --- Start Generative Music Engine ---
      if (song.composition) {
          nextNoteTimeRef.current = ctx.currentTime;
          currentBeatRef.current = 0;
          scheduleNextBeat(song, ctx, effects.master);
      }
      
      // UI Progress
      const updateProgress = () => {
        if (!ctx) return;
        const elapsed = ctx.currentTime - startTimeRef.current;
        const p = Math.min((elapsed / buffer.duration) * 100, 100);
        setProgress(p);
        if (p < 100 && isPlaying) {
          rafRef.current = requestAnimationFrame(updateProgress);
        }
      };
      updateProgress();

    } catch (error) {
      console.error("Audio playback error:", error);
    }
  };

  const togglePlay = () => {
    if (isPlaying) {
      stopAudio();
    } else if (currentSong) {
      playAudio(currentSong);
    }
  };

  if (!currentSong) return null;

  return (
    <div className="player-bar">
      <div className="pb-track">
        <img src={currentSong.coverUrl} alt={currentSong.title} className="pb-cover" />
        <div className="pb-details">
          <h4>{currentSong.title}</h4>
          <p>{currentSong.artist}</p>
          <div style={{display:'flex', gap:6, marginTop:4, flexWrap:'wrap'}}>
             {currentSong.composition && (
                 <>
                    <span className="badge">{currentSong.composition.bpm} BPM</span>
                    <span className="badge">{currentSong.composition.beatStyle}</span>
                    <span className="badge">{currentSong.composition.key} {currentSong.composition.scale}</span>
                 </>
             )}
             {!currentSong.composition && currentSong.mixingParams?.reverb! > 0 && <span className="badge">Reverb</span>}
          </div>
        </div>
      </div>

      <div className="pb-controls">
        <div className="pb-buttons">
          <button className="btn-control"><SkipBack size={20} /></button>
          <button onClick={togglePlay} className="btn-play">
            {isPlaying ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" style={{ marginLeft: 2 }} />}
          </button>
          <button className="btn-control"><SkipForward size={20} /></button>
        </div>
        <div className="pb-progress-container">
          <div className="pb-progress-fill" style={{ width: `${progress}%` }}></div>
        </div>
      </div>

      <div className="pb-volume">
        <Volume2 size={18} className="btn-control" />
        <div className="vol-bar">
          <div className="vol-fill"></div>
        </div>
      </div>
    </div>
  );
};

export default Player;