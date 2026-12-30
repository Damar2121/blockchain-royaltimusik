import { Routes, Route, NavLink, Link } from 'react-router-dom';
import WalletButton from './components/WalletButton.jsx';
import Catalog from './pages/Catalog.jsx';
import MintSong from './pages/MintSong.jsx';
import SongDetail from './pages/SongDetail.jsx';
import RoyaltyHistory from './pages/RoyaltyHistory.jsx';

export default function App() {
  return (
    <div className="app-layout">
      <header className="navbar">
        <div className="navbar-inner">
          <Link to="/" className="navbar-brand">
            <span className="brand-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                <path d="M18 4v10.55A4 4 0 1 1 16 11V7l-8 2v7.55A4 4 0 1 1 6 13V7l12-3z" />
              </svg>
            </span>
            <span>Royalti Musik Digital</span>
          </Link>

          <nav className="navbar-links" aria-label="Navigasi Utama">
            <NavLink to="/" end>
              Katalog
            </NavLink>
            <NavLink to="/mint">Mint Lagu</NavLink>
            <NavLink to="/history">Riwayat Royalti</NavLink>
          </nav>

          <WalletButton />
        </div>
      </header>

      <main className="main-content">
        <Routes>
          <Route path="/" element={<Catalog />} />
          <Route path="/mint" element={<MintSong />} />
          <Route path="/song/:tokenId" element={<SongDetail />} />
          <Route path="/history" element={<RoyaltyHistory />} />
        </Routes>
      </main>

      <footer className="footer">
        Kelompok 6 &middot; Sistem Manajemen Hak Cipta &amp; Royalti Musik Digital &middot; CointmuDevnet
      </footer>
    </div>
  );
}
