import { ethers } from 'ethers';
import contractArtifact from '../abi/MusicRoyalty.json';

/**
 * Helper koneksi MetaMask & instance smart contract (ethers.js v6)
 * Branch: feat/wallet-auth
 * PIC: Damar Sadewa Putra Purwanta (20230140110)
 *
 * TODO:
 * - Lengkapi fungsi switchNetwork() untuk jaringan blockchain internal Prodi TI UMY
 * - Validasi VITE_CONTRACT_ADDRESS & ABI setelah contract di-deploy
 */

export const CONTRACT_ADDRESS =
  import.meta.env.VITE_CONTRACT_ADDRESS || '0x0000000000000000000000000000000000000000';

export const CONTRACT_ABI = contractArtifact.abi || [];

export async function connectWallet() {
  if (!window.ethereum) {
    throw new Error('MetaMask belum terpasang di browser Anda.');
  }

  const provider = new ethers.BrowserProvider(window.ethereum);
  const accounts = await provider.send('eth_requestAccounts', []);
  const signer = await provider.getSigner();

  return {
    provider,
    signer,
    address: accounts[0],
  };
}

export async function getContract(withSigner = false) {
  if (!window.ethereum) {
    throw new Error('MetaMask belum terpasang di browser Anda.');
  }

  const provider = new ethers.BrowserProvider(window.ethereum);
  const runner = withSigner ? await provider.getSigner() : provider;

  return new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, runner);
}
