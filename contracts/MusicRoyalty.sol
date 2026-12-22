// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title MusicRoyalty
 * @notice Kontrak ERC-721 untuk mencatat hak cipta master lagu dan
 *         mendistribusikan royalti otomatis ke kolaborator (Payment Splitter).
 *
 * Branch: feat/smart-contract
 * PIC: Damar Sadewa Putra Purwanta (20230140110)
 *
 * TODO:
 * - Warisi ERC721URIStorage & Ownable dari OpenZeppelin (atau implementasi minimal)
 * - Definisikan struct Collaborator (address wallet, string role, uint256 sharePercent/basisPoints)
 * - Definisikan struct Song (tokenId, title, artist, genre, audioURI, coverURI, totalRoyalty)
 * - Implementasi fungsi mintSong(...) dengan validasi total persentase kolaborator == 100%
 * - Implementasi fungsi payRoyalty(uint256 tokenId) payable yang otomatis membagi dana ke kolaborator
 * - Definisikan event SongMinted dan RoyaltyPaid (untuk riwayat royalti di frontend)
 * - Tambahkan fungsi view (getSong, getCollaborators, getTotalSongs, dsb.)
 * - Compile, deploy ke jaringan blockchain internal Prodi TI UMY, lalu salin ABI ke frontend/src/abi/MusicRoyalty.json
 */
contract MusicRoyalty {
    // Placeholder state & struct untuk disepakati bersama tim frontend
    struct Collaborator {
        address payable wallet;
        string role;
        uint256 share; // persentase (mis. total 100 atau 10000 basis points)
    }

    struct Song {
        uint256 tokenId;
        string title;
        string artist;
        string genre;
        string metadataURI;
    }

    event SongMinted(
        uint256 indexed tokenId,
        address indexed owner,
        string title,
        string metadataURI
    );

    event RoyaltyPaid(
        uint256 indexed tokenId,
        address indexed payer,
        uint256 amount,
        uint256 timestamp
    );
}
