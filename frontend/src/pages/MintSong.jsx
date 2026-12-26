import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ethers } from 'ethers';
import {
  CONTRACT_ADDRESS,
  connectWallet,
  getContract,
} from '../utils/contract.js';
import {
  MAX_AUDIO_SIZE_BYTES,
  MAX_COVER_SIZE_BYTES,
  formatFileSize,
  ipfsToHttp,
  isPinataConfigured,
  uploadFileToIPFS,
  uploadMetadataToIPFS,
  validateAudioFile,
  validateCoverFile,
} from '../utils/ipfs.js';
import './MintSong.css';

const TOTAL_BPS = 10000;
const MAX_COLLABORATORS = 10;
const ZERO_ADDRESS = ethers.ZeroAddress;
const EXPLORER_URL = (import.meta.env.VITE_EXPLORER_URL || '').replace(/\/$/, '');

const GENRE_SUGGESTIONS = [
  'Pop',
  'Rock',
  'Indie',
  'Hip-Hop',
  'R&B',
  'Jazz',
  'Akustik',
  'Elektronik',
  'Dangdut',
  'Tradisional',
];

const ROLE_SUGGESTIONS = [
  'Penulis Lirik',
  'Komposer',
  'Produser',
  'Vokalis',
  'Arranger',
  'Mixing & Mastering',
  'Instrumentalis',
];

function createCollaborator(sharePercent = '') {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    wallet: '',
    role: '',
    sharePercent,
  };
}

function percentToBps(value) {
  if (value === '' || value === null || value === undefined) return 0;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.round(parsed * 100);
}

function bpsToPercentString(bps) {
  const value = bps / 100;
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, '');
}

function extractMintError(err) {
  if (err?.code === 'ACTION_REJECTED' || err?.code === 4001) {
    return 'Transaksi dibatalkan oleh pengguna di MetaMask.';
  }
  return (
    err?.reason ||
    err?.shortMessage ||
    err?.message ||
    'Terjadi kesalahan saat melakukan registrasi lagu & mint NFT.'
  );
}

function extractTokenIdFromReceipt(receipt, contract) {
  if (!receipt?.logs || !contract?.interface) return null;

  for (const log of receipt.logs) {
    try {
      const parsed = contract.interface.parseLog(log);
      if (parsed?.name === 'SongMinted' && parsed.args?.tokenId !== undefined) {
        return parsed.args.tokenId.toString();
      }
    } catch {
      // Abaikan log dari kontrak lain atau yang tidak cocok ABI
    }
  }
  return null;
}

/**
 * Halaman Registrasi Lagu, Upload IPFS & Mint NFT
 * Branch: feat/mint-song
 * PIC: Kamilia Nurmala Hayati (20230140108)
 */
