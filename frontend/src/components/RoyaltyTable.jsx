/**
 * RoyaltyTable
 * Branch: feat/song-detail
 * PIC: Muhammad Islam (20230140220)
 *
 * TODO:
 * - Tampilkan daftar kolaborator (alamat wallet, peran, persentase bagi hasil)
 * - Tambahkan kolom simulasi pembagian dana berdasarkan input nominal royalti
 */
export default function RoyaltyTable({ collaborators = [] }) {
  return (
    <div className="card">
      <h3>Tabel Kredit &amp; Bagi Hasil Kolaborator</h3>
      {collaborators.length === 0 ? (
        <p className="muted" style={{ marginTop: '0.5rem' }}>
          Belum ada data kolaborator (placeholder).
        </p>
      ) : (
        <p className="muted" style={{ marginTop: '0.5rem' }}>
          {collaborators.length} kolaborator terdaftar.
        </p>
      )}
    </div>
  );
}
