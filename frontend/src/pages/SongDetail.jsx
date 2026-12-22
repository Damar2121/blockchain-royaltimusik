import { useParams } from 'react-router-dom';
import RoyaltyTable from '../components/RoyaltyTable.jsx';
import PayRoyaltyForm from '../components/PayRoyaltyForm.jsx';

/**
 * Halaman Detail Lagu
 * Branch: feat/song-detail (info hak cipta, tabel kolaborator, simulasi dana, tautan explorer)
 *         feat/smart-contract (komponen pembayaran otomatis PayRoyaltyForm)
 * PIC: Muhammad Islam (20230140220) & Damar Sadewa Putra Purwanta (20230140110)
 *
 * TODO:
 * - Ambil detail lagu & daftar kolaborator berdasarkan tokenId dari smart contract
 * - Tampilkan info hak cipta, cover, pemutar audio, dan tautan ke Block Explorer
 * - Tampilkan RoyaltyTable dan fitur simulasi pembagian dana
 * - Teruskan daftar collaborators dari contract ke PayRoyaltyForm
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
      <PayRoyaltyForm tokenId={tokenId} />
    </section>
  );
}
