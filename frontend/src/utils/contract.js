import { ethers } from 'ethers';
import contractArtifact from '../abi/MusicRoyalty.json';

export const RPC_URL = import.meta.env.VITE_RPC_URL || 'http://10.64.24.106:8585';
export const CHAIN_ID = Number(import.meta.env.VITE_CHAIN_ID || 1912);
export const HEX_CHAIN_ID = `0x${CHAIN_ID.toString(16)}`;
export const CHAIN_NAME = import.meta.env.VITE_CHAIN_NAME || 'CointmuDevnet';
export const EXPLORER_URL = (import.meta.env.VITE_EXPLORER_URL || '').replace(/\/+$/, '');

export const CONTRACT_ADDRESS =
  import.meta.env.VITE_CONTRACT_ADDRESS || '0x0000000000000000000000000000000000000000';

export const CONTRACT_ABI = Array.isArray(contractArtifact)
  ? contractArtifact
  : contractArtifact.abi || [];

export function shortenAddress(address) {
  if (!address) return '';
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export function getExplorerUrl(type, value) {
  if (!EXPLORER_URL || !value) return '';
  return `${EXPLORER_URL}/${type}/${value}`;
}

export function formatIpfsUrl(uri = '') {
  if (!uri) return '';
  if (uri.startsWith('ipfs://')) {
    return `https://gateway.pinata.cloud/ipfs/${uri.replace('ipfs://', '')}`;
  }
  return uri;
}

export async function getCurrentChainId() {
  if (!window.ethereum) return null;
  const hexChainId = await window.ethereum.request({ method: 'eth_chainId' });
  return Number(hexChainId);
}

export async function switchNetwork() {
  if (!window.ethereum) {
    throw new Error('MetaMask belum terpasang di browser Anda.');
  }

  const currentChainId = await getCurrentChainId();
  if (currentChainId === CHAIN_ID) {
    return true;
  }

  try {
    await window.ethereum.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: HEX_CHAIN_ID }],
    });
    return true;
  } catch (err) {
    if (err?.code === 4902 || err?.data?.originalError?.code === 4902) {
      await window.ethereum.request({
        method: 'wallet_addEthereumChain',
        params: [
          {
            chainId: HEX_CHAIN_ID,
            chainName: CHAIN_NAME,
            rpcUrls: [RPC_URL],
            nativeCurrency: { name: 'CointMU', symbol: 'CMU', decimals: 18 },
          },
        ],
      });
      return true;
    }
    throw err;
  }
}

export function getWalletErrorMessage(err) {
  if (err?.code === 4001) return 'Permintaan ditolak di MetaMask.';
  if (err?.code === -32002) return 'Masih ada permintaan tertunda. Buka MetaMask untuk menyelesaikannya.';
  if (/https/i.test(err?.message || '')) {
    return `MetaMask menolak RPC http. Tambahkan jaringan manual: RPC ${RPC_URL}, Chain ID ${CHAIN_ID}.`;
  }
  return err?.message || 'Gagal menghubungkan MetaMask.';
}

export async function disconnectWallet() {
  try {
    await window.ethereum?.request({
      method: 'wallet_revokePermissions',
      params: [{ eth_accounts: {} }],
    });
  } catch {
    // MetaMask versi lama belum mendukung; aplikasi tetap dianggap logout
  }
}

export async function connectWallet() {
  if (!window.ethereum) {
    throw new Error('MetaMask belum terpasang di browser Anda.');
  }

  const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });

  if (!accounts || accounts.length === 0) {
    throw new Error('Tidak ada akun yang dipilih di MetaMask.');
  }

  let networkError = null;
  try {
    await switchNetwork();
  } catch (err) {
    networkError = err;
  }

  const provider = new ethers.BrowserProvider(window.ethereum);
  const signer = await provider.getSigner();
  const chainId = await getCurrentChainId();

  return {
    provider,
    signer,
    address: accounts[0],
    chainId,
    networkError,
  };
}

export async function getContract(withSigner = false) {
  if (!window.ethereum) {
    throw new Error('MetaMask belum terpasang di browser Anda.');
  }

  if (withSigner) await switchNetwork();

  const provider = new ethers.BrowserProvider(window.ethereum);
  const runner = withSigner ? await provider.getSigner() : provider;

  return new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, runner);
}

export async function getReadOnlyContract() {
  if (!CONTRACT_ADDRESS || CONTRACT_ADDRESS === '0x0000000000000000000000000000000000000000') {
    throw new Error('CONTRACT_ADDRESS belum diatur di .env');
  }

  if (window.ethereum) {
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const network = await provider.getNetwork();
      if (Number(network.chainId) === CHAIN_ID) {
        return new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, provider);
      }
    } catch {
      // Fall back to the configured RPC if the wallet provider is unavailable.
    }
  }

  const provider = new ethers.JsonRpcProvider(RPC_URL);
  return new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, provider);
}