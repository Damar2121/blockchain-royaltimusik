/**
 * Halaman Pembayaran & Riwayat Royalti
 * Branch: feat/royalty-history
 * PIC: Panji Pranantya Immadulhaq (20230140230)
 *
 * TODO:
 * - Query event RoyaltyPaid dari smart contract via utils/contract.js
 * - Tampilkan tabel riwayat pembayaran: waktu, lagu, pembayar, nominal, rincian pembagian, dan tx hash
 * - Sediakan tautan tx hash ke Block Explorer
 * - Sediakan aksi pembayaran royalti (memanggil Payment Splitter)
 */
export default function RoyaltyHistory() {
  return (
    <section>
      <h1>Riwayat Royalti</h1>
      <p className="muted">
        Placeholder halaman pembayaran &amp; riwayat royalti (<code>feat/royalty-history</code>).
      </p>
      <div className="card">
        <p className="muted">Daftar transaksi pembayaran royalti akan ditampilkan di sini.</p>
      </div>
    </section>
  );
}
