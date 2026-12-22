// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title MusicRoyalty
 * @notice Kontrak ERC-721 untuk mencatat hak cipta master lagu dan
 *         mendistribusikan pembayaran royalti secara otomatis ke seluruh
 *         kolaborator menggunakan mekanisme Payment Splitter (push payment).
 *
 * Branch: feat/smart-contract
 * PIC: Damar Sadewa Putra Purwanta (20230140110)
 *
 * Catatan desain:
 * - Self-contained (tanpa import eksternal) agar bisa langsung di-compile di
 *   Remix IDE, Hardhat, Foundry, maupun solc standar.
 * - Menggunakan basis points (10000 = 100%) sehingga mendukung pembagian
 *   desimal hingga dua angka di belakang koma (mis. 33.33% = 3333).
 * - Sisa pembulatan wei (dust) dikirimkan ke kolaborator pertama sehingga
 *   tidak ada saldo yang tersangkut di dalam kontrak.
 */
interface IERC165 {
    function supportsInterface(bytes4 interfaceId) external view returns (bool);
}

interface IERC721 is IERC165 {
    event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);
    event Approval(address indexed owner, address indexed approved, uint256 indexed tokenId);
    event ApprovalForAll(address indexed owner, address indexed operator, bool approved);

    function balanceOf(address owner) external view returns (uint256 balance);
    function ownerOf(uint256 tokenId) external view returns (address owner);
    function safeTransferFrom(address from, address to, uint256 tokenId, bytes calldata data) external;
    function safeTransferFrom(address from, address to, uint256 tokenId) external;
    function transferFrom(address from, address to, uint256 tokenId) external;
    function approve(address to, uint256 tokenId) external;
    function setApprovalForAll(address operator, bool approved) external;
    function getApproved(uint256 tokenId) external view returns (address operator);
    function isApprovedForAll(address owner, address operator) external view returns (bool);
}

interface IERC721Metadata is IERC721 {
    function name() external view returns (string memory);
    function symbol() external view returns (string memory);
    function tokenURI(uint256 tokenId) external view returns (string memory);
}

interface IERC721Receiver {
    function onERC721Received(
        address operator,
        address from,
        uint256 tokenId,
        bytes calldata data
    ) external returns (bytes4);
}

