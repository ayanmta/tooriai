import React, { useState } from 'react';
import { Grid, List, Play, Video as VideoIcon, Music2 } from 'lucide-react';
import { Song, Video } from '../types';

interface LibraryProps {
  songs: Song[];
  videos: Video[];
  onPlaySong: (song: Song) => void;
}

const Library: React.FC<LibraryProps> = ({ songs, videos, onPlaySong }) => {
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [filter, setFilter] = useState<'all' | 'songs' | 'videos'>('all');

  const filteredItems = [
    ...(filter !== 'videos' ? songs.map(s => ({ ...s, type: 'song' as const })) : []),
    ...(filter !== 'songs' ? videos.map(v => ({ ...v, type: 'video' as const })) : [])
  ].sort((a, b) => b.createdAt - a.createdAt);

  return (
    <div className="library">
      <div className="library-header">
        <h2 className="library-title">Library</h2>
        <div className="filter-bar">
            <div className="filter-group">
                <button onClick={() => setFilter('all')} className={`filter-btn ${filter === 'all' ? 'active' : ''}`}>All</button>
                <button onClick={() => setFilter('songs')} className={`filter-btn ${filter === 'songs' ? 'active' : ''}`}>Songs</button>
                <button onClick={() => setFilter('videos')} className={`filter-btn ${filter === 'videos' ? 'active' : ''}`}>Videos</button>
            </div>
            <div className="filter-group">
                <button onClick={() => setView('grid')} className={`view-btn ${view === 'grid' ? 'active' : ''}`}><Grid size={16} /></button>
                <button onClick={() => setView('list')} className={`view-btn ${view === 'list' ? 'active' : ''}`}><List size={16} /></button>
            </div>
        </div>
      </div>

      <div className={view === 'grid' ? 'items-grid' : 'items-list'}>
        {filteredItems.map((item) => (
            <div key={item.id} className={`media-card ${view === 'list' ? 'list-mode' : ''}`}>
                <div className="card-thumb">
                    {item.type === 'song' ? (
                         <img src={item.coverUrl} alt={item.title} className="thumb-img" />
                    ) : (
                        item.status === 'generating' ? (
                            <div className="thumb-img" style={{display:'flex',alignItems:'center',justifyContent:'center'}}><VideoIcon size={24} className="animate-pulse" /></div>
                        ) : (
                            <video src={item.videoUrl} className="thumb-img" muted />
                        )
                    )}
                    
                    {/* Overlays */}
                    {item.type === 'song' && (
                        <div className="play-overlay">
                            <button onClick={() => onPlaySong(item)} className="play-circle">
                                <Play size={24} fill="currentColor" style={{ marginLeft: 2 }} />
                            </button>
                        </div>
                    )}
                     {item.type === 'video' && item.status === 'completed' && (
                        <div className="play-overlay">
                            <a href={item.videoUrl} target="_blank" rel="noreferrer" style={{padding: '6px 12px', background: '#09090b', borderRadius: 4, fontWeight: 'bold', fontSize: 12, color: 'white', textDecoration: 'none'}}>OPEN</a>
                        </div>
                    )}
                </div>

                <div className="card-info">
                    <h3 className="info-title">{item.type === 'song' ? item.title : item.prompt}</h3>
                    <p className="info-sub">
                        {item.type === 'song' ? item.style : (item.status === 'generating' ? 'Generating...' : 'Video Generated')}
                    </p>
                    {item.type === 'song' && view === 'list' && (
                        <p className="info-sub" style={{marginTop: 4}}>{item.lyrics}</p>
                    )}
                </div>
            </div>
        ))}

        {filteredItems.length === 0 && (
            <div className="empty-state">
                <Music2 size={48} style={{ opacity: 0.2, margin: '0 auto 16px' }} />
                <p>No creations yet. Start jamming!</p>
            </div>
        )}
      </div>
    </div>
  );
};

export default Library;