import React, { useMemo } from 'react';
import { MONTH_FULL, ShuttleReportData } from '../types/shuttle';
import {
  formatDecimal,
  formatMonthRangeLabel,
  formatNumber,
  formatPercent,
  formatRupiah,
} from '../utils/formatters';

interface TariffViewProps {
  data: ShuttleReportData;
  startMonth: number;
  endMonth: number;
}

export const TariffView: React.FC<TariffViewProps> = ({ data, startMonth, endMonth }) => {
  const monthIndices = useMemo(
    () => Array.from({ length: endMonth - startMonth + 1 }, (_, i) => startMonth + i),
    [startMonth, endMonth]
  );

  const summary = useMemo(() => {
    const filteredTariffs = monthIndices
      .map((idx) => ({ idx, tariff: data.tariffs[idx] }))
      .filter((item) => item.tariff !== undefined);

    const avg2526 =
      filteredTariffs.reduce((s, item) => s + item.tariff.prosentase2526, 0) /
      Math.max(filteredTariffs.length, 1);
    const avg2627 =
      filteredTariffs.reduce((s, item) => s + item.tariff.prosentase2627, 0) /
      Math.max(filteredTariffs.length, 1);
    const changedMonths = filteredTariffs.filter(
      (item) => item.tariff.prosentase2526 !== item.tariff.prosentase2627
    );
    const partialMonths2627 = filteredTariffs.filter((item) => item.tariff.prosentase2627 < 100);
    return {
      filteredTariffs,
      avg2526,
      avg2627,
      changedMonths,
      partialMonths2627,
    };
  }, [data.tariffs, monthIndices]);

  const rangeLabel = formatMonthRangeLabel(startMonth, endMonth);

  return (
    <div className="space-y-6">
      {/* Top Metric Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">
            Rata-rata Tarif TA 2025/2026 ({rangeLabel})
          </div>
          <div className="text-2xl font-bold font-mono text-slate-900 tabular-nums mt-2">
            {formatDecimal(summary.avg2526, 1)}%
          </div>
          <div className="text-xs text-slate-500 mt-2">
            Rata-rata tarif berlaku pada {summary.filteredTariffs.length} bulan terpilih
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">
            Rata-rata Tarif TA 2026/2027 ({rangeLabel})
          </div>
          <div className="text-2xl font-bold font-mono text-teal-800 tabular-nums mt-2">
            {formatDecimal(summary.avg2627, 1)}%
          </div>
          <div className="text-xs text-slate-500 mt-2">
            {summary.avg2627 - summary.avg2526 >= 0 ? 'Naik +' : 'Turun '}
            {formatDecimal(summary.avg2627 - summary.avg2526, 1)} poin persentase vs tahun lalu
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">
            Bulan Penyesuaian Jadwal Tarif
          </div>
          <div className="text-2xl font-bold font-mono text-slate-900 tabular-nums mt-2">
            {summary.changedMonths.length} bulan
          </div>
          <div className="text-xs text-slate-500 mt-2">
            {summary.partialMonths2627.length} bulan tarif parsial (&lt; 100%) pada periode ini
          </div>
        </div>
      </section>

      {/* Visual Comparison Table + Bar Timeline */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">
            Realisasi Tarif yang Berlaku ({rangeLabel})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Korelasi persentase tarif terhadap jumlah siswa aktif dan pendapatan armada bulanan
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="text-left font-medium px-4 py-3">No</th>
                <th className="text-left font-medium px-4 py-3">Bulan</th>
                <th className="text-right font-medium px-4 py-3">Prosentase 25/26</th>
                <th className="text-right font-medium px-4 py-3">Tarif 26/27</th>
                <th className="text-left font-medium px-4 py-3 min-w-[180px]">Visualisasi Tarif 26/27</th>
                <th className="text-left font-medium px-4 py-3">Perubahan</th>
                <th className="text-right font-medium px-4 py-3">Siswa 2026</th>
                <th className="text-right font-medium px-4 py-3">Pendapatan Armada 2026</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {summary.filteredTariffs.map(({ idx, tariff: t }) => {
                const delta = t.prosentase2627 - t.prosentase2526;
                const students = data.computedMonthlySiswaTotals[idx] ?? 0;
                const rev = data.computedMonthlyPendapatanTotals[idx] ?? 0;

                let deltaText = 'Tetap';
                let deltaClass = 'text-slate-500';
                if (delta > 0) {
                  deltaText = `Naik +${delta}%`;
                  deltaClass = 'text-emerald-700 font-medium';
                } else if (delta < 0) {
                  deltaText = `Turun ${delta}%`;
                  deltaClass = 'text-amber-700 font-medium';
                }

                const barColor =
                  t.prosentase2627 === 100
                    ? 'bg-teal-700'
                    : t.prosentase2627 >= 75
                    ? 'bg-slate-600'
                    : 'bg-amber-600';

                return (
                  <tr key={t.no} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-slate-500 tabular-nums">{t.no}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {MONTH_FULL[idx] ?? t.bulan}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600">
                      {formatPercent(t.prosentase2526)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {formatPercent(t.prosentase2627)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="w-full h-2.5 bg-slate-100 rounded-xs overflow-hidden">
                        <div
                          className={`h-full rounded-xs ${barColor}`}
                          style={{ width: `${t.prosentase2627}%` }}
                        />
                      </div>
                    </td>
                    <td className={`px-4 py-3 whitespace-nowrap ${deltaClass}`}>{deltaText}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {students > 0 ? formatNumber(students) : '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-slate-900">
                      {rev > 0 ? formatRupiah(rev) : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
