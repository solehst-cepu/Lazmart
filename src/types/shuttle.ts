export const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Ags',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export const MONTH_FULL = [
  'Januari 2026',
  'Februari 2026',
  'Maret 2026',
  'April 2026',
  'Mei 2026',
  'Juni 2026',
  'Juli 2026',
  'Agustus 2026',
  'September 2026',
  'Oktober 2026',
  'November 2026',
  'Desember 2026',
] as const;

export type OwnershipCategory = 'Internal' | 'External';

export interface VehicleRecord {
  no: number;
  mobil: string;
  pemilik: string;
  kategori: OwnershipCategory;
  kodeMobil: string;
  tahunMobil: number;
  area: string;
  areas: string[];
  siswaPerBulan: (number | null)[];
  totalSiswaSheet: number;
  totalSiswaComputed: number;
  pendapatanPerBulan: (number | null)[];
  totalPendapatanSheet: number;
  totalPendapatanComputed: number;
}

export interface TariffRecord {
  no: number;
  bulan: string;
  prosentase2526: number;
  prosentase2627: number;
}

export interface SubmissionRecord {
  no: number;
  bulan: string;
  internal: number | null;
  external: number | null;
  total: number | null;
}

export interface ShuttleReportData {
  title: string;
  subtitle: string;
  academicYear: string;
  sourceName: string;
  vehicles: VehicleRecord[];
  sheetMonthlySiswaTotals: number[];
  sheetMonthlyPendapatanTotals: number[];
  sheetGrandTotalPendapatan: number;
  computedMonthlySiswaTotals: number[];
  computedMonthlyPendapatanTotals: number[];
  computedGrandTotalPendapatan: number;
  tariffs: TariffRecord[];
  submissions: SubmissionRecord[];
  submissionTotals: {
    internal: number;
    external: number;
    total: number;
    sheetInternal: number;
    sheetExternal: number;
  };
}

export interface LazmartItemRow {
  rowIndex: number;
  cells: string[];
  label: string;
  category: string | null;
  monthlyAmounts: (number | null)[];
  dateMonthIdx: number | null;
  rowTotal: number;
  isCogsRow?: boolean;
}

export interface LazmartReportData {
  sheetName: string;
  sourceName: string;
  title: string;
  headers: string[];
  rows: LazmartItemRow[];
  hasMonthlyColumns: boolean;
  monthColIndices: (number | null)[];
  numericColIndices: number[];
  amountColIndex: number | null;
  dateColIndex: number | null;
  categoryColIndex: number | null;
  hasCogsRow: boolean;
  hasCogsColumn: boolean;
  monthlyTotals: number[];
  grandTotal: number;
}

