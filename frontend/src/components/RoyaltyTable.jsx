/**
 * RoyaltyTable
 * Branch: feat/song-detail
 * PIC: Muhammad Islam (20230140220)
 */
import { formatEther } from 'ethers';
import { getExplorerUrl, shortenAddress } from '../utils/contract';

export default function RoyaltyTable({
  collaborators = [],
  previewAmountsWei = [],
  simulationEth = '0.1',
}) {
  const totalBps = collaborators.reduce((acc, item) => acc + Number(item.bps || 0), 0);

  const getEstimatedEth = (item, index) => {
    if (Array.isArray(previewAmountsWei) && previewAmountsWei[index] !== undefined) {
      try {
        return Number(formatEther(previewAmountsWei[index])).toFixed(6);
      } catch {
        return '0.000000';
      }
    }

    const ethNum = Number(simulationEth);
    if (Number.isNaN(ethNum) || ethNum <= 0) return '0.000000';
    return ((ethNum * Number(item.bps || 0)) / 10000).toFixed(6);
  };

  if (!collaborators.length) {
    return (
      <div className="alert">
        Belum ada data kolaborator untuk lagu ini.
      </div>
    );
  }

  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>Kolaborator</th>
            <th>Peran</th>
            <th>Porsi (BPS)</th>
            <th>Persentase</th>
            <th>Estimasi Split ({simulationEth || 0} CMU)</th>
          </tr>
        </thead>
        <tbody>
          {collaborators.map((collab, idx) => {
            const bps = Number(collab.bps || 0);
            const pct = (bps / 100).toFixed(2);
            const url = getExplorerUrl('address', collab.account);

            return (
              <tr key={`${collab.account}-${idx}`}>
                <td className="mono">
                  {url ? (
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      title={collab.account}
                    >
                      {shortenAddress(collab.account)} ↗
                    </a>
                  ) : (
                    <span title={collab.account}>{shortenAddress(collab.account)}</span>
                  )}
                </td>
                <td>{collab.role || 'Kolaborator'}</td>
                <td>{bps}</td>
                <td>{pct}%</td>
                <td className="mono">{getEstimatedEth(collab, idx)} CMU</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={2}>Total</td>
            <td>{totalBps} bps</td>
            <td>{(totalBps / 100).toFixed(2)}%</td>
            <td className="mono">{Number(simulationEth || 0).toFixed(6)} CMU</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
