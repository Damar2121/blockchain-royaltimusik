/**
 * WalletButton
 * Branch: feat/wallet-auth
 * PIC: Damar Sadewa Putra Purwanta (20230140110)
 *
 * TODO:
 * - Integrasikan koneksi MetaMask melalui utils/contract.js
 * - Tampilkan alamat wallet yang disingkat (mis. 0x1234...abcd) saat terhubung
 * - Tangani event accountsChanged dan chainChanged
 * - Tampilkan peringatan jika MetaMask belum terpasang atau jaringan tidak sesuai
 */
export default function WalletButton() {
  return (
    <button type="button" className="btn" disabled>
      Hubungkan Wallet
    </button>
  );
}
