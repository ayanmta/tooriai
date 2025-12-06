import React, { useState } from 'react';
import { Mic, Sparkles, Music2, Sliders, ChevronDown, ChevronRight, Wand2, Dices, Trash2, Plus } from 'lucide-react';
import { MusicGenerationParams } from '../types';
import { transcribeAudio, generateLyricsOnly } from '../services/geminiService';

interface CreateMusicProps {
  onSubmit: (params: MusicGenerationParams) => void;
  isGenerating: boolean;
}

const STYLE_TAGS = [
    "Synthwave", "Lo-Fi", "Heavy Metal", "K-Pop", "Trap", "Orchestral", "Techno", "Acoustic", "Jazz", "Ambient"
];

const CreateMusic: React.FC<CreateMusicProps> = ({ onSubmit, isGenerating }) => {
  // Global Mode
  const [mode, setMode] = useState<'simple' | 'custom'>('custom');
  
  // Tabs
  const [activeTab, setActiveTab] = useState<'audio' | 'persona' | 'inspo'>('audio');

  // Simple Mode State
  const [description, setDescription] = useState('');

  // Custom Mode State
  const [customLyrics, setCustomLyrics] = useState('');
  const [customStyle, setCustomStyle] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [instrumental, setInstrumental] = useState(false);
  const [instruments, setInstruments] = useState('');
  
  // UI State
  const [isLyricsOpen, setIsLyricsOpen] = useState(true);
  const [isStyleOpen, setIsStyleOpen] = useState(true);
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);
  const [isGeneratingLyrics, setIsGeneratingLyrics] = useState(false);

  // Recording
  const [isRecording, setIsRecording] = useState(false);


  // --- Handlers ---

  const handleMicClick = async () => {
    if (isRecording) return;
    setIsRecording(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      
      mediaRecorder.ondataavailable = (e) => chunks.push(e.data);
      mediaRecorder.onstop = async () => {
        const blob = new Blob(chunks, { type: 'audio/webm' });
        const text = await transcribeAudio(blob);
        if (mode === 'simple') setDescription(prev => prev + " " + text);
        else setCustomLyrics(prev => prev + " " + text);
        setIsRecording(false);
        stream.getTracks().forEach(t => t.stop());
      };

      mediaRecorder.start();
      setTimeout(() => mediaRecorder.stop(), 5000); // 5s recording limit
    } catch (e) {
      console.error(e);
      setIsRecording(false);
    }
  };

  const handleGenerateLyrics = async () => {
      if (isGeneratingLyrics) return;
      setIsGeneratingLyrics(true);
      try {
          const lyrics = await generateLyricsOnly(customStyle || "Random theme");
          setCustomLyrics(lyrics);
      } catch(e) {
          console.error(e);
      } finally {
          setIsGeneratingLyrics(false);
      }
  };

  const handleAddTag = (tag: string) => {
      setCustomStyle(prev => prev ? `${prev}, ${tag}` : tag);
  };

  const handleRandomStyle = () => {
      const randomTags = [];
      for(let i=0; i<3; i++) {
          randomTags.push(STYLE_TAGS[Math.floor(Math.random() * STYLE_TAGS.length)]);
      }
      setCustomStyle(randomTags.join(", "));
  };

  const handleClear = () => {
      setDescription('');
      setCustomLyrics('');
      setCustomStyle('');
      setCustomTitle('');
      setInstruments('');
  };

  const handleSubmit = () => {
    onSubmit({
      mode,
      description,
      customTitle,
      customStyle,
      customLyrics,
      instrumental,
      instruments: instruments.split(',').map(s => s.trim()).filter(Boolean),
    });
  };

  return (
    <div className="create-music-container">
      {/* Top Toggle */}
      <div className="flex justify-between items-center mb-4">
          <div className="mode-switch-pill">
            <button
                onClick={() => setMode('simple')}
                className={`mode-pill-btn ${mode === 'simple' ? 'active' : ''}`}
            >
                Simple
            </button>
            <button
                onClick={() => setMode('custom')}
                className={`mode-pill-btn ${mode === 'custom' ? 'active' : ''}`}
            >
                Custom
            </button>
          </div>
          <div className="version-badge">v4.5</div>
      </div>

      {/* Mode Tabs */}
      <div className="mode-tabs">
          <button onClick={() => setActiveTab('audio')} className={`sub-tab ${activeTab === 'audio' ? 'active' : ''}`}>
             <Plus size={14} /> Audio
          </button>
          <button onClick={() => setActiveTab('persona')} className={`sub-tab ${activeTab === 'persona' ? 'active' : ''}`}>
             <Plus size={14} /> Persona
          </button>
          <button onClick={() => setActiveTab('inspo')} className={`sub-tab ${activeTab === 'inspo' ? 'active' : ''}`}>
             <Plus size={14} /> Inspo
          </button>
      </div>

      <div className="scrollable-form-content">
          {mode === 'simple' ? (
             <div className="form-group">
                <label className="form-label">Song Description</label>
                <div className="textarea-container">
                    <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="A chill lofi beat for coding in the rain..."
                    rows={6}
                    />
                    <button onClick={handleMicClick} className={`mic-btn ${isRecording ? 'recording' : ''}`}>
                        <Mic size={16} />
                    </button>
                </div>
             </div>
          ) : (
             <>
                {/* Lyrics Section */}
                <div className="collapsible-section">
                    <button className="collapsible-header" onClick={() => setIsLyricsOpen(!isLyricsOpen)}>
                        <div className="flex items-center gap-2">
                            {isLyricsOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                            <span>Lyrics</span>
                        </div>
                        <button className="magic-header-btn" onClick={(e) => { e.stopPropagation(); setInstrumental(!instrumental); }}>
                            {instrumental ? "Instrumental On" : "Instrumental Off"}
                        </button>
                    </button>
                    
                    {isLyricsOpen && (
                        <div className="section-content">
                            {!instrumental ? (
                                <div className="textarea-container">
                                    <textarea
                                        value={customLyrics}
                                        onChange={(e) => setCustomLyrics(e.target.value)}
                                        placeholder="Enter your own lyrics..."
                                        rows={8}
                                    />
                                    <button 
                                        onClick={handleGenerateLyrics} 
                                        className="magic-btn-inside"
                                        disabled={isGeneratingLyrics}
                                        title="Generate Lyrics"
                                    >
                                        {isGeneratingLyrics ? <Sparkles className="animate-spin" size={16} /> : <Wand2 size={16} />}
                                        <span style={{fontSize: 12, fontWeight: 'bold'}}>Generate Lyrics</span>
                                    </button>
                                </div>
                            ) : (
                                <div className="instrumental-placeholder">
                                    <Music2 size={32} />
                                    <p>Instrumental mode active. Lyrics will be ignored.</p>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Style Section */}
                <div className="collapsible-section">
                    <button className="collapsible-header" onClick={() => setIsStyleOpen(!isStyleOpen)}>
                         <div className="flex items-center gap-2">
                            {isStyleOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                            <span>Styles</span>
                        </div>
                        <button className="magic-header-btn" onClick={(e) => { e.stopPropagation(); handleRandomStyle(); }}>
                            <Dices size={16} />
                        </button>
                    </button>
                    
                    {isStyleOpen && (
                        <div className="section-content">
                            <textarea
                                value={customStyle}
                                onChange={(e) => setCustomStyle(e.target.value)}
                                placeholder="Enter style of music (e.g. Heavy Metal, Opera)..."
                                rows={3}
                            />
                            <div className="tags-container">
                                {STYLE_TAGS.map(tag => (
                                    <button key={tag} className="tag-chip" onClick={() => handleAddTag(tag)}>
                                        {tag}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                 {/* Advanced Section */}
                 <div className="collapsible-section">
                    <button className="collapsible-header" onClick={() => setIsAdvancedOpen(!isAdvancedOpen)}>
                         <div className="flex items-center gap-2">
                            {isAdvancedOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                            <span>Advanced Options</span>
                        </div>
                    </button>
                    
                    {isAdvancedOpen && (
                        <div className="section-content">
                             <div className="form-group">
                                <label className="form-label">Title</label>
                                <input value={customTitle} onChange={e => setCustomTitle(e.target.value)} placeholder="Automatic if empty" />
                             </div>
                             <div className="form-group">
                                <label className="form-label">Instruments (Pro)</label>
                                <input value={instruments} onChange={e => setInstruments(e.target.value)} placeholder="Violin, 808, Piano..." />
                             </div>
                        </div>
                    )}
                </div>
             </>
          )}
      </div>

      {/* Footer */}
      <div className="creation-footer">
          <button onClick={handleClear} className="clear-btn" title="Clear All">
              <Trash2 size={20} />
          </button>
          <button
            onClick={handleSubmit}
            disabled={isGenerating}
            className="create-btn-main"
          >
            <div className="flex flex-col items-start">
                <span className="flex items-center gap-2 text-sm font-bold">
                    {isGenerating ? "Creating..." : "Create"}
                </span>
                <span className="text-xs opacity-60">10 Credits</span>
            </div>
            {isGenerating ? <Sparkles className="animate-spin" size={20} /> : <Music2 size={20} />}
          </button>
      </div>
    </div>
  );
};

export default CreateMusic;