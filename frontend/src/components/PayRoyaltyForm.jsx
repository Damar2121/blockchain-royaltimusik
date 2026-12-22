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
    <div className="card">
      <h3>Bayar Royalti (Payment Splitter)</h3>
      <p className="muted" style={{ marginTop: '0.25rem' }}>
        Dana yang dikirim akan langsung dibagi otomatis ke dompet seluruh kolaborator.
      </p>

      <form onSubmit={handleSubmit} style={{ marginTop: '1rem' }}>
        <label htmlFor="royalty-amount" style={{ display: 'block', fontWeight: 600, fontSize: '0.9rem' }}>
          Nominal Pembayaran (ETH)
        </label>
        <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.4rem', flexWrap: 'wrap' }}>
          <input
            id="royalty-amount"
            type="number"
            step="any"
            min="0"
            value={amountEth}
            onChange={(e) => setAmountEth(e.target.value)}
            placeholder="0.01"
            disabled={isSubmitting}
            style={{
              padding: '0.5rem 0.75rem',
              borderRadius: '6px',
              border: '1px solid #d1d5db',
              fontSize: '0.95rem',
              width: '200px',
            }}
          />
          <button type="submit" className="btn" disabled={isSubmitting || !parsedAmount}>
            {isSubmitting ? 'Memproses Transaksi...' : 'Bayar Royalti'}
          </button>
        </div>
      </form>

      {previewAmounts.length > 0 && (
        <div style={{ marginTop: '1rem' }}>
          <p style={{ fontWeight: 600, fontSize: '0.9rem', marginBottom: '0.4rem' }}>
            Estimasi Pembagian Dana:
          </p>
          <ul style={{ listStyle: 'none', display: 'grid', gap: '0.35rem', fontSize: '0.9rem' }}>
            {collaborators.map((collab, idx) => (
              <li
                key={`${collab.wallet}-${idx}`}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '0.4rem 0.6rem',
                  backgroundColor: '#f3f4f6',
                  borderRadius: '6px',
                }}
              >
                <span>
                  {collab.role || 'Kolaborator'} ({Number(collab.shareBps ?? collab.share ?? 0) / 100}%)
                </span>
                <strong>{ethers.formatEther(previewAmounts[idx])} ETH</strong>
              </li>
            ))}
          </ul>
        </div>
      )}

      {error && (
        <p style={{ color: '#dc2626', marginTop: '0.75rem', fontSize: '0.9rem' }}>
          {error}
        </p>
      )}

      {txHash && (
        <p style={{ color: '#16a34a', marginTop: '0.75rem', fontSize: '0.9rem', wordBreak: 'break-all' }}>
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
            <strong>{txHash}</strong>
          )}
        </p>
      )}
    </div>
  );
}
