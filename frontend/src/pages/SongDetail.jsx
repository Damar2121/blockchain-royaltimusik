/**
 * Halaman Detail Lagu
 * Branch: feat/song-detail (info hak cipta, tabel kolaborator, simulasi dana, tautan explorer)
 *         feat/smart-contract (komponen pembayaran otomatis PayRoyaltyForm)
 * PIC: Muhammad Islam (20230140220) & Damar Sadewa Putra Purwanta (20230140110)
 */
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ethers } from 'ethers';
import RoyaltyTable from '../components/RoyaltyTable';
import PayRoyaltyForm from '../components/PayRoyaltyForm';
import {
  formatIpfsUrl,
  getExplorerUrl,
  getReadOnlyContract,
} from '../utils/contract';

function normalizeSong(rawSong, rawCollabs, tokenId) {
  const title = rawSong?.title ?? `Song #${tokenId}`;
  const artist = rawSong?.artist ?? '';
  const genre = rawSong?.genre ?? '';
  const description = rawSong?.description ?? '';
  const audioUri = rawSong?.audioURI ?? rawSong?.audioUri ?? '';
  const coverUri = rawSong?.coverURI ?? rawSong?.coverUri ?? '';
  const creator = rawSong?.creator ?? '';

  const collaborators = Array.from(rawCollabs || []).map((c) => {
    const wallet = c?.wallet ?? c?.account ?? c?.[0] ?? '';
    const role = c?.role ?? c?.[1] ?? 'Kolaborator';
    const shareBps = Number(c?.shareBps ?? c?.bps ?? c?.share ?? c?.[2] ?? 0);
    return {
      // Bentuk untuk PayRoyaltyForm
      wallet,
      role,
      shareBps,
      // Bentuk untuk RoyaltyTable
      account: wallet,
      bps: shareBps,
    };
  });

  return {
    tokenId: rawSong?.tokenId?.toString?.() ?? String(tokenId),
    title,
    artist,
    genre,
    description,
    creator,
    audioUrl: formatIpfsUrl(audioUri),
    coverUrl: formatIpfsUrl(coverUri),
    collaborators,
  };
}

