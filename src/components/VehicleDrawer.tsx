import React, { useEffect, useMemo } from 'react';
import { X } from 'lucide-react';
import { MONTH_FULL, MONTH_SHORT, VehicleRecord } from '../types/shuttle';
import {
  formatDecimal,
  formatMonthRangeLabel,
  formatNumber,
  formatRupiah,
} from '../utils/formatters';

interface VehicleDrawerProps {
  vehicle: VehicleRecord | null;
  startMonth: number;
  endMonth: number;
  rangeTotalPendapatan: number;
  onClose: () => void;
}

export const VehicleDrawer: React.FC<VehicleDrawerProps> = ({
  vehicle,
  startMonth,
  endMonth,
  rangeTotalPendapatan,
  onClose,
}) => {
  useEffect(() => {
    if (!vehicle) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [vehicle, onClose]);

  const monthIndices = useMemo(
    () => Array.from({ length: endMonth - startMonth + 1 }, (_, i) => startMonth + i),
    [startMonth, endMonth]
  );

  if (!vehicle) return null;

  const rangeLabel = formatMonthRangeLabel(startMonth, endMonth);
  const totalPendapatanRange = monthIndices.reduce(
    (s, idx) => s + (vehicle.pendapatanPerBulan[idx] ?? 0),
    0
  );
  const totalSiswaRange = monthIndices.reduce(
    (s, idx) => s + (vehicle.siswaPerBulan[idx] ?? 0),
    0
  );
  const activeMonths = monthIndices.filter(
    (idx) => vehicle.pendapatanPerBulan[idx] !== null && (vehicle.pendapatanPerBulan[idx] ?? 0) > 0
  ).length;
  const avgMonthlyRev = activeMonths > 0 ? totalPendapatanRange / activeMonths : 0;
  const avgRevPerStudent = totalSiswaRange > 0 ? totalPendapatanRange / totalSiswaRange : 0;
  const sharePct =
    rangeTotalPendapatan > 0 ? (totalPendapatanRange / rangeTotalPendapatan) * 100 : 0;
  const maxMonthRev = Math.max(
    ...monthIndices.map((idx) => vehicle.pendapatanPerBulan[idx] ?? 0),
    1
  );

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px] no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-vehicle-title"
    >
      <div
        className="w-full max-w-xl bg-white h-full border-l border-slate-200 overflow-y-auto flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-200 flex items-start justify-between gap-4 sticky top-0 bg-white z-10">
          <div>
            <div className="text-xs text-slate-500 flex items-center gap-2">
              <span className="font-mono font-semibold text-slate-700">{vehicle.kodeMobil}</span>
              <span aria-hidden="true">·</span>
              <span>{vehicle.kategori === 'Internal' ? 'Armada Internal Lazuardi' : 'Mitra External'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">Tahun {vehicle.tahunMobil}</span>
            </div>
            <h2 id="drawer-vehicle-title" className="text-xl font-bold text-slate-900 mt-1">
              {vehicle.mobil} — {vehicle.pemilik}
            </h2>
            <p className="text-xs text-slate-600 mt-1">Area Rute: {vehicle.area}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-teal-700"
            aria-label="Tutup detail armada"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Summary Grid */}
          <div className="grid grid-cols-2 gap-4 pb-6 border-b border-slate-100">
            <div>
              <div className="text-xs text-slate-500">Total Pendapatan ({rangeLabel})</div>
              <div className="text-lg font-bold font-mono text-slate-900 tabular-nums mt-0.5">
                {formatRupiah(totalPendapatanRange)}
              </div>
              <div className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                Kontribusi {formatDecimal(sharePct, 1)}% dari total armada
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Akumulasi Siswa-Bulan</div>
              <div className="text-lg font-bold font-mono text-slate-900 tabular-nums mt-0.5">
                {formatNumber(totalSiswaRange)} siswa
              </div>
              <div className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                Rata-rata {formatDecimal(totalSiswaRange / Math.max(activeMonths, 1), 1)} siswa/bulan
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Rata-rata Pendapatan / Bulan</div>
              <div className="text-base font-semibold font-mono text-slate-900 tabular-nums mt-0.5">
                {formatRupiah(avgMonthlyRev)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Rata-rata Tarif / Siswa</div>
              <div className="text-base font-semibold font-mono text-slate-900 tabular-nums mt-0.5">
                {formatRupiah(avgRevPerStudent)}
              </div>
            </div>
          </div>

          {/* Mini Monthly Bar Sparkline */}
          <div>
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Profil Pendapatan ({rangeLabel})
            </h3>
            <div
              className="grid gap-1.5 items-end h-28 pt-4 pb-1 border-b border-slate-200"
              style={{ gridTemplateColumns: `repeat(${monthIndices.length}, minmax(0, 1fr))` }}
            >
              {monthIndices.map((idx) => {
                const rev = vehicle.pendapatanPerBulan[idx] ?? 0;
                const hPct = rev > 0 ? Math.max(8, (rev / maxMonthRev) * 100) : 0;
                return (
                  <div key={MONTH_SHORT[idx]} className="flex flex-col items-center justify-end h-full gap-1">
                    <div className="w-full flex-1 flex items-end justify-center">
                      {rev > 0 ? (
                        <div
                          className={`w-full max-w-[24px] rounded-t-xs ${
                            vehicle.kategori === 'Internal' ? 'bg-teal-700' : 'bg-slate-700'
                          }`}
                          style={{ height: `${hPct}%` }}
                          title={`${MONTH_FULL[idx]}: ${formatRupiah(rev)}`}
                        />
                      ) : (
                        <div className="w-full max-w-[24px] h-1 bg-slate-200 rounded-xs" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <div
              className="grid gap-1.5 mt-1.5 text-center"
              style={{ gridTemplateColumns: `repeat(${monthIndices.length}, minmax(0, 1fr))` }}
            >
              {monthIndices.map((idx) => (
                <span key={MONTH_SHORT[idx]} className="text-[10px] font-mono text-slate-500">
                  {MONTH_SHORT[idx]}
                </span>
              ))}
            </div>
          </div>

          {/* Detailed Monthly Breakdown Table */}
          <div>
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Rincian Per Bulan ({rangeLabel})
            </h3>
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="text-left font-medium px-3 py-2.5">Bulan</th>
                    <th className="text-right font-medium px-3 py-2.5">Siswa</th>
                    <th className="text-right font-medium px-3 py-2.5">Pendapatan</th>
                    <th className="text-right font-medium px-3 py-2.5">Rata-rata / Siswa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {monthIndices.map((idx) => {
                    const label = MONTH_FULL[idx];
                    const siswa = vehicle.siswaPerBulan[idx];
                    const rev = vehicle.pendapatanPerBulan[idx];
                    const perStudent = siswa && rev ? rev / siswa : null;
                    return (
                      <tr key={label} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2 text-slate-800 font-medium">{label}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700">
                          {siswa !== null ? formatNumber(siswa) : '—'}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-900 font-medium">
                          {rev !== null ? formatRupiah(rev) : '—'}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-500">
                          {perStudent !== null ? formatRupiah(perStudent) : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="bg-slate-50 border-t border-slate-200 font-semibold text-slate-900">
                  <tr>
                    <td className="px-3 py-2.5">Total Periode</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      {formatNumber(totalSiswaRange)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      {formatRupiah(totalPendapatanRange)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      {totalSiswaRange > 0 ? formatRupiah(avgRevPerStudent) : '—'}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
