import AudioPlayer from '../components/AudioPlayer.jsx';

/**
 * Halaman Katalog Lagu & Pemutar Audio
 * Branch: feat/catalog-player
 * PIC: Lyvia Ayuning Larastari (20230140182)
 *
 * TODO:
 * - Ambil daftar lagu dari smart contract (melalui utils/contract.js)
 * - Tampilkan kartu lagu lengkap dengan cover, judul, musisi, genre, dan tautan ke /song/:tokenId
 * - Integrasikan AudioPlayer untuk memutar lagu yang dipilih
 */
export default function Catalog() {
  return (
    <section>
      <h1>Katalog Lagu</h1>
      <p className="muted">
        Placeholder halaman katalog lagu (<code>feat/catalog-player</code>).
      </p>
      <AudioPlayer />
    </section>
  );
}
