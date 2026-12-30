import { useState, useEffect, useCallback } from 'react';
import { ethers } from 'ethers';
import {
  getContract,
  shortenAddress,
  getWalletErrorMessage,
  CONTRACT_ADDRESS,
} from '../utils/contract';

const EXPLORER_URL = import.meta.env.VITE_EXPLORER_URL || '';

function formatDate(timestamp) {
  if (!timestamp) return '-';
  const date = new Date(Number(timestamp) * 1000);
  return date.toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function getExplorerTxUrl(txHash) {
  if (!EXPLORER_URL || !txHash) return '';
  return `${EXPLORER_URL.replace(/\/$/, '')}/tx/${txHash}`;
}

/**
 * Halaman Pembayaran & Riwayat Royalti
 * Branch: feat/royalty-history
 * PIC: Panji Pranantya Immadulhaq (20230140230)
 */
export default function RoyaltyHistory() {
  const [songs, setSongs] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // State filter lagu
  const [filterTokenId, setFilterTokenId] = useState('all');

  // State form pembayaran royalti
  const [selectedSongId, setSelectedSongId] = useState('');
  const [amount, setAmount] = useState('');
  const [paying, setPaying] = useState(false);
  const [payMessage, setPayMessage] = useState({ type: '', text: '', txHash: '' });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      if (!CONTRACT_ADDRESS || CONTRACT_ADDRESS === ethers.ZeroAddress) {
        setError('VITE_CONTRACT_ADDRESS belum diatur di file .env frontend.');
        setLoading(false);
        return;
      }

      const contract = await getContract(false);

      // 1. Ambil daftar lagu untuk memetakan tokenId -> judul & artis
      const allSongs = await contract.getAllSongs();
      const formattedSongs = allSongs.map((s) => ({
        tokenId: s.tokenId.toString(),
        title: s.title,
        artist: s.artist,
        totalRoyalty: s.totalRoyalty,
      }));
      setSongs(formattedSongs);

      if (formattedSongs.length > 0 && !selectedSongId) {
        setSelectedSongId(formattedSongs[0].tokenId);
      }

      const songMap = {};
      formattedSongs.forEach((s) => {
        songMap[s.tokenId] = s;
      });

      // 2. Query event RoyaltyPaid & RoyaltyDistributed dari blok awal hingga terbaru
      const [paidEvents, distributedEvents] = await Promise.all([
        contract.queryFilter(contract.filters.RoyaltyPaid(), 0, 'latest'),
        contract.queryFilter(contract.filters.RoyaltyDistributed(), 0, 'latest'),
      ]);

      // Kelompokkan distribusi berdasarkan transactionHash
      const distributionsByTx = {};
      distributedEvents.forEach((ev) => {
        const txHash = ev.transactionHash;
        if (!distributionsByTx[txHash]) {
          distributionsByTx[txHash] = [];
        }
        distributionsByTx[txHash].push({
          collaborator: ev.args.collaborator,
          role: ev.args.role,
          amount: ev.args.amount,
        });
      });

      // Gabungkan event RoyaltyPaid dengan rincian pembagiannya
      const records = paidEvents
        .map((ev) => {
          const tokenId = ev.args.tokenId.toString();
          const songInfo = songMap[tokenId];
          return {
            txHash: ev.transactionHash,
            blockNumber: ev.blockNumber,
            tokenId,
            songTitle: songInfo ? songInfo.title : `Lagu #${tokenId}`,
            songArtist: songInfo ? songInfo.artist : '-',
            payer: ev.args.payer,
            totalAmount: ev.args.totalAmount,
            timestamp: ev.args.timestamp,
            distributions: distributionsByTx[ev.transactionHash] || [],
          };
        })
        .sort((a, b) => Number(b.timestamp) - Number(a.timestamp));

      setHistory(records);
    } catch (err) {
      setError(getWalletErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [selectedSongId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handlePayRoyalty(e) {
    e.preventDefault();
    setPayMessage({ type: '', text: '', txHash: '' });

    if (!selectedSongId) {
      setPayMessage({ type: 'error', text: 'Pilih lagu terlebih dahulu.' });
      return;
    }

    const numericAmount = Number(amount);
    if (!amount || Number.isNaN(numericAmount) || numericAmount <= 0) {
      setPayMessage({ type: 'error', text: 'Masukkan nominal royalti lebih dari 0.' });
      return;
    }

    setPaying(true);
    try {
      const contract = await getContract(true);
      const valueWei = ethers.parseEther(amount.toString());

      const tx = await contract.payRoyalty(selectedSongId, { value: valueWei });
      setPayMessage({
        type: 'info',
        text: 'Transaksi dikirim, menunggu konfirmasi jaringan...',
        txHash: tx.hash,
      });

      await tx.wait();

      setPayMessage({
        type: 'success',
        text: 'Pembayaran royalti berhasil & telah didistribusikan ke kolaborator!',
        txHash: tx.hash,
      });
      setAmount('');

      // Muat ulang tabel riwayat setelah pembayaran berhasil
      await loadData();
    } catch (err) {
      setPayMessage({
        type: 'error',
        text: getWalletErrorMessage(err),
        txHash: '',
      });
    } finally {
      setPaying(false);
    }
  }

  const filteredHistory =
    filterTokenId === 'all'
      ? history
      : history.filter((item) => item.tokenId === filterTokenId);

  const alertClass =
    payMessage.type === 'error'
      ? 'alert alert-error'
      : payMessage.type === 'success'
      ? 'alert alert-success'
      : 'alert alert-info';

  return (
    <section>
      <div className="page-header">
        <h1>Riwayat Royalti</h1>
        <p className="muted">
          Pantau seluruh transaksi pembayaran royalti, rincian distribusi otomatis ke kolaborator, dan kirim pembayaran baru langsung melalui Payment Splitter.
        </p>
      </div>

      {/* Form Pembayaran Royalti */}
      <div className="card">
        <h2>Bayar Royalti Lagu</h2>
        <form onSubmit={handlePayRoyalty} className="history-form">
          <div>
            <label htmlFor="song-select" className="form-label">
              Pilih Lagu
            </label>
            <select
              id="song-select"
              name="song-select"
              className="form-control"
              value={selectedSongId}
              onChange={(e) => setSelectedSongId(e.target.value)}
              disabled={paying || songs.length === 0}
            >
              {songs.length === 0 ? (
                <option value="">Belum ada lagu terdaftar</option>
              ) : (
                songs.map((song) => (
                  <option key={song.tokenId} value={song.tokenId}>
                    #{song.tokenId} — {song.title} ({song.artist})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label htmlFor="royalty-amount" className="form-label">
              Nominal (CMU)
            </label>
            <input
              id="royalty-amount"
              name="royalty-amount"
              type="number"
              step="any"
              min="0"
              placeholder="Contoh: 0.01"
              className="form-control"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              disabled={paying || songs.length === 0}
            />
          </div>

          <div>
            <button type="submit" className="btn" disabled={paying || songs.length === 0}>
              {paying ? 'Memproses Transaksi...' : 'Bayar & Bagi Royalti'}
            </button>
          </div>
        </form>

        {payMessage.text && (
          <div className={alertClass} style={{ marginTop: '1rem' }}>
            <p style={{ margin: 0 }}>{payMessage.text}</p>
            {payMessage.txHash && (
              <p style={{ margin: '0.3rem 0 0', fontSize: '0.85rem' }}>
                Tx Hash:{' '}
                {getExplorerTxUrl(payMessage.txHash) ? (
                  <a
                    href={getExplorerTxUrl(payMessage.txHash)}
                    target="_blank"
                    rel="noreferrer"
                    className="mono"
                  >
                    {shortenAddress(payMessage.txHash)} ↗
                  </a>
                ) : (
                  <code className="mono">{shortenAddress(payMessage.txHash)}</code>
                )}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Tabel Riwayat Royalti */}
      <div className="card" style={{ marginTop: '1.25rem' }}>
        <div className="history-card-header">
          <h2>Riwayat Transaksi</h2>
          <div className="history-controls">
            <select
              id="history-song-filter"
              name="history-song-filter"
              aria-label="Filter berdasarkan lagu"
              className="form-control"
              value={filterTokenId}
              onChange={(e) => setFilterTokenId(e.target.value)}
            >
              <option value="all">Semua Lagu</option>
              {songs.map((song) => (
                <option key={song.tokenId} value={song.tokenId}>
                  #{song.tokenId} — {song.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={loadData}
              disabled={loading}
            >
              {loading ? 'Memuat...' : 'Refresh'}
            </button>
          </div>
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: '1rem', wordBreak: 'break-word' }}>
            {error}
          </div>
        )}

        {loading ? (
          <p className="muted">Memuat riwayat royalti dari blockchain...</p>
        ) : filteredHistory.length === 0 ? (
          <div className="alert">Belum ada transaksi pembayaran royalti.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Lagu</th>
                  <th>Pembayar</th>
                  <th>Nominal</th>
                  <th>Rincian Pembagian</th>
                  <th>Tx Hash</th>
                </tr>
              </thead>
              <tbody>
                {filteredHistory.map((item) => {
                  const explorerUrl = getExplorerTxUrl(item.txHash);
                  return (
                    <tr key={`${item.txHash}-${item.tokenId}`}>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatDate(item.timestamp)}</td>
                      <td>
                        <div><strong>{item.songTitle}</strong></div>
                        <div className="muted" style={{ fontSize: '0.82rem' }}>
                          #{item.tokenId} &middot; {item.songArtist}
                        </div>
                      </td>
                      <td className="mono">{shortenAddress(item.payer)}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <strong className="mono">{ethers.formatEther(item.totalAmount)} CMU</strong>
                      </td>
                      <td>
                        {item.distributions.length === 0 ? (
                          <span className="muted">-</span>
                        ) : (
                          <ul className="history-dist-list">
                            {item.distributions.map((dist, idx) => (
                              <li key={`${item.txHash}-${idx}`}>
                                <strong>{dist.role || 'Kolaborator'}</strong> ({shortenAddress(dist.collaborator)}):{' '}
                                <span className="mono">{ethers.formatEther(dist.amount)} CMU</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
                      <td className="mono" style={{ whiteSpace: 'nowrap' }}>
                        {explorerUrl ? (
                          <a href={explorerUrl} target="_blank" rel="noreferrer">
                            {shortenAddress(item.txHash)} ↗
                          </a>
                        ) : (
                          <span title={item.txHash}>{shortenAddress(item.txHash)}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
