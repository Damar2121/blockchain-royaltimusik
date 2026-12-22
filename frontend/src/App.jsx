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
        <Link to="/" className="navbar-brand">
          Royalti Musik Digital
        </Link>

        <nav className="navbar-links">
          <NavLink to="/" end>
            Katalog
          </NavLink>
          <NavLink to="/mint">Mint Lagu</NavLink>
          <NavLink to="/history">Riwayat Royalti</NavLink>
        </nav>

        <WalletButton />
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
        Kelompok 6 &middot; Sistem Manajemen Hak Cipta &amp; Royalti Musik Digital
      </footer>
    </div>
  );
}
