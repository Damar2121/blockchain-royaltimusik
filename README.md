# Sistem Manajemen Hak Cipta & Royalti Musik Digital

Aplikasi berbasis blockchain untuk mencatat hak cipta master lagu dalam bentuk NFT (ERC-721) dan membagi pembayaran royalti secara otomatis ke dompet setiap kolaborator menggunakan *smart contract payment splitter*.

## Anggota Kelompok 6

| No | Nama | NIM |
|---|---|---|
| 1 | Yoga Prasetyo Nurdzakki | 20230140089 |
| 2 | Kamilia Nurmala Hayati | 20230140108 |
| 3 | Damar Sadewa Putra Purwanta | 20230140110 |
| 4 | Lyvia Ayuning Larastari | 20230140182 |
| 5 | Muhammad Islam | 20230140220 |
| 6 | Panji Pranantya Immadulhaq | 20230140230 |

## Deskripsi Singkat

Musisi independen sering menghadapi kesulitan dalam membuktikan kepemilikan asli sebuah karya digital serta mengelola pembagian royalti antar-kolaborator (penulis lirik, komposer, produser, vokalis) secara transparan. Aplikasi ini memanfaatkan teknologi blockchain pada jaringan internal Prodi TI UMY dan penyimpanan IPFS untuk mencatat kepemilikan lagu secara permanen sekaligus mendistribusikan royalti secara otomatis tanpa perantara.

## Fitur Utama

1. **Koneksi Dompet:** Login menggunakan MetaMask sebagai identitas pengguna tanpa email atau kata sandi.
2. **Registrasi Lagu & Mint NFT:** Unggah file audio (maks. 10 MB) dan cover ke IPFS, isi metadata lagu beserta daftar kolaborator (total 100%), lalu *mint* NFT hak cipta.
3. **Katalog & Pemutar Audio:** Menampilkan daftar lagu lengkap dengan cover, genre, nama musisi, dan pemutar audio sederhana.
4. **Halaman Detail Lagu:** Menampilkan informasi hak cipta, tabel kredit kolaborator (peran dan persentase), simulasi pembagian dana, serta tautan ke Block Explorer.
5. **Pembayaran & Pembagian Otomatis:** Transaksi pembayaran melalui *smart contract* yang langsung membagi dan mengirimkan dana sesuai persentase ke dompet setiap kolaborator.
6. **Riwayat Royalti:** Mencatat daftar pembayaran pada setiap lagu beserta rincian pembagian, waktu transaksi, dan *transaction hash*.

## Teknologi

* **Smart Contract:** ERC-721 (NFT) & Payment Splitter
* **Penyimpanan:** IPFS
* **Frontend:** Web sederhana terintegrasi MetaMask
* **Jaringan:** Server & jaringan blockchain internal Prodi TI UMY
