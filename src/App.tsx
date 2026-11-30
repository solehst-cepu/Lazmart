import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  CalendarRange,
  Car,
  Download,
  FileSpreadsheet,
  Menu,
  Percent,
  Printer,
  RotateCcw,
  ShoppingBag,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { ExecutiveSummary } from './components/ExecutiveSummary';
import { FleetMatrix } from './components/FleetMatrix';
import { LazmartView } from './components/LazmartView';
import { SubmissionsView } from './components/SubmissionsView';
import { TariffView } from './components/TariffView';
import { VehicleDrawer } from './components/VehicleDrawer';
import { DEFAULT_SHUTTLE_CSV } from './data/defaultShuttleCsv';
import { LazmartReportData, MONTH_FULL, ShuttleReportData, VehicleRecord } from './types/shuttle';
import { exportLazmartCsv, exportNormalizedCsv, parseShuttleCsv } from './utils/csvParser';
import { formatMonthRangeLabel } from './utils/formatters';
import { parseUploadedFile } from './utils/workbookParser';

type ReportTab = 'overview' | 'fleet' | 'submissions' | 'tariff' | 'lazmart';

const DEFAULT_CSV_PATH = '/assets/aistudio/ANALISIS__DATA_LAZMART_DAN_AJ_2026-2027_c5eccdb2';

const AJ_NAV_ITEMS: {
  id: Exclude<ReportTab, 'lazmart'>;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'overview', label: 'Ringkasan Eksekutif', shortLabel: 'Ringkasan', icon: BarChart3 },
  { id: 'fleet', label: 'Kinerja Armada', shortLabel: 'Armada', icon: Car },
  { id: 'submissions', label: 'Pendapatan & Pengajuan', shortLabel: 'Pengajuan', icon: Wallet },
  { id: 'tariff', label: 'Realisasi Tarif', shortLabel: 'Tarif', icon: Percent },
];

const ALL_NAV_ITEMS: {
  id: ReportTab;
  label: string;
  shortLabel: string;
  sheetGroup: 'AJ 2026–2027' | 'Lazmart';
}[] = [
  ...AJ_NAV_ITEMS.map((item) => ({ ...item, sheetGroup: 'AJ 2026–2027' as const })),
  {
    id: 'lazmart',
    label: 'Belanja Lazmart',
    shortLabel: 'Belanja Lazmart',
    sheetGroup: 'Lazmart',
  },
];

const RANGE_PRESETS: { label: string; start: number; end: number }[] = [
  { label: 'Semua (Jan–Des)', start: 0, end: 11 },
  { label: 'Data Aktif (Jan–Nov)', start: 0, end: 10 },
  { label: 'Jan–Jun', start: 0, end: 5 },
  { label: 'Jul–Des', start: 6, end: 11 },
  { label: 'Jul–Nov', start: 6, end: 10 },
];

const LAZMART_STORAGE_KEY = 'lazuardi_lazmart_data_v2';