contract MusicRoyalty is IERC721Metadata {
    // -------------------------------------------------------------------------
    // Constants
    // -------------------------------------------------------------------------
    uint16 public constant TOTAL_BPS = 10000; // 100.00%
    uint256 public constant MAX_COLLABORATORS = 10;

    // -------------------------------------------------------------------------
    // Structs
    // -------------------------------------------------------------------------
    struct Collaborator {
        address payable wallet;
        string role;
        uint16 shareBps; // Total seluruh kolaborator wajib 10000 (100%)
    }

    struct SongInput {
        string title;
        string artist;
        string genre;
        string description;
        string audioURI;
        string coverURI;
        string metadataURI;
    }

    struct Song {
        uint256 tokenId;
        string title;
        string artist;
        string genre;
        string description;
        string audioURI;
        string coverURI;
        string metadataURI;
        address creator;
        uint256 createdAt;
        uint256 totalRoyalty;
    }

    struct RoyaltyRecord {
        uint256 tokenId;
        address payer;
        uint256 totalAmount;
        uint256 timestamp;
    }

    // -------------------------------------------------------------------------
    // Events
    // -------------------------------------------------------------------------
    event SongMinted(
        uint256 indexed tokenId,
        address indexed creator,
        string title,
        string metadataURI,
        uint256 createdAt
    );

    event RoyaltyPaid(
        uint256 indexed tokenId,
        address indexed payer,
        uint256 totalAmount,
        uint256 timestamp
    );

    event RoyaltyDistributed(
        uint256 indexed tokenId,
        address payable indexed collaborator,
        string role,
        uint256 amount,
        uint256 timestamp
    );

    // -------------------------------------------------------------------------
    // ERC-721 State
    // -------------------------------------------------------------------------
    string private _name;
    string private _symbol;
    uint256 private _nextTokenId = 1;

    mapping(uint256 => address) private _owners;
    mapping(address => uint256) private _balances;
    mapping(uint256 => address) private _tokenApprovals;
    mapping(address => mapping(address => bool)) private _operatorApprovals;

    // -------------------------------------------------------------------------
    // Music Royalty State
    // -------------------------------------------------------------------------
    mapping(uint256 => Song) private _songs;
    mapping(uint256 => Collaborator[]) private _collaborators;
    mapping(uint256 => RoyaltyRecord[]) private _royaltyHistory;
    mapping(bytes32 => bool) private _audioRegistered;
    uint256[] private _allTokenIds;

    // Reentrancy guard state
    uint256 private constant _NOT_ENTERED = 1;
    uint256 private constant _ENTERED = 2;
    uint256 private _status = _NOT_ENTERED;

    // -------------------------------------------------------------------------
    // Modifiers
    // -------------------------------------------------------------------------
    modifier nonReentrant() {
        require(_status != _ENTERED, "ReentrancyGuard: reentrant call");
        _status = _ENTERED;
        _;
        _status = _NOT_ENTERED;
    }

    modifier songExists(uint256 tokenId) {
        require(_owners[tokenId] != address(0), "MusicRoyalty: lagu tidak ditemukan");
        _;
    }

    // -------------------------------------------------------------------------
    // Constructor
    // -------------------------------------------------------------------------
    constructor() {
        _name = "MusikRoyaltiNFT";
        _symbol = "MRN";
    }

    // -------------------------------------------------------------------------
    // Core Music & Payment Splitter Functions
    // -------------------------------------------------------------------------

    /**
     * @notice Mencetak NFT hak cipta master lagu baru beserta daftar kolaborator.
     * @param input Data metadata lagu (judul, artis, genre, deskripsi, URI IPFS)
     * @param collaborators Daftar kolaborator dengan total shareBps == 10000 (100%)
     */
    function mintSong(
        SongInput calldata input,
        Collaborator[] calldata collaborators
    ) external returns (uint256) {
        require(bytes(input.title).length > 0, "MusicRoyalty: judul wajib diisi");
        require(bytes(input.audioURI).length > 0, "MusicRoyalty: audioURI wajib diisi");
        require(
            collaborators.length > 0 && collaborators.length <= MAX_COLLABORATORS,
            "MusicRoyalty: jumlah kolaborator harus 1-10"
        );

        bytes32 audioHash = keccak256(bytes(input.audioURI));
        require(!_audioRegistered[audioHash], "MusicRoyalty: audio sudah terdaftar");

        uint256 totalBps = 0;
        for (uint256 i = 0; i < collaborators.length; i++) {
            require(
                collaborators[i].wallet != address(0),
                "MusicRoyalty: alamat kolaborator tidak valid"
            );
            require(
                collaborators[i].shareBps > 0,
                "MusicRoyalty: persentase kolaborator harus > 0"
            );
            totalBps += collaborators[i].shareBps;
        }
        require(totalBps == TOTAL_BPS, "MusicRoyalty: total persentase harus 100% (10000 bps)");

        uint256 tokenId = _nextTokenId++;
        _audioRegistered[audioHash] = true;

        _songs[tokenId] = Song({
            tokenId: tokenId,
            title: input.title,
            artist: input.artist,
            genre: input.genre,
            description: input.description,
            audioURI: input.audioURI,
            coverURI: input.coverURI,
            metadataURI: input.metadataURI,
            creator: msg.sender,
            createdAt: block.timestamp,
            totalRoyalty: 0
        });

        for (uint256 i = 0; i < collaborators.length; i++) {
            _collaborators[tokenId].push(
                Collaborator({
                    wallet: collaborators[i].wallet,
                    role: collaborators[i].role,
                    shareBps: collaborators[i].shareBps
                })
            );
        }

        _allTokenIds.push(tokenId);
        _mint(msg.sender, tokenId);

        emit SongMinted(tokenId, msg.sender, input.title, input.metadataURI, block.timestamp);
        return tokenId;
    }

    /**
     * @notice Membayar royalti untuk lagu tertentu dan langsung membagi dana ke
     *         seluruh dompet kolaborator sesuai persentase (Payment Splitter).
     */
    function payRoyalty(uint256 tokenId) external payable nonReentrant songExists(tokenId) {
        require(msg.value > 0, "MusicRoyalty: nominal pembayaran harus > 0");

        Collaborator[] storage collabs = _collaborators[tokenId];
        uint256 len = collabs.length;
        require(len > 0, "MusicRoyalty: kolaborator tidak ditemukan");

        _songs[tokenId].totalRoyalty += msg.value;
        _royaltyHistory[tokenId].push(
            RoyaltyRecord({
                tokenId: tokenId,
                payer: msg.sender,
                totalAmount: msg.value,
                timestamp: block.timestamp
            })
        );

        uint256 distributed = 0;
        uint256[] memory amounts = new uint256[](len);

        for (uint256 i = 0; i < len; i++) {
            uint256 shareAmount = (msg.value * collabs[i].shareBps) / TOTAL_BPS;
            amounts[i] = shareAmount;
            distributed += shareAmount;
        }

        // Sisa pembulatan (dust) dikirimkan ke kolaborator pertama
        uint256 remainder = msg.value - distributed;
        if (remainder > 0) {
            amounts[0] += remainder;
        }

        for (uint256 i = 0; i < len; i++) {
            if (amounts[i] > 0) {
                (bool success, ) = collabs[i].wallet.call{value: amounts[i]}("");
                require(success, "MusicRoyalty: gagal mengirim royalti ke kolaborator");
                emit RoyaltyDistributed(
                    tokenId,
                    collabs[i].wallet,
                    collabs[i].role,
                    amounts[i],
                    block.timestamp
                );
            }
        }

        emit RoyaltyPaid(tokenId, msg.sender, msg.value, block.timestamp);
    }

    // -------------------------------------------------------------------------
    // View Functions
    // -------------------------------------------------------------------------

    function totalSongs() external view returns (uint256) {
        return _allTokenIds.length;
    }

    function getSong(uint256 tokenId) external view songExists(tokenId) returns (Song memory) {
        return _songs[tokenId];
    }

    function getAllSongs() external view returns (Song[] memory) {
        uint256 count = _allTokenIds.length;
        Song[] memory songs = new Song[](count);
        for (uint256 i = 0; i < count; i++) {
            songs[i] = _songs[_allTokenIds[i]];
        }
        return songs;
    }

    function getCollaborators(uint256 tokenId)
        external
        view
        songExists(tokenId)
        returns (Collaborator[] memory)
    {
        return _collaborators[tokenId];
    }

    function getRoyaltyHistory(uint256 tokenId)
        external
        view
        songExists(tokenId)
        returns (RoyaltyRecord[] memory)
    {
        return _royaltyHistory[tokenId];
    }

    function getSongsByCollaborator(address account) external view returns (uint256[] memory) {
        uint256 total = _allTokenIds.length;
        uint256 matchCount = 0;

        for (uint256 i = 0; i < total; i++) {
            uint256 tokenId = _allTokenIds[i];
            Collaborator[] storage collabs = _collaborators[tokenId];
            for (uint256 j = 0; j < collabs.length; j++) {
                if (collabs[j].wallet == account) {
                    matchCount++;
                    break;
                }
            }
        }

        uint256[] memory result = new uint256[](matchCount);
        uint256 idx = 0;
        for (uint256 i = 0; i < total; i++) {
            uint256 tokenId = _allTokenIds[i];
            Collaborator[] storage collabs = _collaborators[tokenId];
            for (uint256 j = 0; j < collabs.length; j++) {
                if (collabs[j].wallet == account) {
                    result[idx++] = tokenId;
                    break;
                }
            }
        }

        return result;
    }

    /**
     * @notice Simulasi pembagian dana untuk nominal tertentu (dalam wei).
     */
    function previewSplit(uint256 tokenId, uint256 amount)
        external
        view
        songExists(tokenId)
        returns (uint256[] memory)
    {
        Collaborator[] storage collabs = _collaborators[tokenId];
        uint256 len = collabs.length;
        uint256[] memory amounts = new uint256[](len);
        uint256 distributed = 0;

        for (uint256 i = 0; i < len; i++) {
            uint256 shareAmount = (amount * collabs[i].shareBps) / TOTAL_BPS;
            amounts[i] = shareAmount;
            distributed += shareAmount;
        }

        uint256 remainder = amount - distributed;
        if (remainder > 0 && len > 0) {
            amounts[0] += remainder;
        }

        return amounts;
    }

    // -------------------------------------------------------------------------
    // ERC-165 & ERC-721 Metadata
    // -------------------------------------------------------------------------

    function supportsInterface(bytes4 interfaceId) public pure override returns (bool) {
        return
            interfaceId == type(IERC165).interfaceId ||
            interfaceId == type(IERC721).interfaceId ||
            interfaceId == type(IERC721Metadata).interfaceId;
    }

    function name() public view override returns (string memory) {
        return _name;
    }

    function symbol() public view override returns (string memory) {
        return _symbol;
    }

    function tokenURI(uint256 tokenId) public view override songExists(tokenId) returns (string memory) {
        return _songs[tokenId].metadataURI;
    }

    // -------------------------------------------------------------------------
    // ERC-721 Core Functions
    // -------------------------------------------------------------------------

    function balanceOf(address owner) public view override returns (uint256) {
        require(owner != address(0), "ERC721: alamat zero tidak valid");
        return _balances[owner];
    }

    function ownerOf(uint256 tokenId) public view override songExists(tokenId) returns (address) {
        return _owners[tokenId];
    }

    function approve(address to, uint256 tokenId) public override {
        address owner = ownerOf(tokenId);
        require(to != owner, "ERC721: approval ke pemilik saat ini");
        require(
            msg.sender == owner || isApprovedForAll(owner, msg.sender),
            "ERC721: bukan pemilik atau operator"
        );
        _tokenApprovals[tokenId] = to;
        emit Approval(owner, to, tokenId);
    }

    function getApproved(uint256 tokenId) public view override songExists(tokenId) returns (address) {
        return _tokenApprovals[tokenId];
    }

    function setApprovalForAll(address operator, bool approved) public override {
        require(operator != msg.sender, "ERC721: approve ke diri sendiri");
        _operatorApprovals[msg.sender][operator] = approved;
        emit ApprovalForAll(msg.sender, operator, approved);
    }

    function isApprovedForAll(address owner, address operator) public view override returns (bool) {
        return _operatorApprovals[owner][operator];
    }

    function transferFrom(address from, address to, uint256 tokenId) public override {
        require(_isApprovedOrOwner(msg.sender, tokenId), "ERC721: tidak memiliki izin transfer");
        _transfer(from, to, tokenId);
    }

    function safeTransferFrom(address from, address to, uint256 tokenId) public override {
        safeTransferFrom(from, to, tokenId, "");
    }

    function safeTransferFrom(
        address from,
        address to,
        uint256 tokenId,
        bytes memory data
    ) public override {
        require(_isApprovedOrOwner(msg.sender, tokenId), "ERC721: tidak memiliki izin transfer");
        _transfer(from, to, tokenId);
        require(
            _checkOnERC721Received(from, to, tokenId, data),
            "ERC721: penerima tidak mengimplementasikan IERC721Receiver"
        );
    }

    // -------------------------------------------------------------------------
    // Internal Helpers
    // -------------------------------------------------------------------------

    function _mint(address to, uint256 tokenId) internal {
        require(to != address(0), "ERC721: tidak bisa mint ke address zero");
        require(_owners[tokenId] == address(0), "ERC721: token sudah ada");

        _balances[to] += 1;
        _owners[tokenId] = to;

        emit Transfer(address(0), to, tokenId);
    }

    function _isApprovedOrOwner(address spender, uint256 tokenId) internal view returns (bool) {
        address owner = ownerOf(tokenId);
        return (spender == owner || getApproved(tokenId) == spender || isApprovedForAll(owner, spender));
    }

    function _transfer(address from, address to, uint256 tokenId) internal {
        require(ownerOf(tokenId) == from, "ERC721: transfer dari alamat yang salah");
        require(to != address(0), "ERC721: tidak bisa transfer ke address zero");

        delete _tokenApprovals[tokenId];

        _balances[from] -= 1;
        _balances[to] += 1;
        _owners[tokenId] = to;

        emit Transfer(from, to, tokenId);
    }

    function _checkOnERC721Received(
        address from,
        address to,
        uint256 tokenId,
        bytes memory data
    ) private returns (bool) {
        if (to.code.length > 0) {
            try IERC721Receiver(to).onERC721Received(msg.sender, from, tokenId, data) returns (
                bytes4 retval
            ) {
                return retval == IERC721Receiver.onERC721Received.selector;
            } catch {
                return false;
            }
        }
        return true;
    }
}
