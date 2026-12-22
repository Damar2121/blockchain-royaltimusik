/**
 * AudioPlayer
 * Branch: feat/catalog-player
 * PIC: Lyvia Ayuning Larastari (20230140182)
 *
 * TODO:
 * - Terima props audioUrl (dari IPFS gateway), title, artist, coverUrl
 * - Implementasikan pemutar audio sederhana (play/pause, progress bar, volume/durasi)
 */
export default function AudioPlayer({ audioUrl, title }) {
  return (
    <div className="card">
      <p className="muted">
        Placeholder <strong>AudioPlayer</strong> {title ? `— ${title}` : ''}
      </p>
      {audioUrl ? (
        <audio controls src={audioUrl} style={{ width: '100%', marginTop: '0.5rem' }}>
          Browser Anda tidak mendukung elemen audio.
        </audio>
      ) : (
        <p className="muted" style={{ marginTop: '0.25rem' }}>
          Belum ada sumber audio IPFS.
        </p>
      )}
    </div>
  );
}
