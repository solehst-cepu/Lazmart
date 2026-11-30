import * as XLSX from 'xlsx';
import { LazmartReportData, ShuttleReportData } from '../types/shuttle';
import { parseLazmartRows, parseShuttleCsv, parseTabularRows } from './csvParser';

export interface ParsedWorkbookResult {
  ajData: ShuttleReportData | null;
  lazmartData: LazmartReportData | null;
  detectedSheets: string[];
}

function isAjSheetContent(rows: string[][], sheetName: string): boolean {
  const nameUpper = sheetName.toUpperCase();
  if (nameUpper.includes('LAZMART') || nameUpper.includes('BELANJA')) {
    return false;
  }
  if (nameUpper.includes('AJ') || nameUpper.includes('ANTAR')) {
    return true;
  }
  const sampleText = rows
    .slice(0, 12)
    .map((r) => r.join(' '))
    .join(' ')
    .toUpperCase();
  return sampleText.includes('KODE MOBIL') || sampleText.includes('ANTAR JEMPUT');
}

function isLazmartSheetContent(rows: string[][], sheetName: string): boolean {
  const nameUpper = sheetName.toUpperCase();
  if (nameUpper.includes('LAZMART') || nameUpper.includes('BELANJA')) {
    return true;
  }
  const sampleText = rows
    .slice(0, 12)
    .map((r) => r.join(' '))
    .join(' ')
    .toUpperCase();
  return sampleText.includes('LAZMART') || sampleText.includes('BELANJA');
}

function extractSheetRows(sheet: XLSX.WorkSheet): string[][] {
  const rawRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: false,
    defval: '',
  });
  return rawRows.map((r) => r.map((cell) => String(cell ?? '').trim()));
}

export async function parseUploadedFile(
  file: File,
  preferredTarget: 'auto' | 'aj' | 'lazmart' = 'auto'
): Promise<ParsedWorkbookResult> {
  const fileName = file.name;
  const lower = fileName.toLowerCase();

  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array', cellDates: true, dateNF: 'dd/mm/yyyy' });

    let ajData: ShuttleReportData | null = null;
    let lazmartData: LazmartReportData | null = null;
    const remainingSheets: { sheetName: string; rows: string[][] }[] = [];

    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      if (!sheet) continue;
      const rows = extractSheetRows(sheet);

      if (!ajData && isAjSheetContent(rows, sheetName)) {
        const csvString = XLSX.utils.sheet_to_csv(sheet);
        const parsedAj = parseShuttleCsv(csvString, `${fileName} · Sheet ${sheetName}`);
        if (parsedAj.vehicles.length > 0) {
          ajData = parsedAj;
          continue;
        }
      }

      if (!lazmartData && isLazmartSheetContent(rows, sheetName)) {
        const parsedLazmart = parseLazmartRows(rows, fileName, sheetName);
        if (parsedLazmart.rows.length > 0) {
          lazmartData = parsedLazmart;
          continue;
        }
      }

      remainingSheets.push({ sheetName, rows });
    }

    // Fallback: any non-AJ populated sheet in the workbook is treated as Lazmart if not yet found
    if (!lazmartData) {
      for (const candidate of remainingSheets) {
        const parsedLazmart = parseLazmartRows(candidate.rows, fileName, candidate.sheetName);
        if (parsedLazmart.rows.length > 0) {
          lazmartData = parsedLazmart;
          break;
        }
      }
    }

    return {
      ajData,
      lazmartData,
      detectedSheets: workbook.SheetNames,
    };
  }

  // CSV / TSV / Text upload
  const text = await file.text();
  const rows = parseTabularRows(text);

  if (preferredTarget === 'aj' || (preferredTarget === 'auto' && isAjSheetContent(rows, fileName))) {
    const parsedAj = parseShuttleCsv(text, fileName);
    if (parsedAj.vehicles.length > 0) {
      return {
        ajData: parsedAj,
        lazmartData: null,
        detectedSheets: ['AJ 2026-2027'],
      };
    }
  }

  const parsedLazmart = parseLazmartRows(rows, fileName, 'Lazmart');
  return {
    ajData: null,
    lazmartData: parsedLazmart.rows.length > 0 ? parsedLazmart : null,
    detectedSheets: ['Lazmart'],
  };
}

export function parsePastedLazmartText(text: string): LazmartReportData | null {
  const rows = parseTabularRows(text);
  const parsed = parseLazmartRows(rows, 'Tempel Manual (Clipboard)', 'Lazmart');
  return parsed.rows.length > 0 ? parsed : null;
}
