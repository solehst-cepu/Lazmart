import React, { useMemo } from 'react';
import { MONTH_FULL, ShuttleReportData } from '../types/shuttle';
import { formatDecimal, formatMonthRangeLabel, formatRupiah } from '../utils/formatters';

interface SubmissionsViewProps {
  data: ShuttleReportData;
  startMonth: number;
  endMonth: number;
}

export const SubmissionsView: React.FC<SubmissionsViewProps> = ({
  data,
  startMonth,
  endMonth,
}) => {
  const monthIndices = useMemo(
    () => Array.from({ length: endMonth - startMonth + 1 }, (_, i) => startMonth + i),
    [startMonth, endMonth]
  );

  const summary = useMemo(() => {
    let internal = 0;
    let external = 0;
    let total = 0;
    let fleetTotal = 0;

    for (const idx of monthIndices) {
      const sub = data.submissions[idx];
      if (sub) {
        internal += sub.internal ?? 0;
        external += sub.external ?? 0;
        total += sub.total ?? 0;
      }
      fleetTotal += data.computedMonthlyPendapatanTotals[idx] ?? 0;
    }

    const internalPct = total > 0 ? (internal / total) * 100 : 0;
    const externalPct = total > 0 ? (external / total) * 100 : 0;
    const diff = total - fleetTotal;

    return {
      internal,
      external,
      total,
      fleetTotal,
      internalPct,
      externalPct,
      diff,
    };
  }, [data, monthIndices]);

  const rangeLabel = formatMonthRangeLabel(startMonth, endMonth);

  return (
    <div className="space-y-6">
      {/* Summary Header Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">
            Pengajuan Internal ({rangeLabel})
          </div>
          <div className="text-2xl font-bold font-mono text-teal-800 tabular-nums mt-2">
            {formatRupiah(summary.internal)}
          </div>
          <div className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
            Porsi {formatDecimal(summary.internalPct, 1)}% dari total pengajuan periode ini
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">
            Pengajuan External ({rangeLabel})
          </div>
          <div className="text-2xl font-bold font-mono text-slate-900 tabular-nums mt-2">
            {formatRupiah(summary.external)}
          </div>
          <div className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
            Porsi {formatDecimal(summary.externalPct, 1)}% dari total pengajuan periode ini
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">
            Total Pengajuan Terbayar ({rangeLabel})
          </div>
          <div className="text-2xl font-bold font-mono text-slate-900 tabular-nums mt-2">
            {formatRupiah(summary.total)}
          </div>
          <div className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
            Realisasi Armada: {formatRupiah(summary.fleetTotal)}
          </div>
        </div>
      </section>

      {/* Proportional Split Bar */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Proporsi Pembayaran Provider (Internal vs External)
          </h2>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            Periode {rangeLabel}
          </span>
        </div>
        <div className="h-4 w-full rounded-md overflow-hidden flex bg-slate-100">
          <div
            className="bg-teal-700 h-full transition-all"
            style={{ width: `${summary.internalPct}%` }}
            title={`Internal: ${formatRupiah(summary.internal)} (${formatDecimal(summary.internalPct, 1)}%)`}
          />
          <div
            className="bg-slate-600 h-full transition-all"
            style={{ width: `${summary.externalPct}%` }}
            title={`External: ${formatRupiah(summary.external)} (${formatDecimal(summary.externalPct, 1)}%)`}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 mt-3 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-xs bg-teal-700 inline-block" />
            <span>
              Internal Lazuardi:{' '}
              <strong className="font-mono text-slate-900">
                {formatDecimal(summary.internalPct, 1)}%
              </strong>{' '}
              ({formatRupiah(summary.internal)})
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-xs bg-slate-600 inline-block" />
            <span>
              External Mitra:{' '}
              <strong className="font-mono text-slate-900">
                {formatDecimal(summary.externalPct, 1)}%
              </strong>{' '}
              ({formatRupiah(summary.external)})
            </span>
          </div>
        </div>
      </section>

      {/* Reconciliation Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">
            Rincian Pengajuan &amp; Rekonsiliasi Tabel Armada ({rangeLabel})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Membandingkan total pengajuan ke provider terhadap penjumlahan pendapatan 10 unit armada per bulan
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="text-left font-medium px-4 py-3">No</th>
                <th className="text-left font-medium px-4 py-3">Bulan</th>
                <th className="text-right font-medium px-4 py-3">Internal (L1–L2)</th>
                <th className="text-right font-medium px-4 py-3">External (Mitra)</th>
                <th className="text-right font-semibold px-4 py-3">Total Pengajuan</th>
                <th className="text-right font-medium px-4 py-3">Realisasi Armada</th>
                <th className="text-right font-medium px-4 py-3">Selisih Audit</th>
                <th className="text-left font-medium px-4 py-3">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {monthIndices.map((idx) => {
                const sub = data.submissions[idx];
                if (!sub) return null;
                const fleetTotal = data.computedMonthlyPendapatanTotals[idx] ?? 0;
                const hasSubmission = sub.total !== null && sub.total > 0;
                const diff = hasSubmission ? (sub.total ?? 0) - fleetTotal : null;

                let statusLabel = 'Kosong';
                let statusColor = 'text-slate-500';
                if (hasSubmission && diff !== null) {
                  if (Math.abs(diff) <= 5) {
                    statusLabel = 'Sesuai';
                    statusColor = 'text-emerald-700 font-medium';
                  } else {
                    statusLabel = 'Perlu Cek';
                    statusColor = 'text-amber-700 font-medium';
                  }
                } else if (fleetTotal > 0) {
                  statusLabel = 'Belum Diajukan';
                  statusColor = 'text-rose-700 font-medium';
                }

                return (
                  <tr key={sub.no} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-slate-500 tabular-nums">{sub.no}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {MONTH_FULL[idx] ?? sub.bulan}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-teal-800">
                      {sub.internal !== null ? formatRupiah(sub.internal) : '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {sub.external !== null ? formatRupiah(sub.external) : '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {hasSubmission ? formatRupiah(sub.total) : '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {fleetTotal > 0 ? formatRupiah(fleetTotal) : '—'}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono tabular-nums ${
                        diff !== null && Math.abs(diff) > 5
                          ? 'text-amber-700 font-semibold'
                          : 'text-slate-500'
                      }`}
                    >
                      {diff !== null ? (Math.abs(diff) <= 5 ? 'Rp 0' : formatRupiah(diff)) : '—'}
                    </td>
                    <td className={`px-4 py-3 whitespace-nowrap ${statusColor}`}>
                      {statusLabel}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="bg-slate-50 border-t border-slate-200 font-semibold text-slate-900">
              <tr>
                <td colSpan={2} className="px-4 py-3">
                  Total Periode ({monthIndices.length} bln)
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums text-teal-800">
                  {formatRupiah(summary.internal)}
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums">
                  {formatRupiah(summary.external)}
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums">
                  {formatRupiah(summary.total)}
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums">
                  {formatRupiah(summary.fleetTotal)}
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                  {formatRupiah(summary.diff)}
                </td>
                <td className="px-4 py-3 text-xs font-normal text-slate-500">
                  {Math.abs(summary.diff) <= 10 ? 'Sesuai' : 'Ada selisih'}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </div>
  );
};