export default function SongDetail() {
  const { tokenId } = useParams();

  const [song, setSong] = useState(null);
  const [simulationEth, setSimulationEth] = useState('0.1');
  const [previewAmountsWei, setPreviewAmountsWei] = useState([]);
  const [loading, setLoading] = useState(true);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [error, setError] = useState('');

  const contractAddress = import.meta.env.VITE_CONTRACT_ADDRESS;
  const explorerBaseUrl = import.meta.env.VITE_EXPLORER_URL || '';

  useEffect(() => {
    let active = true;

    async function fetchSong() {
      setLoading(true);
      setError('');
      try {
        const contract = await getReadOnlyContract();
        const [rawSong, rawCollabs] = await Promise.all([
          contract.getSong(tokenId),
          contract.getCollaborators(tokenId),
        ]);
        if (!active) return;
        setSong(normalizeSong(rawSong, rawCollabs, tokenId));
      } catch (err) {
        if (!active) return;
        setError(err?.shortMessage || err?.message || 'Gagal memuat detail lagu.');
      } finally {
        if (active) setLoading(false);
      }
    }

    if (tokenId !== undefined) {
      fetchSong();
    }

    return () => {
      active = false;
    };
  }, [tokenId]);

  useEffect(() => {
    let active = true;

    async function runPreviewSplit() {
      if (!song || tokenId === undefined) return;
      const numeric = Number(simulationEth);
      if (!simulationEth || Number.isNaN(numeric) || numeric <= 0) {
        setPreviewAmountsWei([]);
        return;
      }

      setPreviewLoading(true);
      try {
        const contract = await getReadOnlyContract();
        const amountWei = ethers.parseEther(simulationEth);
        const result = await contract.previewSplit(tokenId, amountWei);
        if (!active) return;

        const amounts = Array.isArray(result)
          ? result
          : Array.isArray(result?.amounts)
          ? result.amounts
          : [];
        setPreviewAmountsWei(amounts);
      } catch {
        if (!active) return;
        setPreviewAmountsWei([]);
      } finally {
        if (active) setPreviewLoading(false);
      }
    }

    const timer = setTimeout(runPreviewSplit, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [song, tokenId, simulationEth]);

  const contractExplorerUrl = useMemo(
    () => getExplorerUrl('address', contractAddress),
    [contractAddress]
  );

  const creatorExplorerUrl = useMemo(
    () => getExplorerUrl('address', song?.creator),
    [song?.creator]
  );

  if (loading) {
    return (
      <div className="detail-page">
        <div className="card muted" style={{ marginTop: 0 }}>
          Memuat detail lagu #{tokenId}...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="detail-page">
        <div className="detail-topbar">
          <Link to="/" className="back-link">
            &larr; Kembali ke Katalog
          </Link>
        </div>
        <div className="alert alert-error">{error}</div>
      </div>
    );
  }

  if (!song) return null;

  return (
    <div className="detail-page">
      <div className="detail-topbar">
        <Link to="/" className="back-link">
          &larr; Kembali ke Katalog
        </Link>
        <div className="detail-links">
          {contractExplorerUrl && (
            <a href={contractExplorerUrl} target="_blank" rel="noreferrer">
              Kontrak di Explorer ↗
            </a>
          )}
          {creatorExplorerUrl && (
            <a href={creatorExplorerUrl} target="_blank" rel="noreferrer">
              Kreator di Explorer ↗
            </a>
          )}
        </div>
      </div>

      <section className="card detail-hero">
        <div className="detail-cover">
          {song.coverUrl ? (
            <img src={song.coverUrl} alt={song.title} />
          ) : (
            <span>No Cover</span>
          )}
        </div>

        <div className="detail-meta">
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="detail-token-badge">Token #{song.tokenId}</span>
            {song.genre && <span className="catalog-badge">{song.genre}</span>}
          </div>

          <div>
            <h1>{song.title}</h1>
            <p className="muted" style={{ marginTop: '0.25rem' }}>
              Musisi: <strong>{song.artist || '-'}</strong>
            </p>
            {song.creator && (
              <p className="muted mono" style={{ fontSize: '0.8rem', marginTop: '0.15rem', wordBreak: 'break-all' }}>
                Kreator: {song.creator}
              </p>
            )}
            {song.description && (
              <p style={{ marginTop: '0.6rem', fontSize: '0.94rem', color: 'var(--text-secondary)' }}>
                {song.description}
              </p>
            )}
          </div>

          {song.audioUrl && (
            <audio controls src={song.audioUrl} className="detail-audio" />
          )}

          <div className="detail-sim">
            <label htmlFor="sim-eth" className="form-label">
              Simulasi Pembagian Dana (CMU)
            </label>
            <input
              id="sim-eth"
              type="number"
              step="0.01"
              min="0"
              value={simulationEth}
              onChange={(e) => setSimulationEth(e.target.value)}
              className="form-control"
            />
            {previewLoading && (
              <p className="muted" style={{ fontSize: '0.8rem', marginTop: '0.25rem' }}>
                Menghitung previewSplit...
              </p>
            )}
          </div>
        </div>
      </section>

      <section>
        <h2 className="detail-section-title">Kredit Kolaborator &amp; Simulasi Royalti</h2>
        <RoyaltyTable
          collaborators={song.collaborators}
          previewAmountsWei={previewAmountsWei}
          simulationEth={simulationEth}
          explorerBaseUrl={explorerBaseUrl}
        />
      </section>

      <section>
        <h2 className="detail-section-title">Bayar Royalti</h2>
        <PayRoyaltyForm
          tokenId={song.tokenId}
          collaborators={song.collaborators}
        />
      </section>
    </div>
  );
}
