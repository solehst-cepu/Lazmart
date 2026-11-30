import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { LazmartItemRow, LazmartReportData, MONTH_FULL, MONTH_SHORT } from '../types/shuttle';
import {
  formatDecimal,
  formatMonthRangeLabel,
  formatNumber,
  formatRupiah,
} from '../utils/formatters';
import { parsePastedLazmartText } from '../utils/workbookParser';

interface LazmartViewProps {
  data: LazmartReportData | null;
  startMonth: number;
  endMonth: number;
  onRequestUpload: () => void;
  onLoadPastedData: (parsed: LazmartReportData) => void;
  onClearData: () => void;
}

type SortMode = 'original' | 'highest' | 'lowest';

export const LazmartView: React.FC<LazmartViewProps> = ({
  data,
  startMonth,
  endMonth,
  onRequestUpload,
  onLoadPastedData,
  onClearData,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');
  const [sortMode, setSortMode] = useState<SortMode>('original');
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number>(endMonth);
  const [selectedRow, setSelectedRow] = useState<{ row: LazmartItemRow; rangeTotal: number } | null>(
    null
  );
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);

  const monthIndices = useMemo(
    () => Array.from({ length: endMonth - startMonth + 1 }, (_, i) => startMonth + i),
    [startMonth, endMonth]
  );

  useEffect(() => {
    setHoveredMonthIdx((prev) => {
      if (prev >= startMonth && prev <= endMonth) return prev;
      return endMonth;
    });
  }, [startMonth, endMonth]);

  useEffect(() => {
    if (!selectedRow) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedRow(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedRow]);

  const rangeLabel = formatMonthRangeLabel(startMonth, endMonth);

  const categories = useMemo(() => {
    if (!data || data.categoryColIndex === null) return [];
    const set = new Set<string>();
    data.rows.forEach((r) => {
      if (r.category) set.add(r.category);
    });
    return Array.from(set).sort();
  }, [data]);

  const analytics = useMemo(() => {
    if (!data) return null;

    const hasDateFilterable =
      data.hasMonthlyColumns || data.rows.some((r) => r.dateMonthIdx !== null);

    const filteredRows = data.rows
      .filter((r) => {
        if (selectedCategory !== 'Semua' && r.category !== selectedCategory) return false;
        if (
          !data.hasMonthlyColumns &&
          hasDateFilterable &&
          r.dateMonthIdx !== null &&
          (r.dateMonthIdx < startMonth || r.dateMonthIdx > endMonth)
        ) {
          return false;
        }
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          return r.cells.some((c) => c.toLowerCase().includes(q));
        }
        return true;
      })
      .map((r) => {
        const rangeTotal = data.hasMonthlyColumns
          ? monthIndices.reduce((s, idx) => s + (r.monthlyAmounts[idx] ?? 0), 0)
          : r.rowTotal;
        return { row: r, rangeTotal };
      });

    const sortedRows = [...filteredRows].sort((a, b) => {
      if (sortMode === 'highest') return b.rangeTotal - a.rangeTotal;
      if (sortMode === 'lowest') return a.rangeTotal - b.rangeTotal;
      return a.row.rowIndex - b.row.rowIndex;
    });

    const cogsRowsInFiltered = filteredRows.filter((item) => item.row.isCogsRow);
    const usingCogsRow = Boolean(data.hasCogsRow && cogsRowsInFiltered.length > 0);
    const usingCogs = usingCogsRow || Boolean(data.hasCogsColumn);
    const summaryRows = usingCogsRow ? cogsRowsInFiltered : filteredRows;

    const monthlyTotals = monthIndices.map((mIdx) =>
      summaryRows.reduce((sum, { row }) => sum + (row.monthlyAmounts[mIdx] ?? 0), 0)
    );

    const totalBelanja = summaryRows.reduce((s, item) => s + item.rangeTotal, 0);
    const activeMonths = monthlyTotals.filter((t) => t > 0).length;
    const avgPerMonth = activeMonths > 0 ? totalBelanja / activeMonths : 0;
    const avgPerRow = summaryRows.length > 0 ? totalBelanja / summaryRows.length : 0;

    let peakIdx = -1;
    let peakVal = 0;
    monthlyTotals.forEach((val, posIdx) => {
      if (val > peakVal) {
        peakVal = val;
        peakIdx = monthIndices[posIdx];
      }
    });

    // Ranked breakdown: by category if categories exist (>1), else top 10 items
    const useCategoryRanking = categories.length > 1;
    const rankingPool = usingCogsRow
      ? filteredRows.filter((item) => !item.row.isCogsRow && item.rangeTotal > 0)
      : filteredRows;
    const rankedSource = rankingPool.length > 0 ? rankingPool : filteredRows;

    const rankedBreakdown: { key: string; label: string; amount: number; count: number; row?: LazmartItemRow }[] =
      useCategoryRanking
        ? Array.from(
            rankedSource.reduce((map, { row, rangeTotal }) => {
              const cat = row.category || 'Lainnya';
              const existing = map.get(cat) ?? { key: cat, label: cat, amount: 0, count: 0 };
              existing.amount += rangeTotal;
              existing.count += 1;
              map.set(cat, existing);
              return map;
            }, new Map<string, { key: string; label: string; amount: number; count: number }>())
          )
            .map(([, val]) => val)
            .sort((a, b) => b.amount - a.amount)
            .slice(0, 10)
        : [...rankedSource]
            .sort((a, b) => b.rangeTotal - a.rangeTotal)
            .slice(0, 10)
            .map(({ row, rangeTotal }) => ({
              key: String(row.rowIndex),
              label: row.label,
              amount: rangeTotal,
              count: 1,
              row,
            }));

    // Visible table column indices (if hasMonthlyColumns, hide month columns outside startMonth..endMonth)
    const activeMonthColSet = new Set<number>(
      monthIndices
        .map((mIdx) => data.monthColIndices[mIdx])
        .filter((col): col is number => col !== null)
    );
    const allMonthColSet = new Set<number>(
      data.monthColIndices.filter((col): col is number => col !== null)
    );
    const visibleColIndices = data.headers
      .map((_, cIdx) => cIdx)
      .filter((cIdx) => {
        if (!data.hasMonthlyColumns) return true;
        if (cIdx === data.amountColIndex) return false; // replaced by dynamic "Total Periode"
        if (allMonthColSet.has(cIdx)) return activeMonthColSet.has(cIdx);
        return true;
      });

    return {
      hasDateFilterable,
      usingCogsRow,
      usingCogs,
      filteredRows: sortedRows,
      monthlyTotals,
      totalBelanja,
      activeMonths,
      avgPerMonth,
      avgPerRow,
      peakIdx,
      peakVal,
      useCategoryRanking,
      rankedBreakdown,
      visibleColIndices,
    };
  }, [data, selectedCategory, search, sortMode, monthIndices, startMonth, endMonth, categories.length]);

  const handlePasteSubmit = () => {
    if (!pasteText.trim()) {
      setPasteError('Tempel data tabel dari Excel atau CSV terlebih dahulu.');
      return;
    }
    const parsed = parsePastedLazmartText(pasteText);
    if (!parsed || parsed.rows.length === 0) {
      setPasteError('Format data tidak terbaca. Pastikan menyertakan baris header dan baris data.');
      return;
    }
    setPasteError(null);
    setShowPasteBox(false);
    setPasteText('');
    onLoadPastedData(parsed);
  };

  const handleDownloadTemplate = () => {
    const template = [
      'No,Uraian Akun,Jan,Feb,Mar,Apr,Mei,Jun,Jul,Ags,Sep,Okt,Nov,Des,Total',
      '1,Penjualan Lazmart,45000000,48000000,42000000,,,,,,,,,,135000000',
      '2,Total Beban Pokok Penjualan,36000000,38400000,33600000,,,,,,,,,,108000000',
    ].join('\n');
    const blob = new Blob(['\uFEFF' + template], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Template_Sheet_Lazmart.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (!data || !analytics) {
    return (
      <div className="space-y-4 max-w-3xl mx-auto">
        <section className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5 text-slate-600" />
            </div>
            <div className="flex-1">
              <h2 className="text-base font-semibold text-slate-900">
                Data Sheet Lazmart (Belanja Lazmart) Belum Dimuat
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed mt-2">
                Berkas CSV awal yang terlampir hanya berisi{' '}
                <strong className="font-semibold text-slate-800">
                  Sheet AJ 2026–2027 (Antar Jemput)
                </strong>
                . Anda dapat memuat data Belanja Lazmart secara langsung dengan mengunggah file
                Excel asli (<span className="font-mono">.xlsx</span>) yang berisi kedua sheet,
                mengunggah ekspor CSV khusus sheet Lazmart, atau menempelkan tabel langsung dari
                Excel / Google Sheets.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onRequestUpload}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Unggah Excel / CSV Lazmart</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowPasteBox((v) => !v)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  <ClipboardPaste className="w-3.5 h-3.5 text-slate-500" />
                  <span>{showPasteBox ? 'Tutup Kolom Tempel' : 'Tempel Data dari Excel'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh Contoh Format CSV</span>
                </button>
              </div>
            </div>
          </div>

          {showPasteBox && (
            <div className="mt-6 pt-6 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <label htmlFor="lazmart-paste-input" className="text-xs font-medium text-slate-800">
                  Salin (Ctrl+C) tabel dari Sheet Lazmart di Excel / Google Sheets lalu tempel di sini:
                </label>
              </div>
              <textarea
                id="lazmart-paste-input"
                rows={7}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder={'No\tKategori\tItem Belanja\tJan\tFeb\tMar\tTotal\n1\tKonsumsi\tAir Mineral\t500000\t550000\t450000\t1500000'}
                className="w-full p-3 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700 focus:bg-white"
              />
              {pasteError && <p className="text-xs text-rose-700 font-medium">{pasteError}</p>}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowPasteBox(false);
                    setPasteError(null);
                  }}
                  className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handlePasteSubmit}
                  className="px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors"
                >
                  Muat Data Lazmart
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    );
  }

  // Interactive SVG Chart geometry
  const svgW = 680;
  const svgH = 260;
  const padL = 56;
  const padR = 16;
  const padT = 18;
  const padB = 32;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const count = Math.max(monthIndices.length, 1);
  const slotW = plotW / count;
  const barW = Math.min(44, Math.max(18, slotW * 0.54));
  const maxBar = Math.max(...analytics.monthlyTotals, 1);
  const maxChartScale = Math.ceil(maxBar / 5_000_000) * 5_000_000 || maxBar;

  const activeMonthPos = Math.max(0, monthIndices.indexOf(hoveredMonthIdx));
  const activeMonthId = monthIndices[activeMonthPos] ?? endMonth;
  const activeMonthVal = analytics.monthlyTotals[activeMonthPos] ?? 0;
  const activeMonthShare =
    analytics.totalBelanja > 0 ? (activeMonthVal / analytics.totalBelanja) * 100 : 0;

  const maxRankedAmount = analytics.rankedBreakdown[0]?.amount || 1;

  return (
    <div className="space-y-6">
      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">
            {analytics.usingCogs
              ? 'Total Beban Pokok Penjualan'
              : 'Total Belanja Lazmart'}{' '}
            ({analytics.hasDateFilterable ? rangeLabel : 'Semua Data'})
          </div>
          <div className="text-2xl font-bold font-mono text-slate-900 tabular-nums mt-2">
            {formatRupiah(analytics.totalBelanja)}
          </div>
          <div className="text-xs text-slate-500 mt-2 truncate">
            {analytics.usingCogs
              ? `Acuan Total Belanja Lazmart · Sheet ${data.sheetName}`
              : `Sumber: Sheet ${data.sheetName}`}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">
            {analytics.activeMonths > 0 ? 'Rata-rata per Bulan Aktif' : 'Rata-rata per Baris'}
          </div>
          <div className="text-2xl font-bold font-mono text-slate-900 tabular-nums mt-2">
            {analytics.activeMonths > 0
              ? formatRupiah(analytics.avgPerMonth)
              : formatRupiah(analytics.avgPerRow)}
          </div>
          <div className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
            {analytics.activeMonths > 0
              ? `${analytics.activeMonths} bulan tercatat`
              : `${formatNumber(analytics.filteredRows.length)} item`}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Jumlah Item / Baris Belanja</div>
          <div className="text-2xl font-bold font-mono text-slate-900 tabular-nums mt-2">
            {formatNumber(analytics.filteredRows.length)}
          </div>
          <div className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
            Dari total {formatNumber(data.rows.length)} baris sheet
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">
            {analytics.peakIdx >= 0 ? 'Bulan Belanja Tertinggi' : 'Item Belanja Terbesar'}
          </div>
          <div className="text-2xl font-bold font-mono text-teal-800 tabular-nums mt-2">
            {analytics.peakIdx >= 0
              ? formatRupiah(analytics.peakVal, true)
              : analytics.rankedBreakdown[0]
              ? formatRupiah(analytics.rankedBreakdown[0].amount, true)
              : '—'}
          </div>
          <div className="text-xs text-slate-500 mt-2 truncate">
            {analytics.peakIdx >= 0
              ? MONTH_FULL[analytics.peakIdx]
              : analytics.rankedBreakdown[0]?.label ?? '—'}
          </div>
        </div>
      </section>

      {/* 2-Column Charts Section */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Interactive SVG Monthly Spending Chart */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {analytics.usingCogs
                    ? 'Tren Beban Pokok Penjualan Bulanan'
                    : 'Tren Belanja Lazmart Bulanan'}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Periode {rangeLabel} · Sorot batang untuk melihat rincian bulan
                </p>
              </div>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {analytics.activeMonths} bln aktif
              </span>
            </div>

            {analytics.activeMonths > 0 ? (
              <div className="mt-4 mb-2 px-3.5 py-2.5 bg-slate-50 border border-slate-200/80 rounded-lg grid grid-cols-3 gap-3 text-xs">
                <div>
                  <div className="text-slate-500">Bulan Terpilih</div>
                  <div className="font-semibold text-slate-900 mt-0.5">
                    {MONTH_FULL[activeMonthId]}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Total Belanja</div>
                  <div className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                    {activeMonthVal > 0 ? formatRupiah(activeMonthVal) : 'Tidak ada transaksi'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Porsi Periode</div>
                  <div className="font-mono font-semibold text-teal-800 tabular-nums mt-0.5">
                    {formatDecimal(activeMonthShare, 1)}%
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-4 py-8 text-center text-xs text-slate-500 bg-slate-50 rounded-lg border border-slate-100">
                Sheet Lazmart ini tidak memiliki kolom tanggal/bulan terpisah; seluruh ringkasan
                dihitung langsung per item pada tabel dan peringkat di samping.
              </div>
            )}
          </div>

          {analytics.activeMonths > 0 && (
            <div className="w-full overflow-x-auto pt-2">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-auto min-w-[460px] select-none"
                role="img"
                aria-label={`Grafik belanja Lazmart periode ${rangeLabel}`}
              >
                {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                  const y = padT + plotH - ratio * plotH;
                  const val = maxChartScale * ratio;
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
                        {val === 0
                          ? '0'
                          : val >= 1_000_000
                          ? `${(val / 1_000_000).toFixed(1).replace('.0', '')}Jt`
                          : `${Math.round(val / 1_000)}Rb`}
                      </text>
                    </g>
                  );
                })}

                {monthIndices.map((mIdx, posIdx) => {
                  const val = analytics.monthlyTotals[posIdx] ?? 0;
                  const xCenter = padL + posIdx * slotW + slotW / 2;
                  const xBar = xCenter - barW / 2;
                  const barH = (val / maxChartScale) * plotH;
                  const yBar = padT + plotH - barH;
                  const isSelected = activeMonthId === mIdx;

                  return (
                    <g
                      key={MONTH_SHORT[mIdx]}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredMonthIdx(mIdx)}
                      onFocus={() => setHoveredMonthIdx(mIdx)}
                      onClick={() => setHoveredMonthIdx(mIdx)}
                      tabIndex={0}
                      role="button"
                      aria-label={`${MONTH_FULL[mIdx]}: ${formatRupiah(val)}`}
                    >
                      <rect
                        x={padL + posIdx * slotW + 2}
                        y={padT}
                        width={Math.max(slotW - 4, 8)}
                        height={plotH}
                        rx="4"
                        fill={isSelected ? '#f1f5f9' : 'transparent'}
                      />

                      {val > 0 ? (
                        <rect
                          x={xBar}
                          y={yBar}
                          width={barW}
                          height={barH}
                          rx="2"
                          fill={isSelected ? '#0f766e' : '#0d9488'}
                        />
                      ) : (
                        <rect
                          x={xBar}
                          y={padT + plotH - 14}
                          width={barW}
                          height={14}
                          rx="2"
                          fill="#f8fafc"
                          stroke="#cbd5e1"
                          strokeDasharray="2 2"
                        />
                      )}

                      <text
                        x={xCenter}
                        y={svgH - 10}
                        textAnchor="middle"
                        className={`text-[11px] ${
                          isSelected ? 'fill-slate-900 font-semibold' : 'fill-slate-500'
                        }`}
                      >
                        {MONTH_SHORT[mIdx]}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </section>

        {/* Right: Ranked Breakdown by Category or Top Items */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {analytics.useCategoryRanking
                  ? 'Belanja per Kategori'
                  : analytics.usingCogsRow
                  ? 'Rincian Pos Akun Sheet'
                  : 'Item Belanja Terbesar'}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                {analytics.useCategoryRanking
                  ? 'Klik kategori untuk menyaring tabel'
                  : 'Klik baris untuk melihat detail'}
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500 tabular-nums whitespace-nowrap">
              {analytics.rankedBreakdown.length} pos
            </span>
          </div>

          <div className="mt-4 space-y-2.5 flex-1">
            {analytics.rankedBreakdown.map((item, idx) => {
              const pct = maxRankedAmount > 0 ? (item.amount / maxRankedAmount) * 100 : 0;
              const share =
                analytics.totalBelanja > 0 ? (item.amount / analytics.totalBelanja) * 100 : 0;
              const isActiveCategory =
                analytics.useCategoryRanking && selectedCategory === item.label;

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    if (analytics.useCategoryRanking) {
                      setSelectedCategory((prev) => (prev === item.label ? 'Semua' : item.label));
                    } else if (item.row) {
                      setSelectedRow({ row: item.row, rangeTotal: item.amount });
                    }
                  }}
                  className={`w-full text-left group rounded-lg px-2.5 py-1.5 -mx-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-teal-700 ${
                    isActiveCategory ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-3 text-xs">
                    <div className="flex items-baseline gap-2 min-w-0">
                      <span className="font-mono text-slate-400 w-4 shrink-0 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="font-medium text-slate-900 truncate group-hover:text-teal-700 transition-colors">
                        {item.label}
                      </span>
                      {analytics.useCategoryRanking && (
                        <span className="text-slate-400 shrink-0 font-mono">
                          ({item.count})
                        </span>
                      )}
                    </div>
                    <div className="flex items-baseline gap-2 shrink-0 font-mono tabular-nums">
                      <span className="font-semibold text-slate-900">
                        {formatRupiah(item.amount, true)}
                      </span>
                      <span className="text-slate-400 w-10 text-right">{share.toFixed(1)}%</span>
                    </div>
                  </div>
                  <div className="mt-1.5 pl-6">
                    <div className="w-full h-2 bg-slate-100 rounded-xs overflow-hidden">
                      <div
                        className="h-full bg-teal-700 rounded-xs transition-all duration-300"
                        style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Search, Category Filter, Sort & Clear Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari item, uraian, atau nominal..."
              aria-label="Cari data Lazmart"
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700 focus:bg-white transition-colors"
            />
          </div>

          {categories.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">Kategori:</span>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
              >
                <option value="Semua">Semua ({data.rows.length})</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3">
          <div className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <ArrowUpDown className="w-3.5 h-3.5" />
            <span>Urutkan:</span>
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'original', label: 'Urutan Asli' },
                  { id: 'highest', label: 'Terbesar' },
                  { id: 'lowest', label: 'Terkecil' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSortMode(opt.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    sortMode === opt.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onClearData}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Hapus Data Lazmart</span>
          </button>
        </div>
      </div>

      {/* Lazmart High-Density Data Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Rincian Belanja Sheet {data.sheetName} ({rangeLabel})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {data.title} · {analytics.filteredRows.length} baris ditampilkan · Klik baris untuk
              rincian lengkap
            </p>
          </div>
        </div>

        {analytics.filteredRows.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-900">Tidak ada baris belanja yang cocok</p>
            <p className="text-xs text-slate-500 mt-1">
              Ubah kata kunci pencarian, kategori, atau rentang bulan di atas.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSelectedCategory('Semua');
              }}
              className="mt-4 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors"
            >
              Reset Filter Tabel
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  {analytics.visibleColIndices.map((cIdx) => {
                    const isNum = data.numericColIndices.includes(cIdx);
                    return (
                      <th
                        key={`${data.headers[cIdx]}-${cIdx}`}
                        className={`font-medium px-3.5 py-3 whitespace-nowrap ${
                          isNum ? 'text-right' : 'text-left'
                        }`}
                      >
                        {data.headers[cIdx]}
                      </th>
                    );
                  })}
                  {data.hasMonthlyColumns && (
                    <th className="text-right font-semibold px-4 py-3 whitespace-nowrap bg-slate-100/70 border-l border-slate-200">
                      Total Periode
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {analytics.filteredRows.map(({ row, rangeTotal }) => (
                  <tr
                    key={row.rowIndex}
                    onClick={() => setSelectedRow({ row, rangeTotal })}
                    className={`cursor-pointer transition-colors ${
                      row.isCogsRow
                        ? 'bg-teal-50/70 hover:bg-teal-100/60 font-semibold text-teal-950'
                        : 'hover:bg-teal-50/40'
                    }`}
                  >
                    {analytics.visibleColIndices.map((cIdx) => {
                      const isNumericCol = data.numericColIndices.includes(cIdx);
                      const cell = row.cells[cIdx];
                      return (
                        <td
                          key={cIdx}
                          className={`px-3.5 py-2.5 whitespace-nowrap ${
                            isNumericCol
                              ? 'text-right font-mono tabular-nums text-slate-900'
                              : row.isCogsRow
                              ? 'text-teal-900'
                              : 'text-slate-700'
                          }`}
                        >
                          {cell || '—'}
                        </td>
                      );
                    })}
                    {data.hasMonthlyColumns && (
                      <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums whitespace-nowrap text-slate-900 bg-slate-50/70 border-l border-slate-200">
                        {formatRupiah(rangeTotal)}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-50 border-t border-slate-200 font-semibold text-slate-900">
                <tr>
                  <td colSpan={analytics.visibleColIndices.length} className="px-4 py-3 text-right">
                    {analytics.usingCogs
                      ? 'Total Beban Pokok Penjualan'
                      : `Total Belanja (${analytics.filteredRows.length} baris)`}
                    {!data.hasMonthlyColumns && (
                      <>
                        :{' '}
                        <span className="font-mono tabular-nums text-teal-800 ml-2">
                          {formatRupiah(analytics.totalBelanja)}
                        </span>
                      </>
                    )}
                  </td>
                  {data.hasMonthlyColumns && (
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-teal-800 bg-slate-100 border-l border-slate-200">
                      {formatRupiah(analytics.totalBelanja)}
                    </td>
                  )}
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      {/* Row Detail Slide-Over Drawer */}
      {selectedRow && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px] no-print"
          onClick={() => setSelectedRow(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-lazmart-title"
        >
          <div
            className="w-full max-w-lg bg-white h-full border-l border-slate-200 overflow-y-auto flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-5 border-b border-slate-200 flex items-start justify-between gap-4 sticky top-0 bg-white z-10">
              <div>
                <div className="text-xs text-slate-500">
                  Sheet {data.sheetName} · Baris #{selectedRow.row.rowIndex}
                  {selectedRow.row.category ? ` · ${selectedRow.row.category}` : ''}
                </div>
                <h3 id="drawer-lazmart-title" className="text-lg font-bold text-slate-900 mt-1">
                  {selectedRow.row.label}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRow(null)}
                className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
                aria-label="Tutup detail belanja"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              <div className="pb-5 border-b border-slate-100">
                <div className="text-xs text-slate-500">Total Belanja ({rangeLabel})</div>
                <div className="text-2xl font-bold font-mono text-teal-800 tabular-nums mt-1">
                  {formatRupiah(selectedRow.rangeTotal)}
                </div>
              </div>

              <div>
                <h4 className="text-sm font-semibold text-slate-900 mb-3">
                  Seluruh Kolom Data
                </h4>
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 text-xs">
                  {data.headers.map((header, cIdx) => {
                    const isNum = data.numericColIndices.includes(cIdx);
                    return (
                      <div key={`${header}-${cIdx}`} className="px-3.5 py-2.5 flex justify-between gap-4">
                        <span className="text-slate-500">{header}</span>
                        <span
                          className={`text-right ${
                            isNum ? 'font-mono tabular-nums font-medium text-slate-900' : 'text-slate-800'
                          }`}
                        >
                          {selectedRow.row.cells[cIdx] || '—'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
