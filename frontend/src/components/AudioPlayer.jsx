import { useEffect, useRef, useState } from 'react';

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function safeDuration(d) {
  return Number.isFinite(d) ? d : 0;
}

/**
 * AudioPlayer terpusat: satu elemen <audio> untuk seluruh katalog.
 * Menerima audioUrl, title, artist, dan coverUrl untuk lagu terpilih.
 * Setiap kali audioUrl berganti, lagu baru dimuat lalu diputar.
 * Kontrolnya dibuat dengan React agar tampilannya sama di semua browser.
 */
export default function AudioPlayer({ audioUrl, title, artist, coverUrl }) {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState('');

  const src = audioUrl || '';

  // Ganti lagu setiap kali sumber audio berubah
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    setError('');
    setCurrent(0);
    setDuration(0);
    setPlaying(false);

    if (!src) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      return;
    }

    audio.pause();
    audio.src = src;
    audio.load();
    audio.play().catch(() => {
      // Autoplay bisa diblokir browser. Pengguna tinggal menekan Putar.
    });
  }, [src]);

  // Sinkronkan volume dan mute ke elemen audio
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;
    audio.muted = muted;
  }, [volume, muted]);

  function togglePlay() {
    const audio = audioRef.current;
    if (!audio || !src) return;
    if (audio.paused) {
      audio.play().catch(() => setError('Tidak bisa memutar audio.'));
    } else {
      audio.pause();
    }
  }

  function handleSeek(e) {
    const audio = audioRef.current;
    if (!audio) return;
    const value = Number(e.target.value);
    audio.currentTime = value;
    setCurrent(value);
  }

  function handleVolume(e) {
    const value = Number(e.target.value);
    setVolume(value);
    if (value > 0) setMuted(false);
  }

  return (
    <div className="player-bar">
      <div className="player-info">
        {coverUrl ? (
          <img className="player-cover" src={coverUrl} alt={title || 'Cover'} />
        ) : (
          <div className="player-cover player-cover-empty">♪</div>
        )}
        <div className="player-text">
          <strong>{title || 'Belum ada lagu dipilih'}</strong>
          <span>
            {artist || (src ? '-' : 'Tekan "Putar" pada salah satu lagu')}
          </span>
        </div>
      </div>

      <div className="player-controls">
        <button
          type="button"
          className="player-btn"
          onClick={togglePlay}
          disabled={!src}
        >
          {playing ? 'Jeda' : 'Putar'}
        </button>

        <span className="player-time">{formatTime(current)}</span>

        <input
          type="range"
          className="player-range"
          min="0"
          max={duration || 0}
          step="0.1"
          value={current}
          onChange={handleSeek}
          disabled={!src || !duration}
          aria-label="Posisi lagu"
        />

        <span className="player-time">{formatTime(duration)}</span>
      </div>

      <div className="player-volume">
        <button
          type="button"
          className="player-btn"
          onClick={() => setMuted((m) => !m)}
          disabled={!src}
        >
          {muted ? 'Unmute' : 'Mute'}
        </button>
        <input
          type="range"
          className="player-range player-range-small"
          min="0"
          max="1"
          step="0.01"
          value={muted ? 0 : volume}
          onChange={handleVolume}
          aria-label="Volume"
        />
      </div>

      {error && <p className="player-error">{error}</p>}

      <audio
        ref={audioRef}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(e) => setCurrent(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(safeDuration(e.currentTarget.duration))}
        onDurationChange={(e) => setDuration(safeDuration(e.currentTarget.duration))}
        onError={() => setError('Gagal memuat audio. Periksa koneksi ke IPFS gateway.')}
      />
    </div>
  );
}