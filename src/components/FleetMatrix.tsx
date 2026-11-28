import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Search } from 'lucide-react';
import { MONTH_SHORT, OwnershipCategory, ShuttleReportData, VehicleRecord } from '../types/shuttle';
import { formatMonthRangeLabel, formatNumber, formatRupiah } from '../utils/formatters';

interface FleetMatrixProps {
  data: ShuttleReportData;
  startMonth: number;
  endMonth: number;
  onSelectVehicle: (vehicle: VehicleRecord) => void;
}

type SortKey = 'no' | 'kodeMobil' | 'tahunMobil' | 'totalSiswa' | 'totalPendapatan';
type MetricMode = 'pendapatan' | 'siswa';

export const FleetMatrix: React.FC<FleetMatrixProps> = ({
  data,
  startMonth,
  endMonth,
  onSelectVehicle,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'Semua' | OwnershipCategory>('Semua');
  const [metricMode, setMetricMode] = useState<MetricMode>('pendapatan');
  const [sortKey, setSortKey] = useState<SortKey>('no');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const monthIndices = useMemo(
    () => Array.from({ length: endMonth - startMonth + 1 }, (_, i) => startMonth + i),
    [startMonth, endMonth]
  );

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'totalPendapatan' || key === 'totalSiswa' ? 'desc' : 'asc');
    }
  };

  const filteredVehicles = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = data.vehicles
      .filter((v) => {
        if (categoryFilter !== 'Semua' && v.kategori !== categoryFilter) return false;
        if (!q) return true;
        return (
          v.mobil.toLowerCase().includes(q) ||
          v.pemilik.toLowerCase().includes(q) ||
          v.kodeMobil.toLowerCase().includes(q) ||
          v.area.toLowerCase().includes(q)
        );
      })
      .map((v) => {
        const rangeSiswa = monthIndices.reduce(
          (sum, idx) => sum + (v.siswaPerBulan[idx] ?? 0),
          0
        );
        const rangePendapatan = monthIndices.reduce(
          (sum, idx) => sum + (v.pendapatanPerBulan[idx] ?? 0),
          0
        );
        return {
          vehicle: v,
          rangeSiswa,
          rangePendapatan,
        };
      });

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'no') cmp = a.vehicle.no - b.vehicle.no;
      else if (sortKey === 'kodeMobil') cmp = a.vehicle.kodeMobil.localeCompare(b.vehicle.kodeMobil);
      else if (sortKey === 'tahunMobil') cmp = a.vehicle.tahunMobil - b.vehicle.tahunMobil;
      else if (sortKey === 'totalSiswa') cmp = a.rangeSiswa - b.rangeSiswa;
      else if (sortKey === 'totalPendapatan') cmp = a.rangePendapatan - b.rangePendapatan;
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [data.vehicles, search, categoryFilter, sortKey, sortDir, monthIndices]);

  const monthlyTotals = useMemo(() => {
    return monthIndices.map((mIdx) => {
      return filteredVehicles.reduce((sum, { vehicle: v }) => {
        const val =
          metricMode === 'pendapatan' ? v.pendapatanPerBulan[mIdx] : v.siswaPerBulan[mIdx];
        return sum + (val ?? 0);
      }, 0);
    });
  }, [filteredVehicles, metricMode, monthIndices]);

  const grandTotalFiltered = useMemo(() => {
    return filteredVehicles.reduce(
      (sum, item) =>
        sum + (metricMode === 'pendapatan' ? item.rangePendapatan : item.rangeSiswa),
      0
    );
  }, [filteredVehicles, metricMode]);

  const rangeLabel = formatMonthRangeLabel(startMonth, endMonth);

  return (
    <div className="space-y-4">
      {/* Workspace Filter & Control Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari mobil, pemilik, kode, atau area..."
              aria-label="Cari armada"
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700 focus:bg-white transition-colors"
            />
          </div>

          <div
            className="inline-flex items-center p-1 bg-slate-100 rounded-lg"
            role="group"
            aria-label="Filter kepemilikan"
          >
            {(['Semua', 'Internal', 'External'] as const).map((cat) => {
              const count =
                cat === 'Semua'
                  ? data.vehicles.length
                  : data.vehicles.filter((v) => v.kategori === cat).length;
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat} ({count})
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3">
          <span className="text-xs text-slate-500 whitespace-nowrap">Tampilan Matriks:</span>
          <div
            className="inline-flex items-center p-1 bg-slate-100 rounded-lg"
            role="group"
            aria-label="Pilih metrik matriks"
          >
            <button
              type="button"
              onClick={() => setMetricMode('pendapatan')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                metricMode === 'pendapatan'
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Pendapatan (Rp)
            </button>
            <button
              type="button"
              onClick={() => setMetricMode('siswa')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                metricMode === 'siswa'
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Jumlah Siswa
            </button>
          </div>
        </div>
      </div>

      {/* High-Density Data Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Matriks {metricMode === 'pendapatan' ? 'Pendapatan' : 'Jumlah Siswa'} per Armada ({rangeLabel})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Menampilkan {filteredVehicles.length} dari {data.vehicles.length} armada · {monthIndices.length} bulan terpilih · Klik baris untuk rincian unit
            </p>
          </div>
        </div>

        {filteredVehicles.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-900">Tidak ada armada yang cocok</p>
            <p className="text-xs text-slate-500 mt-1">
              Ubah kata kunci pencarian atau pilih filter kepemilikan lainnya.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategoryFilter('Semua');
              }}
              className="mt-4 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors"
            >
              Reset Filter
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="text-left font-medium px-4 py-3 whitespace-nowrap sticky left-0 bg-slate-50 z-10 border-r border-slate-200/70">
                    <button
                      type="button"
                      onClick={() => handleSort('kodeMobil')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Armada &amp; Pemilik
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="text-left font-medium px-3 py-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort('tahunMobil')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Tahun
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="text-left font-medium px-3 py-3 min-w-[180px]">Area Rute</th>
                  {monthIndices.map((mIdx) => (
                    <th key={MONTH_SHORT[mIdx]} className="text-right font-medium px-2.5 py-3 whitespace-nowrap">
                      {MONTH_SHORT[mIdx]}
                    </th>
                  ))}
                  <th className="text-right font-semibold px-4 py-3 whitespace-nowrap bg-slate-100/70 border-l border-slate-200">
                    <button
                      type="button"
                      onClick={() =>
                        handleSort(metricMode === 'pendapatan' ? 'totalPendapatan' : 'totalSiswa')
                      }
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Total Periode
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredVehicles.map(({ vehicle: v, rangePendapatan, rangeSiswa }) => {
                  const rowTotal =
                    metricMode === 'pendapatan' ? rangePendapatan : rangeSiswa;

                  return (
                    <tr
                      key={v.kodeMobil}
                      onClick={() => onSelectVehicle(v)}
                      className="hover:bg-teal-50/40 cursor-pointer transition-colors group"
                    >
                      <td className="px-4 py-2.5 whitespace-nowrap sticky left-0 bg-white group-hover:bg-teal-50/40 z-10 border-r border-slate-100">
                        <div className="flex items-baseline gap-2">
                          <span
                            className={`font-mono font-semibold ${
                              v.kategori === 'Internal' ? 'text-teal-700' : 'text-slate-700'
                            }`}
                          >
                            {v.kodeMobil}
                          </span>
                          <span className="font-medium text-slate-900">{v.mobil}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {v.pemilik} · {v.kategori}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {v.tahunMobil}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600 text-[11px] leading-snug">
                        {v.area}
                      </td>
                      {monthIndices.map((mIdx) => {
                        const val =
                          metricMode === 'pendapatan'
                            ? v.pendapatanPerBulan[mIdx]
                            : v.siswaPerBulan[mIdx];
                        return (
                          <td
                            key={MONTH_SHORT[mIdx]}
                            className="px-2.5 py-2.5 text-right font-mono tabular-nums whitespace-nowrap text-slate-700"
                          >
                            {val !== null
                              ? metricMode === 'pendapatan'
                                ? formatRupiah(val, false).replace('Rp ', '')
                                : formatNumber(val)
                              : '—'}
                          </td>
                        );
                      })}
                      <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums whitespace-nowrap text-slate-900 bg-slate-50/70 border-l border-slate-200">
                        {metricMode === 'pendapatan'
                          ? formatRupiah(rowTotal)
                          : `${formatNumber(rowTotal)}`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="bg-slate-50 border-t border-slate-200 font-semibold text-slate-900">
                <tr>
                  <td
                    colSpan={3}
                    className="px-4 py-3 sticky left-0 bg-slate-50 z-10 border-r border-slate-200/70"
                  >
                    Total ({filteredVehicles.length} unit)
                  </td>
                  {monthlyTotals.map((total, posIdx) => (
                    <td
                      key={MONTH_SHORT[monthIndices[posIdx]]}
                      className="px-2.5 py-3 text-right font-mono tabular-nums whitespace-nowrap"
                    >
                      {total > 0
                        ? metricMode === 'pendapatan'
                          ? formatRupiah(total, false).replace('Rp ', '')
                          : formatNumber(total)
                        : '—'}
                    </td>
                  ))}
                  <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap bg-slate-100 border-l border-slate-200 text-teal-800">
                    {metricMode === 'pendapatan'
                      ? formatRupiah(grandTotalFiltered)
                      : `${formatNumber(grandTotalFiltered)} siswa`}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
