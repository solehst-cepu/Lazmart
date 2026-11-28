import React, { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { MONTH_SHORT, ShuttleReportData, VehicleRecord } from '../types/shuttle';
import {
  formatDecimal,
  formatMonthRangeLabel,
  formatNumber,
  formatRupiah,
} from '../utils/formatters';
import { MonthlyCharts } from './MonthlyCharts';

interface ExecutiveSummaryProps {
  data: ShuttleReportData;
  startMonth: number;
  endMonth: number;
  onSelectVehicle: (vehicle: VehicleRecord) => void;
  onNavigateTab: (tab: 'fleet' | 'submissions' | 'tariff') => void;
}

export const ExecutiveSummary: React.FC<ExecutiveSummaryProps> = ({
  data,
  startMonth,
  endMonth,
  onSelectVehicle,
  onNavigateTab,
}) => {
  const monthIndices = useMemo(
    () => Array.from({ length: endMonth - startMonth + 1 }, (_, i) => startMonth + i),
    [startMonth, endMonth]
  );

  const analytics = useMemo(() => {
    const internalVehicles = data.vehicles.filter((v) => v.kategori === 'Internal');
    const externalVehicles = data.vehicles.filter((v) => v.kategori === 'External');

    const internalFleetRev = monthIndices.reduce(
      (sum, mIdx) =>
        sum + internalVehicles.reduce((s, v) => s + (v.pendapatanPerBulan[mIdx] ?? 0), 0),
      0
    );
    const externalFleetRev = monthIndices.reduce(
      (sum, mIdx) =>
        sum + externalVehicles.reduce((s, v) => s + (v.pendapatanPerBulan[mIdx] ?? 0), 0),
      0
    );
    const totalFleetRev = internalFleetRev + externalFleetRev;

    const totalSiswaBulan = monthIndices.reduce(
      (sum, mIdx) => sum + (data.computedMonthlySiswaTotals[mIdx] ?? 0),
      0
    );
    const activeMonthsInRange = monthIndices.filter(
      (mIdx) => (data.computedMonthlyPendapatanTotals[mIdx] ?? 0) > 0
    );
    const avgSiswaPerMonth =
      activeMonthsInRange.length > 0 ? totalSiswaBulan / activeMonthsInRange.length : 0;
    const latestActiveMonthIdx = activeMonthsInRange[activeMonthsInRange.length - 1];
    const latestMonthSiswa =
      latestActiveMonthIdx !== undefined
        ? data.computedMonthlySiswaTotals[latestActiveMonthIdx] ?? 0
        : 0;

    // Submissions within range
    const rangeSubmissionTotal = monthIndices.reduce(
      (sum, mIdx) => sum + (data.submissions[mIdx]?.total ?? 0),
      0
    );
    const submittedMonthsCount = monthIndices.filter(
      (mIdx) => (data.submissions[mIdx]?.total ?? 0) > 0
    ).length;
    const pendingMonthsCount = monthIndices.length - submittedMonthsCount;

    // Tariffs within range
    const rangeTariffs = monthIndices.map((mIdx) => data.tariffs[mIdx]?.prosentase2627 ?? 100);
    const avgTariff2627 =
      rangeTariffs.length > 0
        ? rangeTariffs.reduce((s, p) => s + p, 0) / rangeTariffs.length
        : 0;
    const fullTariffCount = rangeTariffs.filter((p) => p === 100).length;
    const partialTariffCount = rangeTariffs.filter((p) => p < 100).length;

    // Audit checks relevant to range
    const febInRange = startMonth <= 1 && endMonth >= 1;
    const febFleet = data.computedMonthlyPendapatanTotals[1] ?? 0;
    const febSub = data.submissions[1]?.total ?? 0;
    const febDiff = febSub - febFleet;

    const novInRange = startMonth <= 10 && endMonth >= 10;
    const novFleet = data.computedMonthlyPendapatanTotals[10] ?? 0;
    const novSubmitted = (data.submissions[10]?.total ?? 0) > 0;

    const isFullYearOrJanNov = startMonth === 0 && endMonth >= 10;
    const sheetTotalDiff = data.computedGrandTotalPendapatan - data.sheetGrandTotalPendapatan;
    const rangeAuditDiff = rangeSubmissionTotal - totalFleetRev;

    // Area coverage frequency
    const areaMap = new Map<string, { area: string; count: number; codes: string[] }>();
    for (const v of data.vehicles) {
      for (const rawArea of v.areas) {
        const key = rawArea.toLowerCase();
        const existing = areaMap.get(key);
        if (existing) {
          existing.count += 1;
          existing.codes.push(v.kodeMobil);
        } else {
          areaMap.set(key, { area: rawArea, count: 1, codes: [v.kodeMobil] });
        }
      }
    }
    const topAreas = Array.from(areaMap.values()).sort((a, b) => b.count - a.count);

    return {
      internalCount: internalVehicles.length,
      externalCount: externalVehicles.length,
      internalFleetRev,
      externalFleetRev,
      totalFleetRev,
      totalSiswaBulan,
      avgSiswaPerMonth,
      latestActiveMonthIdx,
      latestMonthSiswa,
      rangeSubmissionTotal,
      submittedMonthsCount,
      pendingMonthsCount,
      avgTariff2627,
      fullTariffCount,
      partialTariffCount,
      febInRange,
      febFleet,
      febSub,
      febDiff,
      novInRange,
      novFleet,
      novSubmitted,
      isFullYearOrJanNov,
      sheetTotalDiff,
      rangeAuditDiff,
      topAreas,
    };
  }, [data, monthIndices, startMonth, endMonth]);

  const rangeLabel = formatMonthRangeLabel(startMonth, endMonth);

  return (
    <div className="space-y-6">
      {/* 4-Column KPI Strip */}
      <section aria-label="Ringkasan metrik utama" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">
            Total Pendapatan Armada ({rangeLabel})
          </div>
          <div className="text-2xl font-bold font-mono text-slate-900 tabular-nums mt-2">
            {formatRupiah(analytics.totalFleetRev)}
          </div>
          <div className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
            Internal {formatRupiah(analytics.internalFleetRev, true)} · External{' '}
            {formatRupiah(analytics.externalFleetRev, true)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">
            Akumulasi Siswa Terangkut ({rangeLabel})
          </div>
          <div className="text-2xl font-bold font-mono text-slate-900 tabular-nums mt-2">
            {formatNumber(analytics.totalSiswaBulan)}{' '}
            <span className="text-sm font-normal text-slate-500">siswa-bulan</span>
          </div>
          <div className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
            Rata-rata {formatDecimal(analytics.avgSiswaPerMonth, 1)}/bln
            {analytics.latestActiveMonthIdx !== undefined
              ? ` · ${MONTH_SHORT[analytics.latestActiveMonthIdx]} ${formatNumber(analytics.latestMonthSiswa)} siswa`
              : ''}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">
            Total Pengajuan Provider ({rangeLabel})
          </div>
          <div className="text-2xl font-bold font-mono text-slate-900 tabular-nums mt-2">
            {formatRupiah(analytics.rangeSubmissionTotal)}
          </div>
          <div className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
            {analytics.submittedMonthsCount} bln terbayar
            {analytics.pendingMonthsCount > 0
              ? ` · ${analytics.pendingMonthsCount} bln belum diajukan`
              : ' · Lengkap'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">
            Rata-rata Tarif Efektif ({rangeLabel})
          </div>
          <div className="text-2xl font-bold font-mono text-slate-900 tabular-nums mt-2">
            {formatDecimal(analytics.avgTariff2627, 1)}%
          </div>
          <div className="text-xs text-slate-500 mt-2">
            {analytics.fullTariffCount} bln penuh (100%)
            {analytics.partialTariffCount > 0
              ? ` · ${analytics.partialTariffCount} bln tarif parsial`
              : ''}
          </div>
        </div>
      </section>

      {/* Main Interactive Charts */}
      <MonthlyCharts
        data={data}
        startMonth={startMonth}
        endMonth={endMonth}
        onSelectVehicle={onSelectVehicle}
      />

      {/* Bottom 2-Column Insights: Audit Reconciliation & Coverage */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Audit & Reconciliation Panel */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Temuan Audit &amp; Rekonsiliasi ({rangeLabel})
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Perbandingan kalkulasi aktual armada terhadap tabel pengajuan dan lembar kerja asli
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('submissions')}
              className="text-xs font-medium text-teal-700 hover:text-teal-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              Lihat Tabel Pengajuan <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 mt-2">
            <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="text-sm font-medium text-slate-900">
                  Rekonsiliasi Pengajuan vs Realisasi Periode Terpilih
                </div>
                <p className="text-xs text-slate-600 mt-0.5">
                  Total pengajuan pada rentang {rangeLabel} sebesar{' '}
                  <span className="font-mono font-medium text-slate-900">
                    {formatRupiah(analytics.rangeSubmissionTotal)}
                  </span>{' '}
                  dibanding realisasi 10 armada sebesar{' '}
                  <span className="font-mono font-medium text-slate-900">
                    {formatRupiah(analytics.totalFleetRev)}
                  </span>
                  .
                </p>
              </div>
              <div
                className={`font-mono text-xs font-semibold tabular-nums shrink-0 sm:text-right ${
                  Math.abs(analytics.rangeAuditDiff) <= 10 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {Math.abs(analytics.rangeAuditDiff) <= 10
                  ? 'Sesuai (Rp 0)'
                  : `Selisih ${formatRupiah(analytics.rangeAuditDiff)}`}
              </div>
            </div>

            {analytics.isFullYearOrJanNov && (
              <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-medium text-slate-900">
                    Selisih Grand Total Lembar Kerja Armada
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Penjumlahan aktual 10 armada (Jan–Nov) sebesar{' '}
                    <span className="font-mono font-medium text-slate-900">
                      {formatRupiah(data.computedGrandTotalPendapatan)}
                    </span>
                    , sedangkan sel total pada file sumber tertulis{' '}
                    <span className="font-mono font-medium text-slate-900">
                      {formatRupiah(data.sheetGrandTotalPendapatan)}
                    </span>
                    .
                  </p>
                </div>
                <div className="font-mono text-xs font-semibold text-amber-700 tabular-nums shrink-0 sm:text-right">
                  Selisih +{formatRupiah(analytics.sheetTotalDiff)}
                </div>
              </div>
            )}

            {analytics.febInRange && (
              <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-medium text-slate-900">
                    Perbedaan Angka Februari (Armada vs Pengajuan)
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Catatan unit armada Februari sebesar{' '}
                    <span className="font-mono font-medium text-slate-900">
                      {formatRupiah(analytics.febFleet)}
                    </span>
                    , sedangkan tabel pengajuan provider mencatat{' '}
                    <span className="font-mono font-medium text-slate-900">
                      {formatRupiah(analytics.febSub)}
                    </span>{' '}
                    (selisih pada pos External).
                  </p>
                </div>
                <div className="font-mono text-xs font-semibold text-amber-700 tabular-nums shrink-0 sm:text-right">
                  Selisih +{formatRupiah(analytics.febDiff)}
                </div>
              </div>
            )}

            {analytics.novInRange && !analytics.novSubmitted && (
              <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-medium text-slate-900">
                    Pengajuan Bulan November Belum Tercatat
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Pendapatan operasional 10 mobil untuk November sudah terisi penuh (141 siswa),
                    namun baris pengajuan Internal/External November masih kosong.
                  </p>
                </div>
                <div className="font-mono text-xs font-semibold text-teal-700 tabular-nums shrink-0 sm:text-right">
                  Potensi {formatRupiah(analytics.novFleet)}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Fleet & Route Coverage Summary */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Sebaran Wilayah &amp; Komposisi Armada
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  {analytics.internalCount} unit Internal Lazuardi · {analytics.externalCount} unit Mitra External
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('fleet')}
                className="text-xs font-medium text-teal-700 hover:text-teal-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                Kelola Armada <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="mt-4">
              <div className="text-xs font-medium text-slate-500 mb-2.5">
                Wilayah dengan Cakupan Unit Terbanyak
              </div>
              <div className="divide-y divide-slate-100">
                {analytics.topAreas.slice(0, 6).map((item) => (
                  <div key={item.area} className="py-2 flex items-center justify-between gap-3 text-xs">
                    <span className="font-medium text-slate-800">{item.area}</span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      {item.count} unit · {item.codes.join(', ')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Rentang Tahun Kendaraan</span>
            <span className="font-mono text-slate-700 tabular-nums">
              {data.vehicles.length > 0
                ? `${Math.min(...data.vehicles.map((v) => v.tahunMobil))} – ${Math.max(
                    ...data.vehicles.map((v) => v.tahunMobil)
                  )}`
                : '—'}
            </span>
          </div>
        </section>
      </div>
    </div>
  );
};
