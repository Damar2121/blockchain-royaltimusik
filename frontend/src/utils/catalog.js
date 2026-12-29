import { getReadOnlyContract, formatIpfsUrl } from './contract';

// Ubah struct Song dari kontrak menjadi objek yang dipakai komponen.
// Nama field mengikuti ABI: audioURI dan coverURI.
export function normalizeSong(raw) {
  return {
    tokenId: raw.tokenId.toString(),
    title: raw.title,
    artist: raw.artist,
    genre: raw.genre,
    audioUrl: formatIpfsUrl(raw.audioURI),
    coverUrl: formatIpfsUrl(raw.coverURI),
    creator: raw.creator,
  };
}

export async function fetchAllSongs() {
  const contract = await getReadOnlyContract();
  const raw = await contract.getAllSongs();
  return raw.map(normalizeSong);
}

// getSongsByCollaborator hanya mengembalikan daftar tokenId,
// jadi detail setiap lagu diambil lewat getSong.
export async function fetchCollaboratorSongs(address) {
  const contract = await getReadOnlyContract();
  const ids = await contract.getSongsByCollaborator(address);
  const songs = await Promise.all(ids.map((id) => contract.getSong(id)));
  return songs.map(normalizeSong);
}

// Alamat wallet yang sudah terhubung, tanpa memunculkan popup MetaMask
export async function getConnectedAddress() {
  if (!window.ethereum) return null;
  const accounts = await window.ethereum.request({ method: 'eth_accounts' });
  return accounts[0] || null;
}