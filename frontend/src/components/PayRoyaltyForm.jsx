import { useState } from 'react';
import { ethers } from 'ethers';
import { getContract } from '../utils/contract.js';

const TOTAL_BPS = 10000;
const EXPLORER_URL = import.meta.env.VITE_EXPLORER_URL || '';

/**
 * Form Pembayaran & Pembagian Royalti Otomatis (Payment Splitter)
 * Branch: feat/smart-contract
 * PIC: Damar Sadewa Putra Purwanta (20230140110)
 *
 * Memanggil fungsi payRoyalty(tokenId) pada MusicRoyalty.sol.
 * Smart contract langsung membagi dana ke setiap kolaborator sesuai shareBps.
 */
export default function PayRoyaltyForm({ tokenId, collaborators = [], onPaymentSuccess }) {
  const [amountEth, setAmountEth] = useState('0.01');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [txHash, setTxHash] = useState('');

  const parsedAmount = (() => {
    try {
      const value = amountEth.trim();
      if (!value || Number(value) <= 0) return null;
      return ethers.parseEther(value);
    } catch {
      return null;
    }
  })();

  const previewAmounts = (() => {
    if (!parsedAmount || collaborators.length === 0) return [];
    let distributed = 0n;
    const amounts = collaborators.map((collab) => {
      const bps = BigInt(collab.shareBps ?? collab.share ?? 0);
      const shareAmount = (parsedAmount * bps) / BigInt(TOTAL_BPS);
      distributed += shareAmount;
      return shareAmount;
    });
    const remainder = parsedAmount - distributed;
    if (remainder > 0n && amounts.length > 0) {
      amounts[0] += remainder;
    }
    return amounts;
  })();

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setTxHash('');

    if (!parsedAmount) {
      setError('Masukkan nominal pembayaran yang valid (lebih dari 0).');
      return;
    }

    try {
      setIsSubmitting(true);
      const contract = await getContract(true);
      const tx = await contract.payRoyalty(tokenId, { value: parsedAmount });
      const receipt = await tx.wait();
      const confirmedHash = receipt?.hash || tx.hash;
      setTxHash(confirmedHash);

      if (typeof onPaymentSuccess === 'function') {
        onPaymentSuccess(confirmedHash);
      }
    } catch (err) {
      setError(err?.reason || err?.shortMessage || err?.message || 'Pembayaran royalti gagal.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="card" style={{ marginTop: 0 }}>
      <h3>Bayar Royalti (Payment Splitter)</h3>
      <p className="muted" style={{ marginTop: '0.25rem' }}>
        Dana yang dikirim akan langsung dibagi otomatis ke dompet seluruh kolaborator.
      </p>

      <form onSubmit={handleSubmit} style={{ marginTop: '1rem' }}>
        <label htmlFor="royalty-amount" className="form-label">
          Nominal Pembayaran (CMU)
        </label>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            id="royalty-amount"
            type="number"
            step="any"
            min="0"
            value={amountEth}
            onChange={(e) => setAmountEth(e.target.value)}
            placeholder="0.01"
            disabled={isSubmitting}
            className="form-control"
            style={{ width: '210px' }}
          />
          <button type="submit" className="btn" disabled={isSubmitting || !parsedAmount}>
            {isSubmitting ? 'Memproses Transaksi...' : 'Bayar Royalti'}
          </button>
        </div>
      </form>

      {previewAmounts.length > 0 && (
        <div style={{ marginTop: '1rem' }}>
          <p className="form-label">Estimasi Pembagian Dana</p>
          <ul className="split-preview-list">
            {collaborators.map((collab, idx) => (
              <li key={`${collab.wallet}-${idx}`} className="split-preview-item">
                <span>
                  {collab.role || 'Kolaborator'} ({Number(collab.shareBps ?? collab.share ?? 0) / 100}%)
                </span>
                <strong className="mono">{ethers.formatEther(previewAmounts[idx])} CMU</strong>
              </li>
            ))}
          </ul>
        </div>
      )}

      {error && (
        <p className="alert alert-error" style={{ marginTop: '0.85rem' }}>
          {error}
        </p>
      )}

      {txHash && (
        <p className="alert alert-success" style={{ marginTop: '0.85rem', wordBreak: 'break-all' }}>
          Pembayaran berhasil! Tx Hash:{' '}
          {EXPLORER_URL ? (
            <a
              href={`${EXPLORER_URL.replace(/\/$/, '')}/tx/${txHash}`}
              target="_blank"
              rel="noreferrer"
              style={{ color: '#15803d', fontWeight: 600 }}
            >
              {txHash}
            </a>
          ) : (
            <strong className="mono">{txHash}</strong>
          )}
        </p>
      )}
    </div>
  );
}