export default function MintSong() {
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [genre, setGenre] = useState('');
  const [description, setDescription] = useState('');

  const [audioFile, setAudioFile] = useState(null);
  const [audioError, setAudioError] = useState('');
  const [audioPreviewUrl, setAudioPreviewUrl] = useState('');

  const [coverFile, setCoverFile] = useState(null);
  const [coverError, setCoverError] = useState('');
  const [coverPreviewUrl, setCoverPreviewUrl] = useState('');

  const [collaborators, setCollaborators] = useState(() => [createCollaborator('100')]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [formError, setFormError] = useState('');
  const [mintResult, setMintResult] = useState(null);

  const audioInputRef = useRef(null);
  const coverInputRef = useRef(null);

  const pinataReady = isPinataConfigured();
  const contractReady =
    ethers.isAddress(CONTRACT_ADDRESS) && CONTRACT_ADDRESS.toLowerCase() !== ZERO_ADDRESS;

  // Kelola ObjectURL preview audio agar tidak bocor memori
  useEffect(() => {
    if (!audioFile) {
      setAudioPreviewUrl('');
      return undefined;
    }
    const url = URL.createObjectURL(audioFile);
    setAudioPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [audioFile]);

  // Kelola ObjectURL preview cover agar tidak bocor memori
  useEffect(() => {
    if (!coverFile) {
      setCoverPreviewUrl('');
      return undefined;
    }
    const url = URL.createObjectURL(coverFile);
    setCoverPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [coverFile]);

  const totalBps = useMemo(
    () => collaborators.reduce((sum, item) => sum + percentToBps(item.sharePercent), 0),
    [collaborators]
  );

  const remainingBps = TOTAL_BPS - totalBps;
  const totalPercentDisplay = (totalBps / 100).toFixed(2);

  function handleAudioChange(e) {
    const file = e.target.files?.[0] || null;
    setFormError('');

    if (!file) {
      setAudioFile(null);
      setAudioError('');
      return;
    }

    const validationErr = validateAudioFile(file);
    if (validationErr) {
      setAudioFile(null);
      setAudioError(validationErr);
      e.target.value = '';
      return;
    }

    setAudioError('');
    setAudioFile(file);
  }

  function handleCoverChange(e) {
    const file = e.target.files?.[0] || null;
    setFormError('');

    if (!file) {
      setCoverFile(null);
      setCoverError('');
      return;
    }

    const validationErr = validateCoverFile(file);
    if (validationErr) {
      setCoverFile(null);
      setCoverError(validationErr);
      e.target.value = '';
      return;
    }

    setCoverError('');
    setCoverFile(file);
  }

  function handleClearAudio() {
    setAudioFile(null);
    setAudioError('');
    if (audioInputRef.current) audioInputRef.current.value = '';
  }

  function handleClearCover() {
    setCoverFile(null);
    setCoverError('');
    if (coverInputRef.current) coverInputRef.current.value = '';
  }

  function handleCollaboratorChange(id, field, value) {
    setCollaborators((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  }

  function handleAddCollaborator() {
    if (collaborators.length >= MAX_COLLABORATORS) return;
    const defaultShare = remainingBps > 0 ? bpsToPercentString(remainingBps) : '';
    setCollaborators((prev) => [...prev, createCollaborator(defaultShare)]);
  }

  function handleRemoveCollaborator(id) {
    if (collaborators.length <= 1) return;
    setCollaborators((prev) => prev.filter((item) => item.id !== id));
  }

  function handleSplitEvenly() {
    const count = collaborators.length;
    if (count === 0) return;

    const baseBps = Math.floor(TOTAL_BPS / count);
    const remainder = TOTAL_BPS - baseBps * count;

    setCollaborators((prev) =>
      prev.map((item, idx) => ({
        ...item,
        sharePercent: bpsToPercentString(idx === 0 ? baseBps + remainder : baseBps),
      }))
    );
  }

  async function handleFillMyWallet() {
    setFormError('');
    try {
      const { address } = await connectWallet();
      setCollaborators((prev) => {
        const emptyIdx = prev.findIndex((item) => !item.wallet.trim());
        const targetIdx = emptyIdx !== -1 ? emptyIdx : 0;
        return prev.map((item, idx) =>
          idx === targetIdx ? { ...item, wallet: address } : item
        );
      });
    } catch (err) {
      setFormError(extractMintError(err));
    }
  }

  function validateForm() {
    if (!title.trim()) return 'Judul lagu wajib diisi.';
    if (!artist.trim()) return 'Nama musisi / artis wajib diisi.';
    if (!genre.trim()) return 'Genre lagu wajib diisi.';

    const audioValidation = validateAudioFile(audioFile);
    if (audioValidation) return audioValidation;

    const coverValidation = validateCoverFile(coverFile);
    if (coverValidation) return coverValidation;

    if (collaborators.length === 0 || collaborators.length > MAX_COLLABORATORS) {
      return `Jumlah kolaborator harus antara 1 sampai ${MAX_COLLABORATORS}.`;
    }

    let sumBps = 0;
    for (let i = 0; i < collaborators.length; i += 1) {
      const c = collaborators[i];
      const idxLabel = `Kolaborator #${i + 1}`;
      const wallet = c.wallet.trim();

      if (!wallet || !ethers.isAddress(wallet) || wallet.toLowerCase() === ZERO_ADDRESS) {
        return `${idxLabel}: alamat wallet tidak valid.`;
      }

      if (!c.role.trim()) {
        return `${idxLabel}: peran kolaborator wajib diisi.`;
      }

      const bps = percentToBps(c.sharePercent);
      if (bps <= 0) {
        return `${idxLabel}: persentase royalti harus lebih dari 0%.`;
      }

      sumBps += bps;
    }

    if (sumBps !== TOTAL_BPS) {
      return `Total persentase kolaborator wajib tepat 100% (10000 bps). Saat ini: ${(
        sumBps / 100
      ).toFixed(2)}% (${sumBps} bps).`;
    }

    if (!pinataReady) {
      return 'VITE_PINATA_JWT belum diatur di frontend/.env. Tidak dapat mengunggah file ke IPFS.';
    }

    if (!contractReady) {
      return 'VITE_CONTRACT_ADDRESS belum diatur di frontend/.env (masih address zero).';
    }

    return null;
  }

  function handleResetForm() {
    setTitle('');
    setArtist('');
    setGenre('');
    setDescription('');
    handleClearAudio();
    handleClearCover();
    setCollaborators([createCollaborator('100')]);
    setFormError('');
    setStatusMessage('');
    setMintResult(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');
    setMintResult(null);

    const validationError = validateForm();
    if (validationError) {
      setFormError(validationError);
      return;
    }

    const formattedCollaborators = collaborators.map((c) => ({
      wallet: ethers.getAddress(c.wallet.trim()),
      role: c.role.trim(),
      shareBps: percentToBps(c.sharePercent),
    }));

    const trimmedTitle = title.trim();
    const trimmedArtist = artist.trim();
    const trimmedGenre = genre.trim();
    const trimmedDescription = description.trim();

    try {
      setIsSubmitting(true);

      setStatusMessage('1/5 Memeriksa koneksi MetaMask...');
      await connectWallet();

      setStatusMessage('2/5 Mengunggah file audio ke IPFS...');
      const audioURI = await uploadFileToIPFS(audioFile, {
        type: 'audio',
        name: `${trimmedTitle}-audio-${audioFile.name}`,
      });

      setStatusMessage('3/5 Mengunggah file cover ke IPFS...');
      const coverURI = await uploadFileToIPFS(coverFile, {
        type: 'cover',
        name: `${trimmedTitle}-cover-${coverFile.name}`,
      });

      setStatusMessage('4/5 Mengunggah metadata JSON NFT ke IPFS...');
      const metadataPayload = {
        name: trimmedTitle,
        description: trimmedDescription || `${trimmedTitle} oleh ${trimmedArtist}`,
        image: coverURI,
        animation_url: audioURI,
        attributes: [
          { trait_type: 'Artist', value: trimmedArtist },
          { trait_type: 'Genre', value: trimmedGenre },
          { trait_type: 'Collaborators', value: formattedCollaborators.length },
        ],
        properties: {
          title: trimmedTitle,
          artist: trimmedArtist,
          genre: trimmedGenre,
          audioURI,
          coverURI,
          collaborators: formattedCollaborators.map((c) => ({
            wallet: c.wallet,
            role: c.role,
            shareBps: c.shareBps,
            sharePercent: c.shareBps / 100,
          })),
        },
      };

      const metadataURI = await uploadMetadataToIPFS(metadataPayload, {
        name: `${trimmedTitle}-metadata.json`,
      });

      setStatusMessage('5/5 Mengirim transaksi mintSong ke smart contract (konfirmasi di MetaMask)...');
      const contract = await getContract(true);
      const songInput = {
        title: trimmedTitle,
        artist: trimmedArtist,
        genre: trimmedGenre,
        description: trimmedDescription,
        audioURI,
        coverURI,
        metadataURI,
      };

      const tx = await contract.mintSong(songInput, formattedCollaborators);
      setStatusMessage('Menunggu konfirmasi transaksi di blockchain...');
      const receipt = await tx.wait();

      const txHash = receipt?.hash || tx.hash;
      const tokenId = extractTokenIdFromReceipt(receipt, contract);

      setMintResult({
        tokenId,
        txHash,
        title: trimmedTitle,
        audioURI,
        coverURI,
        metadataURI,
      });
      setStatusMessage('');
    } catch (err) {
      setStatusMessage('');
      setFormError(extractMintError(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="mint-page">
      <div className="mint-header">
        <h1>Registrasi Lagu &amp; Mint NFT</h1>
        <p className="muted">
          Unggah file audio (maks. 10 MB) &amp; cover ke IPFS, tentukan pembagian royalti
          kolaborator (total 100%), lalu cetak NFT hak cipta master lagu.
        </p>
      </div>

      {(!pinataReady || !contractReady) && (
        <div className="mint-banner mint-banner-warning">
          <strong>Konfigurasi lingkungan belum lengkap:</strong>
          <ul style={{ marginLeft: '1.25rem', marginTop: '0.25rem' }}>
            {!pinataReady && (
              <li>
                <code>VITE_PINATA_JWT</code> belum diisi di <code>frontend/.env</code> (diperlukan
                untuk upload ke IPFS Pinata).
              </li>
            )}
            {!contractReady && (
              <li>
                <code>VITE_CONTRACT_ADDRESS</code> belum diisi alamat kontrak hasil deploy di{' '}
                <code>frontend/.env</code>.
              </li>
            )}
          </ul>
        </div>
      )}

      {mintResult && (
        <div className="mint-banner mint-banner-success">
          <strong>NFT Hak Cipta Lagu Berhasil Di-Mint!</strong>
          <div className="mint-result-list">
            <div className="mint-result-item">
              <span>Judul:</span>
              <strong>{mintResult.title}</strong>
            </div>
            {mintResult.tokenId && (
              <div className="mint-result-item">
                <span>Token ID:</span>
                <strong>#{mintResult.tokenId}</strong>
              </div>
            )}
            <div className="mint-result-item">
              <span>Transaction Hash:</span>
              {EXPLORER_URL ? (
                <a
                  href={`${EXPLORER_URL}/tx/${mintResult.txHash}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  {mintResult.txHash}
                </a>
              ) : (
                <strong>{mintResult.txHash}</strong>
              )}
            </div>
            <div className="mint-result-item">
              <span>Audio IPFS:</span>
              <a href={ipfsToHttp(mintResult.audioURI)} target="_blank" rel="noreferrer">
                {mintResult.audioURI}
              </a>
            </div>
            <div className="mint-result-item">
              <span>Cover IPFS:</span>
              <a href={ipfsToHttp(mintResult.coverURI)} target="_blank" rel="noreferrer">
                {mintResult.coverURI}
              </a>
            </div>
            <div className="mint-result-item">
              <span>Metadata JSON:</span>
              <a href={ipfsToHttp(mintResult.metadataURI)} target="_blank" rel="noreferrer">
                {mintResult.metadataURI}
              </a>
            </div>
          </div>

          <div className="mint-result-actions">
            {mintResult.tokenId && (
              <Link to={`/song/${mintResult.tokenId}`} className="btn">
                Lihat Detail Lagu #{mintResult.tokenId}
              </Link>
            )}
            <button type="button" className="btn btn-secondary" onClick={handleResetForm}>
              Daftarkan Lagu Baru
            </button>
          </div>
        </div>
      )}

      <form className="mint-form" onSubmit={handleSubmit} noValidate>
        {/* Bagian 1: Metadata Lagu */}
        <div className="card">
          <h2 className="mint-section-title">1. Metadata Lagu</h2>
          <p className="muted" style={{ marginBottom: '1rem' }}>
            Informasi dasar karya musik yang akan dicatat permanen pada NFT.
          </p>

          <div className="mint-grid-2">
            <div className="mint-field">
              <label htmlFor="song-title">
                Judul Lagu <span className="mint-required">*</span>
              </label>
              <input
                id="song-title"
                type="text"
                className="mint-input"
                placeholder="Contoh: Senja di Yogyakarta"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={isSubmitting}
                required
              />
            </div>

            <div className="mint-field">
              <label htmlFor="song-artist">
                Nama Musisi / Artis <span className="mint-required">*</span>
              </label>
              <input
                id="song-artist"
                type="text"
                className="mint-input"
                placeholder="Contoh: Kelompok 6 Band"
                value={artist}
                onChange={(e) => setArtist(e.target.value)}
                disabled={isSubmitting}
                required
              />
            </div>

            <div className="mint-field">
              <label htmlFor="song-genre">
                Genre <span className="mint-required">*</span>
              </label>
              <input
                id="song-genre"
                type="text"
                list="genre-options"
                className="mint-input"
                placeholder="Pilih atau ketik genre..."
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                disabled={isSubmitting}
                required
              />
              <datalist id="genre-options">
                {GENRE_SUGGESTIONS.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </div>

            <div className="mint-field">
              <label htmlFor="song-description">Deskripsi Lagu (Opsional)</label>
              <textarea
                id="song-description"
                className="mint-textarea"
                placeholder="Ceritakan secara singkat latar belakang atau catatan hak cipta lagu ini..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={isSubmitting}
              />
            </div>
          </div>
        </div>

        {/* Bagian 2: Upload Audio & Cover ke IPFS */}
        <div className="card">
          <h2 className="mint-section-title">2. Berkas Media (IPFS)</h2>
          <p className="muted" style={{ marginBottom: '1rem' }}>
            File audio dan cover akan disimpan secara terdesentralisasi di IPFS sebelum minting.
          </p>

          <div className="mint-grid-2">
            {/* Upload Audio */}
            <div className="mint-field">
              <label htmlFor="song-audio">
                File Audio (Maks. {formatFileSize(MAX_AUDIO_SIZE_BYTES)}){' '}
                <span className="mint-required">*</span>
              </label>
              <div className="mint-upload-box">
                <input
                  ref={audioInputRef}
                  id="song-audio"
                  type="file"
                  accept="audio/*,.mp3,.wav,.ogg,.flac,.m4a,.aac"
                  onChange={handleAudioChange}
                  disabled={isSubmitting}
                />
                <span className="mint-field-hint">
                  Format: MP3, WAV, OGG, FLAC, M4A, AAC. Maksimal 10 MB.
                </span>

                {audioError && <span className="mint-field-error">{audioError}</span>}

                {audioFile && (
                  <>
                    <div className="mint-file-meta">
                      <span className="mint-file-name" title={audioFile.name}>
                        {audioFile.name} ({formatFileSize(audioFile.size)})
                      </span>
                      <button
                        type="button"
                        className="btn btn-danger-ghost"
                        onClick={handleClearAudio}
                        disabled={isSubmitting}
                      >
                        Hapus
                      </button>
                    </div>
                    {audioPreviewUrl && (
                      <audio controls src={audioPreviewUrl} className="mint-audio-preview">
                        Browser Anda tidak mendukung pemutar audio.
                      </audio>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Upload Cover */}
            <div className="mint-field">
              <label htmlFor="song-cover">
                File Cover Lagu (Maks. {formatFileSize(MAX_COVER_SIZE_BYTES)}){' '}
                <span className="mint-required">*</span>
              </label>
              <div className="mint-upload-box">
                <input
                  ref={coverInputRef}
                  id="song-cover"
                  type="file"
                  accept="image/*,.jpg,.jpeg,.png,.webp,.gif"
                  onChange={handleCoverChange}
                  disabled={isSubmitting}
                />
                <span className="mint-field-hint">
                  Format: JPG, PNG, WEBP, GIF. Disarankan rasio 1:1 (persegi).
                </span>

                {coverError && <span className="mint-field-error">{coverError}</span>}

                {coverFile && (
                  <>
                    <div className="mint-file-meta">
                      <span className="mint-file-name" title={coverFile.name}>
                        {coverFile.name} ({formatFileSize(coverFile.size)})
                      </span>
                      <button
                        type="button"
                        className="btn btn-danger-ghost"
                        onClick={handleClearCover}
                        disabled={isSubmitting}
                      >
                        Hapus
                      </button>
                    </div>
                    {coverPreviewUrl && (
                      <img
                        src={coverPreviewUrl}
                        alt="Pratinjau cover lagu"
                        className="mint-cover-preview"
                      />
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Bagian 3: Daftar Kolaborator & Pembagian Royalti */}
        <div className="card">
          <div className="mint-section-header">
            <div>
              <h2 className="mint-section-title">3. Kolaborator &amp; Pembagian Royalti</h2>
              <p className="muted">
                Tambahkan 1–{MAX_COLLABORATORS} kolaborator. Total persentase wajib tepat{' '}
                <strong>100% (10000 bps)</strong>. Mendukung hingga 2 angka desimal (mis. 33.33%).
              </p>
            </div>

            <div className="mint-collab-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleFillMyWallet}
                disabled={isSubmitting}
              >
                Isi Wallet Saya
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleSplitEvenly}
                disabled={isSubmitting || collaborators.length === 0}
              >
                Bagi Rata
              </button>
              <button
                type="button"
                className="btn"
                onClick={handleAddCollaborator}
                disabled={isSubmitting || collaborators.length >= MAX_COLLABORATORS}
              >
                + Tambah Kolaborator
              </button>
            </div>
          </div>

          <datalist id="role-options">
            {ROLE_SUGGESTIONS.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>

          <div className="mint-collab-list">
            {collaborators.map((collab, idx) => {
              const trimmedWallet = collab.wallet.trim();
              const walletInvalid =
                Boolean(trimmedWallet) &&
                (!ethers.isAddress(trimmedWallet) ||
                  trimmedWallet.toLowerCase() === ZERO_ADDRESS);
              const shareBps = percentToBps(collab.sharePercent);

              return (
                <div key={collab.id} className="mint-collab-row">
                  <div className="mint-field">
                    <label htmlFor={`collab-wallet-${collab.id}`}>
                      Alamat Wallet #{idx + 1} <span className="mint-required">*</span>
                    </label>
                    <input
                      id={`collab-wallet-${collab.id}`}
                      type="text"
                      className={`mint-input ${walletInvalid ? 'mint-input-invalid' : ''}`}
                      placeholder="0x..."
                      value={collab.wallet}
                      onChange={(e) =>
                        handleCollaboratorChange(collab.id, 'wallet', e.target.value)
                      }
                      disabled={isSubmitting}
                      required
                    />
                    {walletInvalid && (
                      <span className="mint-field-error">Alamat wallet Ethereum tidak valid.</span>
                    )}
                  </div>

                  <div className="mint-field">
                    <label htmlFor={`collab-role-${collab.id}`}>
                      Peran <span className="mint-required">*</span>
                    </label>
                    <input
                      id={`collab-role-${collab.id}`}
                      type="text"
                      list="role-options"
                      className="mint-input"
                      placeholder="Mis. Komposer / Vokalis"
                      value={collab.role}
                      onChange={(e) =>
                        handleCollaboratorChange(collab.id, 'role', e.target.value)
                      }
                      disabled={isSubmitting}
                      required
                    />
                  </div>

                  <div className="mint-field">
                    <label htmlFor={`collab-share-${collab.id}`}>
                      Persentase <span className="mint-required">*</span>
                    </label>
                    <div className="mint-share-input-wrap">
                      <input
                        id={`collab-share-${collab.id}`}
                        type="number"
                        step="0.01"
                        min="0.01"
                        max="100"
                        className="mint-input"
                        placeholder="0"
                        value={collab.sharePercent}
                        onChange={(e) =>
                          handleCollaboratorChange(collab.id, 'sharePercent', e.target.value)
                        }
                        disabled={isSubmitting}
                        required
                      />
                      <span className="mint-share-suffix">%</span>
                    </div>
                    <span className="mint-bps-badge">{shareBps} bps</span>
                  </div>

                  <div className="mint-field" style={{ paddingTop: '1.65rem' }}>
                    <button
                      type="button"
                      className="btn btn-danger-ghost"
                      onClick={() => handleRemoveCollaborator(collab.id)}
                      disabled={isSubmitting || collaborators.length <= 1}
                      title={
                        collaborators.length <= 1
                          ? 'Minimal harus ada 1 kolaborator'
                          : 'Hapus kolaborator'
                      }
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mint-total-box">
            <div className="mint-total-row">
              <span>
                Total Pembagian Royalti: <strong>{totalPercentDisplay}%</strong> ({totalBps} /{' '}
                {TOTAL_BPS} bps)
              </span>

              {totalBps === TOTAL_BPS ? (
                <span className="mint-status-pill mint-status-valid">Valid (100%)</span>
              ) : totalBps < TOTAL_BPS ? (
                <span className="mint-status-pill mint-status-under">
                  Kurang {(remainingBps / 100).toFixed(2)}%
                </span>
              ) : (
                <span className="mint-status-pill mint-status-over">
                  Kelebihan {(Math.abs(remainingBps) / 100).toFixed(2)}%
                </span>
              )}
            </div>

            <div className="mint-progress-track">
              <div
                className={`mint-progress-fill ${
                  totalBps === TOTAL_BPS
                    ? 'mint-progress-valid'
                    : totalBps < TOTAL_BPS
                    ? 'mint-progress-under'
                    : 'mint-progress-over'
                }`}
                style={{ width: `${Math.min(100, (totalBps / TOTAL_BPS) * 100)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Status / Error & Tombol Submit */}
        {statusMessage && (
          <div className="mint-banner mint-banner-info" role="status">
            {statusMessage}
          </div>
        )}

        {formError && (
          <div className="mint-banner mint-banner-error" role="alert">
            {formError}
          </div>
        )}

        <div className="mint-submit-row">
          <p className="muted">
            Pastikan MetaMask terhubung ke jaringan Prodi TI UMY sebelum melakukan Mint NFT.
          </p>
          <button
            type="submit"
            className="btn"
            disabled={isSubmitting || totalBps !== TOTAL_BPS}
          >
            {isSubmitting ? 'Memproses Upload & Mint...' : 'Upload ke IPFS & Mint NFT'}
          </button>
        </div>
      </form>
    </section>
  );
}