export default function App() {
  const [activeTab, setActiveTab] = useState<ReportTab>('overview');
  const [ajData, setAjData] = useState<ShuttleReportData | null>(() => {
    try {
      const parsed = parseShuttleCsv(DEFAULT_SHUTTLE_CSV, 'ANALISIS__DATA_LAZMART_DAN_AJ_2026-2027');
      return parsed.vehicles.length > 0 ? parsed : null;
    } catch {
      return null;
    }
  });
  const [lazmartData, setLazmartData] = useState<LazmartReportData | null>(() => {
    try {
      const saved = localStorage.getItem(LAZMART_STORAGE_KEY);
      if (!saved) return null;
      const parsed = JSON.parse(saved) as LazmartReportData;
      return parsed && Array.isArray(parsed.rows) && parsed.rows.length > 0 ? parsed : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isCustomSource, setIsCustomSource] = useState<boolean>(false);
  const [selectedVehicle, setSelectedVehicle] = useState<VehicleRecord | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);
  const [startMonth, setStartMonth] = useState<number>(0);
  const [endMonth, setEndMonth] = useState<number>(11);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const saveLazmartData = useCallback((next: LazmartReportData | null) => {
    setLazmartData(next);
    try {
      if (next) {
        localStorage.setItem(LAZMART_STORAGE_KEY, JSON.stringify(next));
      } else {
        localStorage.removeItem(LAZMART_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const loadDefaultCsv = useCallback(async (clearLazmart = false) => {
    setError(null);
    if (clearLazmart) {
      saveLazmartData(null);
    }
    try {
      const response = await fetch(DEFAULT_CSV_PATH);
      if (response.ok) {
        const text = await response.text();
        if (!text.trim().startsWith('<')) {
          const parsed = parseShuttleCsv(text, 'ANALISIS__DATA_LAZMART_DAN_AJ_2026-2027');
          if (parsed.vehicles.length > 0) {
            setAjData(parsed);
            setIsCustomSource(false);
            setLoading(false);
            return;
          }
        }
      }
    } catch {
      // Fallback to bundled CSV below
    }

    try {
      const fallback = parseShuttleCsv(
        DEFAULT_SHUTTLE_CSV,
        'ANALISIS__DATA_LAZMART_DAN_AJ_2026-2027'
      );
      if (fallback.vehicles.length > 0) {
        setAjData(fallback);
        setIsCustomSource(false);
      } else {
        setError('Format berkas CSV tidak dikenali.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat membaca berkas.');
    } finally {
      setLoading(false);
    }
  }, [saveLazmartData]);

  useEffect(() => {
    loadDefaultCsv(false);
  }, [loadDefaultCsv]);

  const handleStartMonthChange = (newStart: number) => {
    setStartMonth(newStart);
    if (newStart > endMonth) {
      setEndMonth(newStart);
    }
  };

  const handleEndMonthChange = (newEnd: number) => {
    setEndMonth(newEnd);
    if (newEnd < startMonth) {
      setStartMonth(newEnd);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const preferredTarget = activeTab === 'lazmart' ? 'lazmart' : 'auto';
      const result = await parseUploadedFile(file, preferredTarget);

      if (!result.ajData && !result.lazmartData) {
        setError(
          'Berkas yang diunggah tidak memuat data sheet AJ 2026–2027 maupun Lazmart yang valid.'
        );
        return;
      }

      if (result.ajData) {
        setAjData(result.ajData);
      }
      if (result.lazmartData) {
        saveLazmartData(result.lazmartData);
        if (!result.ajData) {
          setActiveTab('lazmart');
        }
      }

      setIsCustomSource(true);
      setSelectedVehicle(null);
    } catch {
      setError('Gagal memproses berkas. Pastikan format .xlsx, .xls, atau .csv valid.');
    } finally {
      e.target.value = '';
    }
  };

  const handleExportCsv = () => {
    if (activeTab === 'lazmart') {
      if (!lazmartData) return;
      const csvContent = exportLazmartCsv(lazmartData);
      const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'Laporan_Belanja_Lazmart_2026.csv';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      return;
    }

    if (!ajData) return;
    const csvContent = exportNormalizedCsv(ajData, startMonth, endMonth);
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const suffix = `${startMonth + 1}-${endMonth + 1}`;
    link.download = `Laporan_Antar_Jemput_Lazuardi_2026_${suffix}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  const rangeTotalPendapatan = useMemo(() => {
    if (!ajData) return 0;
    let total = 0;
    for (let i = startMonth; i <= endMonth; i++) {
      total += ajData.computedMonthlyPendapatanTotals[i] ?? 0;
    }
    return total;
  }, [ajData, startMonth, endMonth]);

  const activeNav = ALL_NAV_ITEMS.find((item) => item.id === activeTab) ?? ALL_NAV_ITEMS[0];
  const isLazmartTab = activeTab === 'lazmart';
  const rangeLabel = formatMonthRangeLabel(startMonth, endMonth, true);
  const monthCount = endMonth - startMonth + 1;

  const canExport = isLazmartTab ? Boolean(lazmartData) : Boolean(ajData);

  const renderSidebarNav = (closeMobile?: () => void) => (
    <nav className="flex-1 p-4 space-y-6" aria-label="Menu laporan utama">
      <div>
        <div className="px-3 mb-2 text-[11px] font-semibold tracking-wide text-slate-400">
          Sheet AJ 2026–2027 (Antar Jemput)
        </div>
        <div className="space-y-1">
          {AJ_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  closeMobile?.();
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left ${
                  active
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${active ? 'text-teal-700' : 'text-slate-400'}`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="pt-4 border-t border-slate-100">
        <div className="px-3 mb-2 text-[11px] font-semibold tracking-wide text-slate-400">
          Sheet Lazmart (Belanja)
        </div>
        <button
          type="button"
          onClick={() => {
            setActiveTab('lazmart');
            closeMobile?.();
          }}
          className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left ${
            activeTab === 'lazmart'
              ? 'bg-teal-50 text-teal-800'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <span className="flex items-center gap-3 min-w-0">
            <ShoppingBag
              className={`w-4 h-4 shrink-0 ${
                activeTab === 'lazmart' ? 'text-teal-700' : 'text-slate-400'
              }`}
            />
            <span className="truncate">Belanja Lazmart</span>
          </span>
          <span className="text-[11px] font-normal text-slate-400 shrink-0">
            {lazmartData ? 'Terisi' : 'Kosong'}
          </span>
        </button>
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-slate-200 no-print">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <span className="text-base font-bold tracking-tight text-slate-900 font-display whitespace-nowrap">
            Lazuardi Laporan
          </span>
        </div>

        {renderSidebarNav()}

        <div className="p-4 border-t border-slate-200 text-xs text-slate-500 space-y-1.5">
          <div className="font-medium text-slate-700">
            Sheet Aktif: {activeNav.sheetGroup}
          </div>
          <div>Periode: {formatMonthRangeLabel(startMonth, endMonth)}</div>
          <div className="font-mono text-[11px] text-slate-400 truncate">
            {isLazmartTab
              ? lazmartData
                ? `${lazmartData.rows.length} Baris Belanja`
                : 'Menunggu berkas Lazmart'
              : `${ajData?.vehicles.length ?? 10} Armada Terdaftar`}
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden bg-slate-900/40 no-print"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside
            className="w-64 h-full bg-white border-r border-slate-200 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="text-base font-bold text-slate-900 font-display">
                Lazuardi Laporan
              </span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900"
                aria-label="Tutup menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderSidebarNav(() => setMobileNavOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Strict 3-Zone Top Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-semibold text-slate-900 whitespace-nowrap shrink-0">
              Laporan Lazmart &amp; AJ
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            {ALL_NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-teal-700 text-slate-900 font-semibold'
                      : 'border-transparent hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  {item.shortLabel}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak Laporan</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {/* Print-only Formal Report Header */}
          <div className="hidden print:block pb-4 mb-6 border-b border-slate-300">
            <h1 className="text-xl font-bold text-slate-900">
              {isLazmartTab
                ? 'Laporan Belanja Lazmart — Lazuardi'
                : 'Laporan Analisis Antar Jemput Siswa — Lazuardi'}
            </h1>
            <p className="text-xs text-slate-600 mt-1">
              Sheet: {activeNav.sheetGroup} · Periode: {rangeLabel} ({monthCount} bulan) · Bagian:{' '}
              {activeNav.label}
            </p>
          </div>

          {/* Workspace Header & File Controls */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-slate-200 no-print">
            <div>
              <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                <span className="font-semibold text-teal-800">
                  Sheet {activeNav.sheetGroup}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {isLazmartTab
                    ? 'Data Belanja Lazmart (Terpisah dari Antar Jemput)'
                    : `Tahun Ajaran 2026–2027 · ${ajData?.vehicles.length ?? 10} Unit Armada`}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-mono text-slate-600">
                  <FileSpreadsheet className="w-3.5 h-3.5 text-slate-400" />
                  {isLazmartTab
                    ? lazmartData?.sourceName ?? 'Belum diunggah'
                    : ajData?.sourceName ?? 'Memuat berkas...'}
                </span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-1.5">
                {activeNav.label}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5 text-slate-500" />
                <span>Unggah Excel / CSV</span>
              </button>

              {isCustomSource && (
                <button
                  type="button"
                  onClick={() => loadDefaultCsv(true)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                  <span>Data Asli</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleExportCsv}
                disabled={!canExport}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-slate-500" />
                <span>
                  {isLazmartTab
                    ? 'Unduh CSV Lazmart'
                    : `Unduh CSV AJ (${formatMonthRangeLabel(startMonth, endMonth)})`}
                </span>
              </button>
            </div>
          </div>

          {/* Global Time-Range Filter Toolbar */}
          <section
            aria-label="Pengaturan filter rentang waktu"
            className="mt-4 mb-6 bg-white border border-slate-200 rounded-xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4 no-print"
          >
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 whitespace-nowrap">
                <CalendarRange className="w-4 h-4 text-teal-700" />
                <span>Rentang Waktu</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                  <span>Dari</span>
                  <select
                    value={startMonth}
                    onChange={(e) => handleStartMonthChange(Number(e.target.value))}
                    aria-label="Bulan mulai"
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700 focus:bg-white"
                  >
                    {MONTH_FULL.map((m, idx) => (
                      <option key={m} value={idx}>
                        {m}
                      </option>
                    ))}
                  </select>
                </label>

                <span className="text-xs text-slate-400">s.d.</span>

                <label className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                  <span>Sampai</span>
                  <select
                    value={endMonth}
                    onChange={(e) => handleEndMonthChange(Number(e.target.value))}
                    aria-label="Bulan akhir"
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700 focus:bg-white"
                  >
                    {MONTH_FULL.map((m, idx) => (
                      <option key={m} value={idx} disabled={idx < startMonth}>
                        {m}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <span className="text-xs font-mono text-slate-500 tabular-nums whitespace-nowrap">
                {rangeLabel} · {monthCount} bln
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex flex-wrap items-center p-1 bg-slate-100 rounded-lg gap-0.5"
                role="group"
                aria-label="Preset rentang waktu"
              >
                {RANGE_PRESETS.map((preset) => {
                  const isActive = startMonth === preset.start && endMonth === preset.end;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setStartMonth(preset.start);
                        setEndMonth(preset.end);
                      }}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'bg-white text-teal-800 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              {(startMonth !== 0 || endMonth !== 11) && (
                <button
                  type="button"
                  onClick={() => {
                    setStartMonth(0);
                    setEndMonth(11);
                  }}
                  className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
                >
                  Reset
                </button>
              )}
            </div>
          </section>

          {/* Loading State */}
          {loading && (
            <div className="space-y-6" aria-busy="true" aria-label="Memuat data laporan">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="bg-white border border-slate-200 rounded-xl p-5 h-28 animate-pulse"
                  >
                    <div className="h-3 w-32 bg-slate-200 rounded" />
                    <div className="h-7 w-44 bg-slate-200 rounded mt-3" />
                    <div className="h-3 w-36 bg-slate-100 rounded mt-3" />
                  </div>
                ))}
              </div>
              <div className="bg-white border border-slate-200 rounded-xl h-80 animate-pulse" />
            </div>
          )}

          {/* Error Banner */}
          {!loading && error && (
            <div className="mb-6 bg-white border border-rose-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-rose-800 font-medium">{error}</p>
              <button
                type="button"
                onClick={() => setError(null)}
                className="text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Tutup
              </button>
            </div>
          )}

          {/* Active Tab View */}
          {!loading && isLazmartTab && (
            <LazmartView
              data={lazmartData}
              startMonth={startMonth}
              endMonth={endMonth}
              onRequestUpload={() => fileInputRef.current?.click()}
              onLoadPastedData={(parsed) => saveLazmartData(parsed)}
              onClearData={() => saveLazmartData(null)}
            />
          )}

          {!loading && !isLazmartTab && ajData && (
            <>
              {activeTab === 'overview' && (
                <ExecutiveSummary
                  data={ajData}
                  startMonth={startMonth}
                  endMonth={endMonth}
                  onSelectVehicle={setSelectedVehicle}
                  onNavigateTab={(tab) => setActiveTab(tab)}
                />
              )}
              {activeTab === 'fleet' && (
                <FleetMatrix
                  data={ajData}
                  startMonth={startMonth}
                  endMonth={endMonth}
                  onSelectVehicle={setSelectedVehicle}
                />
              )}
              {activeTab === 'submissions' && (
                <SubmissionsView
                  data={ajData}
                  startMonth={startMonth}
                  endMonth={endMonth}
                />
              )}
              {activeTab === 'tariff' && (
                <TariffView data={ajData} startMonth={startMonth} endMonth={endMonth} />
              )}
            </>
          )}
        </main>
      </div>

      {/* Vehicle Drilldown Drawer */}
      <VehicleDrawer
        vehicle={selectedVehicle}
        startMonth={startMonth}
        endMonth={endMonth}
        rangeTotalPendapatan={rangeTotalPendapatan}
        onClose={() => setSelectedVehicle(null)}
      />
    </div>
  );
}
