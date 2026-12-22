/**
 * Helper Upload & Resolusi URL IPFS
 * Branch: feat/mint-song
 * PIC: Kamilia Nurmala Hayati (20230140108)
 *
 * TODO:
 * - Integrasikan upload file audio (maks. 10 MB), cover, dan metadata JSON ke layanan IPFS (mis. Pinata)
 * - Gunakan VITE_PINATA_JWT dari file .env (jangan pernah commit JWT asli ke repo!)
 */

export const MAX_AUDIO_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const IPFS_GATEWAY =
  import.meta.env.VITE_IPFS_GATEWAY || 'https://ipfs.io/ipfs/';

export function ipfsToHttp(uri) {
  if (!uri) return '';
  if (uri.startsWith('ipfs://')) {
    return `${IPFS_GATEWAY}${uri.slice('ipfs://'.length)}`;
  }
  return uri;
}

export async function uploadFileToIPFS(_file) {
  throw new Error('uploadFileToIPFS belum diimplementasikan (branch feat/mint-song).');
}

export async function uploadMetadataToIPFS(_metadata) {
  throw new Error('uploadMetadataToIPFS belum diimplementasikan (branch feat/mint-song).');
}
