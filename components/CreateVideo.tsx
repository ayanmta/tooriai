import React, { useState } from 'react';
import { Video, Sparkles, Key } from 'lucide-react';
import { VideoGenerationParams } from '../types';

interface CreateVideoProps {
  onSubmit: (params: VideoGenerationParams) => void;
  isGenerating: boolean;
}

const CreateVideo: React.FC<CreateVideoProps> = ({ onSubmit, isGenerating }) => {
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');

  const checkAndSubmit = async () => {
    if (window.aistudio) {
        try {
            const hasKey = await window.aistudio.hasSelectedApiKey();
            if (!hasKey) {
                await window.aistudio.openSelectKey();
            }
        } catch (e) {
            console.error("API Key Check Error", e);
        }
    }
    onSubmit({ prompt, aspectRatio });
  };

  const openBilling = () => {
    window.open('https://ai.google.dev/gemini-api/docs/billing', '_blank');
  };

  return (
    <div>
      <div className="veo-banner">
        <h3 className="veo-title">
            <Video size={16} />
            Veo 3.1 Preview
        </h3>
        <p className="veo-desc">
            Generate high-quality 720p videos. Requires a paid API key from Google AI Studio.
        </p>
         <button onClick={() => window.aistudio?.openSelectKey()} className="veo-desc" style={{ textDecoration: 'underline', marginTop: 8, background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
            Select API Key
         </button>
      </div>

      <div className="form-group">
        <label className="form-label">Video Prompt</label>
        <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="A cyberpunk city with neon lights reflecting in puddles..."
            rows={6}
        />
      </div>

      <div className="form-group">
        <label className="form-label">Aspect Ratio</label>
        <div className="aspect-ratio-group">
            <button 
                onClick={() => setAspectRatio('16:9')}
                className={`aspect-btn ${aspectRatio === '16:9' ? 'active' : ''}`}
            >
                Landscape (16:9)
            </button>
            <button 
                onClick={() => setAspectRatio('9:16')}
                className={`aspect-btn ${aspectRatio === '9:16' ? 'active' : ''}`}
            >
                Portrait (9:16)
            </button>
        </div>
      </div>

      <button
        onClick={checkAndSubmit}
        disabled={isGenerating || !prompt}
        className="btn-primary"
      >
        {isGenerating ? <Sparkles className="animate-spin" size={20} /> : <Video size={20} />}
        {isGenerating ? "Generating Video..." : "Generate Video"}
      </button>

      <div style={{textAlign: 'center', marginTop: 16}}>
        <button onClick={openBilling} className="veo-desc" style={{ textDecoration: 'underline' }}>
            View Billing Documentation
        </button>
      </div>
    </div>
  );
};

export default CreateVideo;