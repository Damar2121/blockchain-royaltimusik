import { useParams } from 'react-router-dom';
import RoyaltyTable from '../components/RoyaltyTable.jsx';

/**
 * Halaman Detail Lagu
 * Branch: feat/song-detail (info hak cipta, tabel kolaborator, simulasi dana, tautan explorer)
 *         feat/royalty-history (tombol/form pembayaran royalti via Payment Splitter)
 * PIC: Muhammad Islam (20230140220) & Panji Pranantya Immadulhaq (20230140230)
 *
 * TODO:
 * - Ambil detail lagu & daftar kolaborator berdasarkan tokenId dari smart contract
 * - Tampilkan info hak cipta, cover, pemutar audio, dan tautan ke Block Explorer
 * - Tampilkan RoyaltyTable dan fitur simulasi pembagian dana
 * - Tambahkan form pembayaran royalti yang memanggil payRoyalty(tokenId)
 */
export default function SongDetail() {
  const { tokenId } = useParams();

  return (
    <section>
      <h1>Detail Lagu #{tokenId}</h1>
      <p className="muted">
        Placeholder halaman detail lagu (<code>feat/song-detail</code>).
      </p>
      <RoyaltyTable />
    </section>
  );
}
