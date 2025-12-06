import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, X, Activity } from 'lucide-react';
import { GoogleGenAI, LiveServerMessage, Modality, Blob } from '@google/genai';

interface LiveJamProps {
  onClose: () => void;
}

// Helpers
function createBlob(data: Float32Array): Blob {
    const l = data.length;
    const int16 = new Int16Array(l);
    for (let i = 0; i < l; i++) {
      int16[i] = data[i] * 32768;
    }
    let binary = '';
    const bytes = new Uint8Array(int16.buffer);
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    const b64 = window.btoa(binary);

    return {
      data: b64,
      mimeType: 'audio/pcm;rate=16000',
    };
  }

function decode(base64: string) {
    const binaryString = window.atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
}

async function decodeAudioData(data: Uint8Array, ctx: AudioContext) {
    const dataInt16 = new Int16Array(data.buffer);
    const frameCount = dataInt16.length; 
    const buffer = ctx.createBuffer(1, frameCount, 24000);
    const channelData = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i++) {
        channelData[i] = dataInt16[i] / 32768.0;
    }
    return buffer;
}


const LiveJam: React.FC<LiveJamProps> = ({ onClose }) => {
  const [status, setStatus] = useState<'connecting' | 'connected' | 'error'>('connecting');
  const [isMuted, setIsMuted] = useState(false);
  
  const inputContextRef = useRef<AudioContext | null>(null);
  const outputContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const sessionRef = useRef<any>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);

  useEffect(() => {
    let mounted = true;

    const startSession = async () => {
      try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        
        inputContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
        outputContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        
        const sessionPromise = ai.live.connect({
            model: 'gemini-2.5-flash-native-audio-preview-09-2025',
            callbacks: {
                onopen: () => {
                    if (!mounted) return;
                    setStatus('connected');
                    const source = inputContextRef.current!.createMediaStreamSource(stream);
                    const processor = inputContextRef.current!.createScriptProcessor(4096, 1, 1);
                    scriptProcessorRef.current = processor;
                    
                    processor.onaudioprocess = (e) => {
                        if (isMuted) return; 
                        const inputData = e.inputBuffer.getChannelData(0);
                        const pcmBlob = createBlob(inputData);
                        sessionPromise.then(session => session.sendRealtimeInput({ media: pcmBlob }));
                    };
                    
                    source.connect(processor);
                    processor.connect(inputContextRef.current!.destination);
                },
                onmessage: async (msg: LiveServerMessage) => {
                     const base64Audio = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
                     if (base64Audio && outputContextRef.current) {
                         const ctx = outputContextRef.current;
                         nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
                         
                         const bytes = decode(base64Audio);
                         const buffer = await decodeAudioData(bytes, ctx);
                         
                         const source = ctx.createBufferSource();
                         source.buffer = buffer;
                         source.connect(ctx.destination);
                         
                         source.onended = () => sourcesRef.current.delete(source);
                         sourcesRef.current.add(source);
                         
                         source.start(nextStartTimeRef.current);
                         nextStartTimeRef.current += buffer.duration;
                     }
                },
                onclose: () => {
                    if (mounted) setStatus('error');
                },
                onerror: (e) => {
                    console.error(e);
                    if (mounted) setStatus('error');
                }
            },
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } }
                }
            }
        });
        
        sessionRef.current = sessionPromise;

      } catch (e) {
        console.error("Live Jam Error", e);
        setStatus('error');
      }
    };

    startSession();

    return () => {
      mounted = false;
      inputContextRef.current?.close();
      outputContextRef.current?.close();
      scriptProcessorRef.current?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="live-overlay">
        <button onClick={onClose} className="close-live">
            <X size={32} />
        </button>

        <div className="live-content">
            <div className={`visualizer-orb ${status === 'connected' ? 'active' : ''}`}>
                {status === 'connecting' && <Activity className="animate-pulse" size={48} color="#f97316" />}
                {status === 'connected' && (
                    <div style={{display:'flex', gap: 4, alignItems:'center', height: 40}}>
                         {[1,2,3,4,5].map(i => (
                             <div key={i} className="animate-pulse" style={{ width: 4, backgroundColor: '#f97316', height: `${Math.random() * 40 + 10}px` }} />
                         ))}
                    </div>
                )}
                {status === 'error' && <span style={{color: '#ef4444', fontWeight:'bold'}}>Error</span>}
            </div>

            <h2 style={{fontSize: 24, fontWeight: 'bold'}}>Live Jam Session</h2>
            <p style={{color: '#a1a1aa', maxWidth: 300, textAlign: 'center'}}>
                Talk naturally. The AI will respond with low latency voice.
            </p>

            <div className="jam-controls">
                <button 
                    onClick={() => setIsMuted(!isMuted)}
                    className={`jam-mic-btn ${isMuted ? 'active' : ''}`}
                >
                    {isMuted ? <MicOff size={32} /> : <Mic size={32} />}
                </button>
            </div>
        </div>
    </div>
  );
};

export default LiveJam;