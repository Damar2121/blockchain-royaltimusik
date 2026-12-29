import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AudioPlayer from '../components/AudioPlayer';
import '../components/catalog.css';
import {
  fetchAllSongs,
  fetchCollaboratorSongs,
  getConnectedAddress,
} from '../utils/catalog';

/**
 * Halaman Katalog Lagu & Pemutar Audio
 * Branch: feat/catalog-player
 * PIC: Lyvia Ayuning Larasati (20230140182)
 */
export default function Catalog() {
  const [songs, setSongs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [onlyMine, setOnlyMine] = useState(false);
  const [activeSong, setActiveSong] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError('');
      setSongs([]);

      try {
        let data;

        if (onlyMine) {
          const address = await getConnectedAddress();
          if (!address) {
            if (!cancelled) {
              setError('Hubungkan wallet MetaMask terlebih dahulu.');
            }
            return;
          }
          data = await fetchCollaboratorSongs(address);
        } else {
          data = await fetchAllSongs();
        }

        if (!cancelled) setSongs(data);
      } catch (err) {
        if (!cancelled) {
          const detail = err?.shortMessage || err?.message || 'Kesalahan tidak diketahui.';
          setError(
            'Gagal memuat katalog. Pastikan terhubung ke jaringan kampus (LAN/VPN). Detail: ' +
              detail
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [onlyMine]);

  return (
    <section className="catalog-page">
      <header className="catalog-header">
        <div>
          <h1>{onlyMine ? 'Kolaborasi Saya' : 'Katalog Lagu'}</h1>
          <p className="muted">
            Jelajahi lagu yang terdaftar di blockchain, putar pratinjaunya, dan buka detail setiap lagu.
          </p>
        </div>

        <button className="btn" onClick={() => setOnlyMine((v) => !v)}>
          {onlyMine ? 'Tampilkan Semua Lagu' : 'Filter: Kolaborasi Saya'}
        </button>
      </header>

      {loading && <div className="catalog-status">Memuat katalog dari blockchain...</div>}

      {error && <div className="catalog-status catalog-status-error">{error}</div>}

      {!loading && !error && songs.length === 0 && (
        <div className="catalog-status">Belum ada lagu terdaftar.</div>
      )}

      <ul className="catalog-grid">
        {songs.map((song) => {
          const isActive = activeSong?.tokenId === song.tokenId;

          return (
            <li key={song.tokenId} className="card catalog-card">
              {song.coverUrl ? (
                <img className="catalog-cover" src={song.coverUrl} alt={song.title} />
              ) : (
                <div className="catalog-cover-placeholder">♪</div>
              )}

              <div className="catalog-body">
                <h2 className="catalog-title">{song.title}</h2>
                <p className="muted">{song.artist || '-'}</p>

                <div className="catalog-tags">
                  {song.genre && <span className="catalog-badge">{song.genre}</span>}
                  <span className="muted">Token #{song.tokenId}</span>
                </div>

                <button
                  type="button"
                  className={`btn catalog-play ${isActive ? 'is-active' : ''}`}
                  onClick={() => setActiveSong(song)}
                  disabled={!song.audioUrl}
                  aria-pressed={isActive}
                >
                  {!song.audioUrl ? 'Audio belum tersedia' : isActive ? 'Lagu dipilih' : '▶ Putar'}
                </button>

                <Link className="catalog-link" to={`/song/${song.tokenId}`}>
                  Lihat detail →
                </Link>
              </div>
            </li>
          );
        })}
      </ul>

      <AudioPlayer
        audioUrl={activeSong?.audioUrl}
        title={activeSong?.title}
        artist={activeSong?.artist}
        coverUrl={activeSong?.coverUrl}
      />
    </section>
  );
}