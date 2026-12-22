/**
 * Halaman Registrasi Lagu, Upload IPFS & Mint NFT
 * Branch: feat/mint-song
 * PIC: Kamilia Nurmala Hayati (20230140108)
 *
 * TODO:
 * - Form metadata lagu: judul, nama musisi, genre, file audio (maks. 10 MB), file cover
 * - Form dinamis daftar kolaborator (wallet address, peran, persentase)
 * - Validasi total persentase kolaborator wajib == 100%
 * - Upload audio, cover, dan metadata JSON ke IPFS via utils/ipfs.js
 * - Panggil fungsi mintSong(...) pada smart contract via utils/contract.js
 */
export default function MintSong() {
  return (
    <section>
      <h1>Registrasi Lagu &amp; Mint NFT</h1>
      <p className="muted">
        Placeholder halaman mint lagu (<code>feat/mint-song</code>).
      </p>
      <div className="card">
        <p className="muted">Form upload IPFS dan mint NFT akan diimplementasikan di sini.</p>
      </div>
    </section>
  );
}
