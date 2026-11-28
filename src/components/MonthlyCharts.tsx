import React, { useEffect, useMemo, useState } from 'react';
import { MONTH_FULL, MONTH_SHORT, ShuttleReportData, VehicleRecord } from '../types/shuttle';
import { formatMonthRangeLabel, formatNumber, formatRupiah } from '../utils/formatters';

interface MonthlyChartsProps {
  data: ShuttleReportData;
  startMonth: number;
  endMonth: number;
  onSelectVehicle: (vehicle: VehicleRecord) => void;
}

export const MonthlyCharts: React.FC<MonthlyChartsProps> = ({
  data,
  startMonth,
  endMonth,
  onSelectVehicle,
}) => {
  const monthIndices = useMemo(
    () => Array.from({ length: endMonth - startMonth + 1 }, (_, i) => startMonth + i),
    [startMonth, endMonth]
  );

  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number>(endMonth);

  useEffect(() => {
    setHoveredMonthIdx((prev) => {
      if (prev >= startMonth && prev <= endMonth) return prev;
      // Pick latest month in range that has data, or endMonth
      for (let i = endMonth; i >= startMonth; i--) {
        if ((data.computedMonthlyPendapatanTotals[i] ?? 0) > 0) return i;
      }
      return endMonth;
    });
  }, [startMonth, endMonth, data.computedMonthlyPendapatanTotals]);

  const monthlyStats = useMemo(() => {
    return monthIndices.map((idx) => {
      const internalRev = data.vehicles
        .filter((v) => v.kategori === 'Internal')
        .reduce((sum, v) => sum + (v.pendapatanPerBulan[idx] ?? 0), 0);
      const externalRev = data.vehicles
        .filter((v) => v.kategori === 'External')
        .reduce((sum, v) => sum + (v.pendapatanPerBulan[idx] ?? 0), 0);
      const totalRev = internalRev + externalRev;
      const students = data.computedMonthlySiswaTotals[idx] ?? 0;
      const tariff = data.tariffs[idx]?.prosentase2627 ?? 100;
      return {
        idx,
        label: MONTH_SHORT[idx],
        fullLabel: MONTH_FULL[idx],
        internalRev,
        externalRev,
        totalRev,
        students,
        tariff,
        avgPerStudent: students > 0 ? totalRev / students : 0,
      };
    });
  }, [data, monthIndices]);

  const rangeTotalPendapatan = useMemo(
    () => monthlyStats.reduce((sum, m) => sum + m.totalRev, 0),
    [monthlyStats]
  );

  const maxRev = useMemo(() => {
    const peak = Math.max(...monthlyStats.map((m) => m.totalRev), 1);
    return Math.ceil(peak / 20_000_000) * 20_000_000;
  }, [monthlyStats]);

  const maxStudents = useMemo(() => {
    const peak = Math.max(...monthlyStats.map((m) => m.students), 160);
    return Math.ceil(peak / 20) * 20;
  }, [monthlyStats]);

  const rankedVehicles = useMemo(() => {
    return data.vehicles
      .map((v) => {
        const rangePendapatan = monthIndices.reduce(
          (sum, idx) => sum + (v.pendapatanPerBulan[idx] ?? 0),
          0
        );
        const rangeSiswa = monthIndices.reduce(
          (sum, idx) => sum + (v.siswaPerBulan[idx] ?? 0),
          0
        );
        return {
          vehicle: v,
          rangePendapatan,
          rangeSiswa,
        };
      })
      .sort((a, b) => b.rangePendapatan - a.rangePendapatan);
  }, [data.vehicles, monthIndices]);

  const maxVehicleRev = rankedVehicles[0]?.rangePendapatan || 1;

  // SVG dimensions for Monthly Combo Chart
  const svgW = 680;
  const svgH = 290;
  const padL = 56;
  const padR = 44;
  const padT = 20;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const count = Math.max(monthlyStats.length, 1);
  const slotW = plotW / count;
  const barW = Math.min(44, Math.max(18, slotW * 0.52));

  const activeStat =
    monthlyStats.find((m) => m.idx === hoveredMonthIdx) ?? monthlyStats[monthlyStats.length - 1];

  const studentLinePoints = monthlyStats
    .map((m, posIdx) => ({ ...m, posIdx }))
    .filter((m) => m.students > 0)
    .map((m) => {
      const x = padL + m.posIdx * slotW + slotW / 2;
      const y = padT + plotH - (m.students / maxStudents) * plotH;
      return { x, y, ...m };
    });

  const studentPath = studentLinePoints
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  const rangeLabel = formatMonthRangeLabel(startMonth, endMonth);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Left: Monthly Revenue & Students Combo Chart */}
      <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
        <div>
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Tren Pendapatan &amp; Jumlah Siswa Bulanan
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Periode {rangeLabel} · Realisasi armada Internal vs External
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 shrink-0">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="w-2.5 h-2.5 rounded-xs bg-teal-700 inline-block" />
                Internal
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-600 inline-block" />
                External
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="w-3 h-0.5 bg-amber-600 inline-block" />
                Siswa
              </span>
            </div>
          </div>

          {/* Interactive Readout Bar */}
          {activeStat && (
            <div className="mt-4 mb-2 px-3.5 py-2.5 bg-slate-50 border border-slate-200/80 rounded-lg grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <div className="text-slate-500">Bulan Terpilih</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {activeStat.fullLabel} · Tarif {activeStat.tariff}%
                </div>
              </div>
              <div>
                <div className="text-slate-500">Total Armada</div>
                <div className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                  {activeStat.totalRev > 0 ? formatRupiah(activeStat.totalRev) : 'Belum ada data'}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Internal / External</div>
                <div className="font-mono text-slate-700 tabular-nums mt-0.5">
                  {activeStat.totalRev > 0
                    ? `${formatRupiah(activeStat.internalRev, true)} / ${formatRupiah(activeStat.externalRev, true)}`
                    : '—'}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Siswa &amp; Rata-rata</div>
                <div className="font-mono text-slate-900 tabular-nums mt-0.5">
                  {activeStat.students > 0
                    ? `${formatNumber(activeStat.students)} siswa · ${formatRupiah(activeStat.avgPerStudent, true)}`
                    : '—'}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* SVG Chart */}
        <div className="w-full overflow-x-auto pt-2">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-auto min-w-[480px] select-none"
            role="img"
            aria-label={`Grafik tren pendapatan dan jumlah siswa periode ${rangeLabel}`}
          >
            {/* Horizontal grid lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
              const y = padT + plotH - ratio * plotH;
              const val = maxRev * ratio;
              const studentVal = Math.round(maxStudents * ratio);
              return (
                <g key={ratio}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={svgW - padR}
                    y2={y}
                    stroke="#e2e8f0"
                    strokeDasharray={ratio === 0 ? undefined : '3 3'}
                    strokeWidth="1"
                  />
                  <text
                    x={padL - 8}
                    y={y + 3}
                    textAnchor="end"
                    className="fill-slate-400 text-[10px] font-mono"
                  >
                    {val === 0 ? '0' : `${Math.round(val / 1_000_000)}Jt`}
                  </text>
                  <text
                    x={svgW - padR + 8}
                    y={y + 3}
                    textAnchor="start"
                    className="fill-amber-700 text-[10px] font-mono"
                  >
                    {studentVal}
                  </text>
                </g>
              );
            })}

            {/* Bars */}
            {monthlyStats.map((m, posIdx) => {
              const xCenter = padL + posIdx * slotW + slotW / 2;
              const xBar = xCenter - barW / 2;
              const totalH = (m.totalRev / maxRev) * plotH;
              const internalH = (m.internalRev / maxRev) * plotH;
              const externalH = Math.max(0, totalH - internalH);

              const yExternal = padT + plotH - totalH;
              const yInternal = padT + plotH - internalH;
              const isSelected = activeStat?.idx === m.idx;

              return (
                <g
                  key={m.label}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredMonthIdx(m.idx)}
                  onFocus={() => setHoveredMonthIdx(m.idx)}
                  onClick={() => setHoveredMonthIdx(m.idx)}
                  tabIndex={0}
                  role="button"
                  aria-label={`${m.fullLabel}: ${formatRupiah(m.totalRev)}, ${m.students} siswa`}
                >
                  <rect
                    x={padL + posIdx * slotW + 2}
                    y={padT}
                    width={Math.max(slotW - 4, 8)}
                    height={plotH}
                    rx="4"
                    fill={isSelected ? '#f1f5f9' : 'transparent'}
                  />

                  {m.totalRev > 0 ? (
                    <>
                      <rect
                        x={xBar}
                        y={yExternal}
                        width={barW}
                        height={externalH}
                        rx="2"
                        fill={isSelected ? '#334155' : '#475569'}
                      />
                      <rect
                        x={xBar}
                        y={yInternal}
                        width={barW}
                        height={internalH}
                        fill={isSelected ? '#0f766e' : '#0d9488'}
                      />
                    </>
                  ) : (
                    <rect
                      x={xBar}
                      y={padT + plotH - 18}
                      width={barW}
                      height={18}
                      rx="2"
                      fill="#f8fafc"
                      stroke="#cbd5e1"
                      strokeDasharray="2 2"
                    />
                  )}

                  <text
                    x={xCenter}
                    y={svgH - 12}
                    textAnchor="middle"
                    className={`text-[11px] ${
                      isSelected ? 'fill-slate-900 font-semibold' : 'fill-slate-500'
                    }`}
                  >
                    {m.label}
                  </text>
                </g>
              );
            })}

            {/* Student Line Overlay */}
            {studentLinePoints.length > 1 && (
              <path
                d={studentPath}
                fill="none"
                stroke="#d97706"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                pointerEvents="none"
              />
            )}
            {studentLinePoints.map((pt) => {
              const isSelected = activeStat?.idx === pt.idx;
              return (
                <circle
                  key={pt.label}
                  cx={pt.x}
                  cy={pt.y}
                  r={isSelected ? 4.5 : 3}
                  fill="#ffffff"
                  stroke="#d97706"
                  strokeWidth={isSelected ? 2.5 : 2}
                  pointerEvents="none"
                />
              );
            })}
          </svg>
        </div>
      </section>

      {/* Right: Ranked Vehicle Performance */}
      <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Kontribusi Pendapatan per Armada
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Periode {rangeLabel} · Klik baris untuk detail mobil
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums whitespace-nowrap">
            {rankedVehicles.length} unit
          </span>
        </div>

        <div className="mt-4 space-y-2.5 flex-1">
          {rankedVehicles.map(({ vehicle: v, rangePendapatan, rangeSiswa }, idx) => {
            const pct = maxVehicleRev > 0 ? (rangePendapatan / maxVehicleRev) * 100 : 0;
            const share =
              rangeTotalPendapatan > 0 ? (rangePendapatan / rangeTotalPendapatan) * 100 : 0;
            const isInternal = v.kategori === 'Internal';
            return (
              <button
                key={v.kodeMobil}
                type="button"
                onClick={() => onSelectVehicle(v)}
                className="w-full text-left group rounded-lg px-2.5 py-1.5 -mx-2.5 hover:bg-slate-50 transition-colors focus-visible:outline-2 focus-visible:outline-teal-700"
              >
                <div className="flex items-baseline justify-between gap-3 text-xs">
                  <div className="flex items-baseline gap-2 min-w-0">
                    <span className="font-mono text-slate-400 w-4 shrink-0 tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="font-mono font-semibold text-slate-800 shrink-0">
                      {v.kodeMobil}
                    </span>
                    <span className="font-medium text-slate-900 truncate group-hover:text-teal-700 transition-colors">
                      {v.mobil}
                    </span>
                    <span className="text-slate-400 hidden sm:inline truncate">
                      · {v.pemilik}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2 shrink-0 font-mono tabular-nums">
                    <span className="font-semibold text-slate-900">
                      {rangePendapatan > 0 ? formatRupiah(rangePendapatan, true) : 'Rp 0'}
                    </span>
                    <span className="text-slate-400 w-10 text-right">
                      {share.toFixed(1)}%
                    </span>
                  </div>
                </div>
                <div className="mt-1.5 flex items-center gap-3 pl-6">
                  <div className="flex-1 h-2 bg-slate-100 rounded-xs overflow-hidden">
                    <div
                      className={`h-full rounded-xs transition-all duration-300 ${
                        isInternal ? 'bg-teal-700' : 'bg-slate-600'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-mono text-slate-500 tabular-nums w-20 text-right shrink-0">
                    {formatNumber(rangeSiswa)} siswa
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
