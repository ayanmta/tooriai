import React, { useState } from 'react';
import { Layout, Music, MessageSquare, Disc, Radio } from 'lucide-react';
import { Song, Video, View, CreateTab, MusicGenerationParams, VideoGenerationParams } from './types';
import { generateSongMetadata, generateAlbumArt, generateAudioPreview, generateVideo } from './services/geminiService';

import Player from './components/Player';
import Library from './components/Library';
import CreateMusic from './components/CreateMusic';
import CreateVideo from './components/CreateVideo';
import Copilot from './components/Copilot';
import LiveJam from './components/LiveJam';

const App: React.FC = () => {
  const [currentView, setCurrentView] = useState<View>('create');
  const [createTab, setCreateTab] = useState<CreateTab>('music');
  const [songs, setSongs] = useState<Song[]>([]);
  const [videos, setVideos] = useState<Video[]>([]);
  const [currentSong, setCurrentSong] = useState<Song | null>(null);
  
  const [isCopilotOpen, setIsCopilotOpen] = useState(false);
  const [isLiveJamOpen, setIsLiveJamOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  // Handlers
  const handleMusicSubmit = async (params: MusicGenerationParams) => {
    setIsGenerating(true);
    try {
        const meta = await generateSongMetadata(params);
        
        // Safety check for metadata
        if (!meta.title || !meta.lyrics || !meta.style) {
            throw new Error("Incomplete metadata from AI");
        }

        const [coverUrl, audioBase64] = await Promise.all([
            generateAlbumArt(meta.title, meta.style),
            generateAudioPreview(meta.lyrics)
        ]);

        const newSong: Song = {
            id: Date.now().toString(),
            title: meta.title,
            artist: "Toori AI",
            style: meta.style,
            lyrics: meta.lyrics,
            coverUrl,
            audioUrl: audioBase64,
            createdAt: Date.now(),
            duration: 30,
            mixingParams: {
                reverb: params.reverb || 0,
                tempo: params.tempo || 'Medium',
                instruments: params.instruments || []
            },
            composition: meta.composition ? {
                bpm: meta.composition.bpm,
                key: meta.composition.key,
                scale: meta.composition.scale as any,
                chords: meta.composition.chords,
                beatStyle: meta.composition.beatStyle as any
            } : undefined
        };

        setSongs(prev => [newSong, ...prev]);
        setCurrentSong(newSong);
        setCurrentView('library');
    } catch (e) {
        console.error(e);
        alert("Failed to generate song. See console.");
    } finally {
        setIsGenerating(false);
    }
  };

  const handleVideoSubmit = async (params: VideoGenerationParams) => {
      setIsGenerating(true);
      const tempId = Date.now().toString();
      setVideos(prev => [{
          id: tempId,
          prompt: params.prompt,
          videoUrl: '',
          createdAt: Date.now(),
          status: 'generating'
      }, ...prev]);

      try {
          const url = await generateVideo(params);
          setVideos(prev => prev.map(v => v.id === tempId ? { ...v, videoUrl: url, status: 'completed' } : v));
      } catch (e: any) {
          console.error(e);
          setVideos(prev => prev.map(v => v.id === tempId ? { ...v, status: 'failed' } : v));
          if (e.message !== "API_KEY_REQUIRED") alert("Video generation failed.");
      } finally {
          setIsGenerating(false);
      }
  };

  return (
    <div className="app-container">
      <aside className="sidebar">
        <div className="sidebar-header">
            <div className="brand">
                <div className="brand-icon">
                    <Disc size={20} />
                </div>
                <span className="sidebar-text">Toori AI</span>
            </div>
        </div>

        <nav className="sidebar-nav">
            <button onClick={() => setCurrentView('create')} className={`nav-item ${currentView === 'create' ? 'active' : ''}`}>
                <Layout size={20} />
                <span className="sidebar-text">Create</span>
            </button>
            <button onClick={() => setCurrentView('library')} className={`nav-item ${currentView === 'library' ? 'active' : ''}`}>
                <Music size={20} />
                <span className="sidebar-text">Library</span>
            </button>
            <div className="nav-divider" />
            <button onClick={() => setIsCopilotOpen(!isCopilotOpen)} className={`nav-item ${isCopilotOpen ? 'active' : ''}`}>
                <MessageSquare size={20} />
                <span className="sidebar-text">Copilot</span>
            </button>
            <button onClick={() => setIsLiveJamOpen(true)} className="nav-item">
                <Radio size={20} />
                <span className="sidebar-text">Live Jam</span>
            </button>
        </nav>
      </aside>

      <main className="main-content">
        {currentView === 'create' ? (
            <div className="workspace">
                <div className="creation-panel">
                    <div className="panel-tabs">
                        <button 
                            onClick={() => setCreateTab('music')} 
                            className={`tab-btn ${createTab === 'music' ? 'active' : ''}`}
                        >
                            Music
                        </button>
                        <button 
                            onClick={() => setCreateTab('video')} 
                            className={`tab-btn ${createTab === 'video' ? 'active' : ''}`}
                        >
                            Video
                        </button>
                    </div>
                    <div className="panel-content">
                         {createTab === 'music' ? (
                             <CreateMusic onSubmit={handleMusicSubmit} isGenerating={isGenerating} />
                         ) : (
                             <CreateVideo onSubmit={handleVideoSubmit} isGenerating={isGenerating} />
                         )}
                    </div>
                </div>

                <div className="flex-1 hidden md:block">
                     <Library songs={songs} videos={videos} onPlaySong={setCurrentSong} />
                </div>
            </div>
        ) : (
             <div className="workspace">
                 <Library songs={songs} videos={videos} onPlaySong={setCurrentSong} />
             </div>
        )}

        <Player currentSong={currentSong} />
      </main>

      {isCopilotOpen && <Copilot onClose={() => setIsCopilotOpen(false)} />}
      {isLiveJamOpen && <LiveJam onClose={() => setIsLiveJamOpen(false)} />}
    </div>
  );
};

export default App;