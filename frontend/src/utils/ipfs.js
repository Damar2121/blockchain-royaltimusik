/**
 * Helper Upload & Resolusi URL IPFS (Pinata)
 * Branch: feat/mint-song
 * PIC: Kamilia Nurmala Hayati (20230140108)
 *
 * Menggunakan VITE_PINATA_JWT dari file .env untuk mengunggah file audio
 * (maks. 10 MB), cover lagu, dan metadata JSON ERC-721 ke IPFS.
 */

export const MAX_AUDIO_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_COVER_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const RAW_GATEWAY = import.meta.env.VITE_IPFS_GATEWAY || 'https://ipfs.io/ipfs/';
export const IPFS_GATEWAY = RAW_GATEWAY.endsWith('/') ? RAW_GATEWAY : `${RAW_GATEWAY}/`;

const PINATA_API_BASE = 'https://api.pinata.cloud/pinning';

const AUDIO_EXTENSIONS = ['.mp3', '.wav', '.ogg', '.flac', '.m4a', '.aac', '.webm'];
const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];

function getPinataJwt() {
  return (import.meta.env.VITE_PINATA_JWT || '').trim();
}

export function isPinataConfigured() {
  return Boolean(getPinataJwt());
}

function hasAllowedExtension(fileName = '', allowedExtensions = []) {
  const lower = fileName.toLowerCase();
  return allowedExtensions.some((ext) => lower.endsWith(ext));
}

export function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function validateAudioFile(file) {
  if (!file) {
    return 'File audio wajib diunggah.';
  }

  const isAudioMime = Boolean(file.type && file.type.startsWith('audio/'));
  const isAudioExt = hasAllowedExtension(file.name, AUDIO_EXTENSIONS);
  if (!isAudioMime && !isAudioExt) {
    return 'Format file audio tidak didukung. Gunakan MP3, WAV, OGG, FLAC, M4A, atau AAC.';
  }

  if (file.size <= 0) {
    return 'File audio kosong atau tidak valid.';
  }

  if (file.size > MAX_AUDIO_SIZE_BYTES) {
    return `Ukuran file audio (${formatFileSize(file.size)}) melebihi batas maksimal 10 MB.`;
  }

  return null;
}

export function validateCoverFile(file) {
  if (!file) {
    return 'File cover lagu wajib diunggah.';
  }

  const isImageMime = Boolean(file.type && file.type.startsWith('image/'));
  const isImageExt = hasAllowedExtension(file.name, IMAGE_EXTENSIONS);
  if (!isImageMime && !isImageExt) {
    return 'Format cover tidak didukung. Gunakan JPG, PNG, WEBP, atau GIF.';
  }

  if (file.size <= 0) {
    return 'File cover kosong atau tidak valid.';
  }

  if (file.size > MAX_COVER_SIZE_BYTES) {
    return `Ukuran file cover (${formatFileSize(file.size)}) melebihi batas maksimal 5 MB.`;
  }

  return null;
}

export function ipfsToHttp(uri) {
  if (!uri) return '';
  if (uri.startsWith('ipfs://')) {
    return `${IPFS_GATEWAY}${uri.slice('ipfs://'.length)}`;
  }
  return uri;
}

async function parsePinataError(response, fallbackMessage) {
  try {
    const body = await response.json();
    const detail =
      body?.error?.details ||
      body?.error?.reason ||
      (typeof body?.error === 'string' ? body.error : '') ||
      body?.message;
    if (detail) {
      return `${fallbackMessage}: ${detail}`;
    }
  } catch {
    // Abaikan jika respons bukan JSON
  }
  return `${fallbackMessage} (HTTP ${response.status}).`;
}

/**
 * Mengunggah file (audio atau cover) ke IPFS melalui Pinata.
 * @param {File} file - File yang akan diunggah
 * @param {{ type?: 'audio' | 'cover', name?: string }} [options]
 * @returns {Promise<string>} URI IPFS dalam format ipfs://<CID>
 */
export async function uploadFileToIPFS(file, options = {}) {
  if (!file) {
    throw new Error('File yang akan diunggah ke IPFS tidak boleh kosong.');
  }

  if (options.type === 'audio') {
    const audioErr = validateAudioFile(file);
    if (audioErr) throw new Error(audioErr);
  } else if (options.type === 'cover') {
    const coverErr = validateCoverFile(file);
    if (coverErr) throw new Error(coverErr);
  }

  const jwt = getPinataJwt();
  if (!jwt) {
    throw new Error(
      'VITE_PINATA_JWT belum dikonfigurasi di frontend/.env. Tambahkan JWT Pinata Anda terlebih dahulu.'
    );
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append(
    'pinataMetadata',
    JSON.stringify({
      name: options.name || file.name,
    })
  );

  const response = await fetch(`${PINATA_API_BASE}/pinFileToIPFS`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${jwt}`,
    },
    body: formData,
  });

  if (!response.ok) {
    throw new Error(await parsePinataError(response, 'Gagal mengunggah file ke IPFS'));
  }

  const data = await response.json();
  if (!data?.IpfsHash) {
    throw new Error('Respons Pinata tidak menyertakan CID (IpfsHash).');
  }

  return `ipfs://${data.IpfsHash}`;
}

/**
 * Mengunggah metadata lagu dalam format JSON ke IPFS melalui Pinata.
 * @param {Record<string, unknown>} metadata - Objek metadata ERC-721 lagu
 * @param {{ name?: string }} [options]
 * @returns {Promise<string>} URI IPFS dalam format ipfs://<CID>
 */
export async function uploadMetadataToIPFS(metadata, options = {}) {
  if (!metadata || typeof metadata !== 'object') {
    throw new Error('Metadata lagu harus berupa objek JSON yang valid.');
  }

  const jwt = getPinataJwt();
  if (!jwt) {
    throw new Error(
      'VITE_PINATA_JWT belum dikonfigurasi di frontend/.env. Tambahkan JWT Pinata Anda terlebih dahulu.'
    );
  }

  const response = await fetch(`${PINATA_API_BASE}/pinJSONToIPFS`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${jwt}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      pinataContent: metadata,
      pinataMetadata: {
        name: options.name || metadata.name || 'song-metadata.json',
      },
    }),
  });

  if (!response.ok) {
    throw new Error(await parsePinataError(response, 'Gagal mengunggah metadata JSON ke IPFS'));
  }

  const data = await response.json();
  if (!data?.IpfsHash) {
    throw new Error('Respons Pinata tidak menyertakan CID metadata (IpfsHash).');
  }

  return `ipfs://${data.IpfsHash}`;
}
