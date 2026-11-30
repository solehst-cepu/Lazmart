import {
  LazmartItemRow,
  LazmartReportData,
  MONTH_SHORT,
  ShuttleReportData,
  SubmissionRecord,
  TariffRecord,
  VehicleRecord,
} from '../types/shuttle';

export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < normalized.length; i++) {
    const char = normalized[i];
    if (inQuotes) {
      if (char === '"') {
        if (i + 1 < normalized.length && normalized[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        currentRow.push(currentField.trim());
        currentField = '';
      } else if (char === '\n') {
        currentRow.push(currentField.trim());
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
      } else {
        currentField += char;
      }
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    rows.push(currentRow);
  }

  return rows;
}

export function parseNumericCell(raw: string | undefined): number | null {
  if (!raw) return null;
  let trimmed = raw.trim();
  if (!trimmed) return null;
  let isNegative = false;
  if (/^\(.*\)$/.test(trimmed)) {
    isNegative = true;
    trimmed = trimmed.slice(1, -1).trim();
  }
  // Strip currency prefix, trailing ",-", commas, spaces
  const cleaned = trimmed
    .replace(/rp\.?/gi, '')
    .replace(/,-$/, '')
    .replace(/[",\s]/g, '');
  if (!cleaned) return null;
  // Handle Indonesian dot-thousands if there are multiple dots or 3 digits after dot without decimals
  const normalized = /^-?\d{1,3}(\.\d{3})+$/.test(cleaned)
    ? cleaned.replace(/\./g, '')
    : cleaned;
  const num = Number(normalized);
  if (!Number.isFinite(num)) return null;
  return isNegative ? -Math.abs(num) : num;
}

function parsePercentCell(raw: string | undefined): number {
  if (!raw) return 0;
  const cleaned = raw.replace(/[%\s]/g, '');
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

export function parseShuttleCsv(
  csvText: string,
  sourceName = 'ANALISIS__DATA_LAZMART_DAN_AJ_2026-2027'
): ShuttleReportData {
  const rows = parseCsvRows(csvText);

  const vehicles: VehicleRecord[] = [];
  const tariffs: TariffRecord[] = [];
  const submissions: SubmissionRecord[] = [];

  let sheetMonthlySiswaTotals: number[] = Array(12).fill(0);
  let sheetMonthlyPendapatanTotals: number[] = Array(12).fill(0);
  let sheetGrandTotalPendapatan = 0;
  let sheetSubmissionInternal = 0;
  let sheetSubmissionExternal = 0;

  let section: 'fleet' | 'tariff' | 'submission' = 'fleet';

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const firstNonEmpty = row.find((c) => c.length > 0) ?? '';
    const joinedUpper = row.join(' ').toUpperCase();

    if (joinedUpper.includes('REALISASI TARIF YANG BERLAKU')) {
      section = 'tariff';
      continue;
    }

    if (joinedUpper.includes('PENDAPATAN ANTAR JEMPUT BERDASARKAN PENGAJUAN')) {
      section = 'submission';
      continue;
    }

    if (section === 'fleet') {
      const no = parseNumericCell(row[0]);
      const mobil = row[1] ?? '';
      const pemilik = row[2] ?? '';
      const kodeMobil = row[3] ?? '';
      const tahunMobil = parseNumericCell(row[4]);

      if (no !== null && mobil && kodeMobil && tahunMobil !== null) {
        const areaRaw = row[5] ?? '';
        const areas = areaRaw
          .split(',')
          .map((a) => a.trim())
          .filter(Boolean);

        const siswaPerBulan: (number | null)[] = [];
        for (let m = 0; m < 12; m++) {
          siswaPerBulan.push(parseNumericCell(row[6 + m]));
        }

        const totalSiswaSheet = parseNumericCell(row[18]) ?? 0;
        const totalSiswaComputed = siswaPerBulan.reduce<number>((sum, val) => sum + (val ?? 0), 0);

        const pendapatanPerBulan: (number | null)[] = [];
        for (let m = 0; m < 12; m++) {
          pendapatanPerBulan.push(parseNumericCell(row[21 + m]));
        }

        const totalPendapatanSheet = parseNumericCell(row[33]) ?? 0;
        const totalPendapatanComputed = pendapatanPerBulan.reduce<number>(
          (sum, val) => sum + (val ?? 0),
          0
        );

        const isInternal =
          pemilik.toLowerCase().includes('lazuardi') || kodeMobil.toUpperCase().startsWith('L');

        vehicles.push({
          no,
          mobil,
          pemilik,
          kategori: isInternal ? 'Internal' : 'External',
          kodeMobil,
          tahunMobil,
          area: areas.join(', '),
          areas,
          siswaPerBulan,
          totalSiswaSheet,
          totalSiswaComputed,
          pendapatanPerBulan,
          totalPendapatanSheet,
          totalPendapatanComputed,
        });
      } else if (
        row[0] === '' &&
        row[1] === '' &&
        parseNumericCell(row[6]) !== null &&
        parseNumericCell(row[21]) !== null
      ) {
        sheetMonthlySiswaTotals = Array.from({ length: 12 }, (_, m) => parseNumericCell(row[6 + m]) ?? 0);
        sheetMonthlyPendapatanTotals = Array.from(
          { length: 12 },
          (_, m) => parseNumericCell(row[21 + m]) ?? 0
        );
        sheetGrandTotalPendapatan = parseNumericCell(row[33]) ?? 0;
      }
    } else if (section === 'tariff') {
      const no = parseNumericCell(row[0]);
      const bulan = row[1] ?? '';
      if (no !== null && bulan && (row[2]?.includes('%') || row[3]?.includes('%'))) {
        tariffs.push({
          no,
          bulan,
          prosentase2526: parsePercentCell(row[2]),
          prosentase2627: parsePercentCell(row[3]),
        });
      }
    } else if (section === 'submission') {
      const no = parseNumericCell(row[0]);
      const bulan = row[1] ?? '';
      if (no !== null && bulan) {
        const internal = parseNumericCell(row[3]);
        const external = parseNumericCell(row[4]);
        const total = parseNumericCell(row[5]);
        submissions.push({
          no,
          bulan,
          internal,
          external,
          total: total === 0 && internal === null && external === null ? null : total,
        });
      } else if (
        !firstNonEmpty.toUpperCase().startsWith('NO') &&
        row[0] === '' &&
        parseNumericCell(row[3]) !== null &&
        parseNumericCell(row[4]) !== null
      ) {
        sheetSubmissionInternal = parseNumericCell(row[3]) ?? 0;
        sheetSubmissionExternal = parseNumericCell(row[4]) ?? 0;
      }
    }
  }

  const computedMonthlySiswaTotals = Array.from({ length: 12 }, (_, m) =>
    vehicles.reduce((sum, v) => sum + (v.siswaPerBulan[m] ?? 0), 0)
  );

  const computedMonthlyPendapatanTotals = Array.from({ length: 12 }, (_, m) =>
    vehicles.reduce((sum, v) => sum + (v.pendapatanPerBulan[m] ?? 0), 0)
  );

  const computedGrandTotalPendapatan = vehicles.reduce(
    (sum, v) => sum + v.totalPendapatanComputed,
    0
  );

  const computedSubmissionInternal = submissions.reduce((sum, s) => sum + (s.internal ?? 0), 0);
  const computedSubmissionExternal = submissions.reduce((sum, s) => sum + (s.external ?? 0), 0);
  const computedSubmissionTotal = submissions.reduce((sum, s) => sum + (s.total ?? 0), 0);

  return {
    title: 'Analisis Antar Jemput Siswa',
    subtitle: 'Rekapitulasi Armada, Siswa, Tarif & Pengajuan Provider',
    academicYear: 'Tahun Ajaran 2026–2027',
    sourceName,
    vehicles,
    sheetMonthlySiswaTotals,
    sheetMonthlyPendapatanTotals,
    sheetGrandTotalPendapatan,
    computedMonthlySiswaTotals,
    computedMonthlyPendapatanTotals,
    computedGrandTotalPendapatan,
    tariffs,
    submissions,
    submissionTotals: {
      internal: computedSubmissionInternal,
      external: computedSubmissionExternal,
      total: computedSubmissionTotal,
      sheetInternal: sheetSubmissionInternal || computedSubmissionInternal,
      sheetExternal: sheetSubmissionExternal || computedSubmissionExternal,
    },
  };
}

export function parseTabularRows(text: string): string[][] {
  const sampleLines = text.split(/\r?\n/).slice(0, 8).join('\n');
  const tabCount = (sampleLines.match(/\t/g) ?? []).length;
  const commaCount = (sampleLines.match(/,/g) ?? []).length;
  if (tabCount > commaCount && tabCount > 0) {
    return text
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .split('\n')
      .map((line) => line.split('\t').map((cell) => cell.trim()));
  }
  return parseCsvRows(text);
}

const MONTH_PATTERNS: RegExp[] = [
  /\b(jan|januari|january)\b/i,
  /\b(feb|februari|febuari|february)\b/i,
  /\b(mar|maret|march)\b/i,
  /\b(apr|april)\b/i,
  /\b(mei|may)\b/i,
  /\b(jun|juni|june)\b/i,
  /\b(jul|juli|july)\b/i,
  /\b(ags|agu|agst|agustus|aug|august)\b/i,
  /\b(sep|sept|september)\b/i,
  /\b(okt|oktober|oct|october)\b/i,
  /\b(nov|november)\b/i,
  /\b(des|desember|dec|december)\b/i,
];

function matchMonthIndex(text: string): number | null {
  if (!text) return null;
  const cleaned = text.trim();
  for (let i = 0; i < MONTH_PATTERNS.length; i++) {
    if (MONTH_PATTERNS[i].test(cleaned)) return i;
  }
  // ISO format YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = cleaned.match(/^\d{4}[-/](\d{1,2})(?:[-/]\d{1,2})?$/);
  if (isoMatch) {
    const m = Number(isoMatch[1]);
    if (m >= 1 && m <= 12) return m - 1;
  }
  // DD/MM/YYYY or DD-MM-YYYY or MM/DD/YYYY fallback
  const dmyMatch = cleaned.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/);
  if (dmyMatch) {
    const first = Number(dmyMatch[1]);
    const second = Number(dmyMatch[2]);
    if (second >= 1 && second <= 12) return second - 1;
    if (first >= 1 && first <= 12) return first - 1;
  }
  return null;
}

export function parseLazmartRows(
  rawRows: string[][],
  sourceName: string,
  sheetName = 'Lazmart'
): LazmartReportData {
  const nonEmptyRows = rawRows
    .map((r) => r.map((c) => (c ?? '').trim()))
    .filter((r) => r.some((c) => c.length > 0));

  if (nonEmptyRows.length === 0) {
    return {
      sheetName,
      sourceName,
      title: 'Analisis Belanja Lazmart',
      headers: [],
      rows: [],
      hasMonthlyColumns: false,
      monthColIndices: Array(12).fill(null),
      numericColIndices: [],
      amountColIndex: null,
      dateColIndex: null,
      categoryColIndex: null,
      hasCogsRow: false,
      hasCogsColumn: false,
      monthlyTotals: Array(12).fill(0),
      grandTotal: 0,
    };
  }

  // Locate header row: best candidate in first 10 rows
  let headerRowIdx = 0;
  let bestScore = -1;
  for (let i = 0; i < Math.min(10, nonEmptyRows.length); i++) {
    const r = nonEmptyRows[i];
    const nonEmptyCount = r.filter((c) => c.length > 0).length;
    const monthMatches = r.filter((c) => matchMonthIndex(c) !== null).length;
    const hasKeywords = r.some((c) =>
      /^(no\.?|item|barang|nama|keterangan|uraian|kategori|bulan|tanggal|tgl|jumlah|total|nominal|belanja|harga|qty|satuan|beban\s*pokok\s*penjualan|hpp)$/i.test(
        c
      )
    );
    const score = nonEmptyCount + monthMatches * 3 + (hasKeywords ? 5 : 0);
    if (score > bestScore && nonEmptyCount >= 2) {
      bestScore = score;
      headerRowIdx = i;
    }
  }

  // Check if previous row is a parent multi-row header
  const rawHeaders = [...nonEmptyRows[headerRowIdx]];
  let titleEndIdx = headerRowIdx;
  if (headerRowIdx > 0) {
    const prevRow = nonEmptyRows[headerRowIdx - 1];
    const hasEmptyHeaderSlots = rawHeaders.some((c) => !c);
    const prevHasLabelsForEmptySlots = rawHeaders.some(
      (c, idx) => !c && Boolean(prevRow[idx]?.trim())
    );
    if (hasEmptyHeaderSlots && prevHasLabelsForEmptySlots) {
      for (let c = 0; c < Math.max(rawHeaders.length, prevRow.length); c++) {
        if (!rawHeaders[c] && prevRow[c]) {
          rawHeaders[c] = prevRow[c];
        }
      }
      titleEndIdx = headerRowIdx - 1;
    }
  }

  const titleCandidate =
    titleEndIdx > 0
      ? nonEmptyRows
          .slice(0, titleEndIdx)
          .map((r) => r.filter(Boolean).join(' '))
          .filter(Boolean)
          .join(' · ')
      : '';

  const maxCols = Math.max(
    rawHeaders.length,
    ...nonEmptyRows.slice(headerRowIdx).map((r) => r.length)
  );
  const headers = Array.from({ length: maxCols }, (_, c) => rawHeaders[c] || `Kolom ${c + 1}`);

  // Trim trailing completely empty columns
  let lastUsedCol = headers.length - 1;
  while (
    lastUsedCol > 0 &&
    nonEmptyRows.slice(headerRowIdx).every((r) => !(r[lastUsedCol] ?? '').trim())
  ) {
    lastUsedCol--;
  }
  const trimmedHeaders = headers.slice(0, lastUsedCol + 1);

  // Detect monthly columns (Jan..Des)
  const monthColIndices: (number | null)[] = Array(12).fill(null);
  trimmedHeaders.forEach((h, colIdx) => {
    const mIdx = matchMonthIndex(h);
    if (mIdx !== null && monthColIndices[mIdx] === null) {
      monthColIndices[mIdx] = colIdx;
    }
  });
  const detectedMonthColCount = monthColIndices.filter((x) => x !== null).length;
  const hasMonthlyColumns = detectedMonthColCount >= 2;

  const dateColIndex = (() => {
    const idx = trimmedHeaders.findIndex((h) => /tanggal|tgl|bulan|periode|waktu/i.test(h));
    return idx >= 0 ? idx : null;
  })();

  const categoryColIndex = (() => {
    const idx = trimmedHeaders.findIndex((h) =>
      /kategori|jenis|divisi|bagian|unit|outlet|toko|pos/i.test(h)
    );
    return idx >= 0 ? idx : null;
  })();

  const labelColIndex = (() => {
    const preferred = trimmedHeaders.findIndex((h) =>
      /item|barang|uraian|keterangan|deskripsi|nama|keperluan|belanja|produk|akun/i.test(h)
    );
    if (preferred >= 0) return preferred;
    const firstNonNo = trimmedHeaders.findIndex((h) => !/^no\.?$/i.test(h));
    return firstNonNo >= 0 ? firstNonNo : 0;
  })();

  // Prioritize Beban Pokok Penjualan / HPP column if present
  const cogsColIndex = trimmedHeaders.findIndex((h) =>
    /beban\s*pokok\s*penjualan|\bhpp\b/i.test(h)
  );
  const hasCogsColumn = !hasMonthlyColumns && cogsColIndex >= 0;

  let amountColIndex: number | null = null;
  if (!hasMonthlyColumns) {
    if (cogsColIndex >= 0) {
      amountColIndex = cogsColIndex;
    } else {
      const preferredAmount = trimmedHeaders.findIndex((h) =>
        /total|jumlah|nominal|belanja|harga|nilai|biaya|pengeluaran|rp/i.test(h)
      );
      if (preferredAmount >= 0) {
        amountColIndex = preferredAmount;
      } else {
        for (let c = trimmedHeaders.length - 1; c >= 0; c--) {
          const hasNum = nonEmptyRows
            .slice(headerRowIdx + 1)
            .some((r) => parseNumericCell(r[c]) !== null);
          if (hasNum) {
            amountColIndex = c;
            break;
          }
        }
      }
    }
  } else {
    const totalCol = trimmedHeaders.findIndex((h) => /^(total|jumlah)$/i.test(h.trim()));
    if (totalCol >= 0) amountColIndex = totalCol;
  }

  const bodyRows = nonEmptyRows.slice(headerRowIdx + 1);
  const parsedRows: LazmartItemRow[] = [];

  bodyRows.forEach((rawRow, idx) => {
    const cells = Array.from({ length: trimmedHeaders.length }, (_, c) => rawRow[c] ?? '');
    const joinedLower = cells.join(' ').toLowerCase();
    const firstText = cells.find((c) => c.length > 0) ?? '';
    const mentionsCogs = /beban\s*pokok\s*penjualan|\bhpp\b/i.test(joinedLower);

    // Skip generic total footer rows, but NEVER skip Total Beban Pokok Penjualan / HPP
    if (
      !mentionsCogs &&
      (/^(total|grand total|jumlah total|subtotal|jumlah keseluruhan)\b/i.test(firstText) ||
        (cells[0] === '' && joinedLower.includes('total') && cells.filter(Boolean).length <= 3))
    ) {
      return;
    }

    const monthlyAmounts: (number | null)[] = Array(12).fill(null);
    let rowTotal = 0;
    let dateMonthIdx: number | null = null;

    if (hasMonthlyColumns) {
      let hasAnyMonthlyValue = false;
      monthColIndices.forEach((colIdx, mIdx) => {
        if (colIdx !== null) {
          const val = parseNumericCell(cells[colIdx]);
          if (val !== null) hasAnyMonthlyValue = true;
          monthlyAmounts[mIdx] = val;
          rowTotal += val ?? 0;
        }
      });
      if (!hasAnyMonthlyValue && amountColIndex !== null) {
        rowTotal = parseNumericCell(cells[amountColIndex]) ?? 0;
      }
    } else if (amountColIndex !== null) {
      const val = parseNumericCell(cells[amountColIndex]) ?? 0;
      rowTotal = val;
      if (dateColIndex !== null) {
        dateMonthIdx = matchMonthIndex(cells[dateColIndex]);
      } else {
        dateMonthIdx = matchMonthIndex(cells[labelColIndex]);
      }
      if (dateMonthIdx !== null) {
        monthlyAmounts[dateMonthIdx] = val;
      }
    }

    const label = cells[labelColIndex] || firstText || `Baris ${idx + 1}`;
    const category = categoryColIndex !== null ? cells[categoryColIndex] || null : null;

    if (cells.some((c) => c.length > 0)) {
      parsedRows.push({
        rowIndex: idx + 1,
        cells,
        label,
        category,
        monthlyAmounts,
        dateMonthIdx,
        rowTotal,
      });
    }
  });

  // Identify authoritative Beban Pokok Penjualan row(s) if present
  const cogsTotalRowCandidates = parsedRows.filter(
    (r) =>
      /(total|jumlah)\s*(beban\s*pokok\s*penjualan|hpp)/i.test(r.cells.join(' ')) &&
      (r.rowTotal !== 0 || r.monthlyAmounts.some((v) => v !== null))
  );
  const cogsGenericRowCandidates = parsedRows.filter(
    (r) =>
      /beban\s*pokok\s*penjualan|\bhpp\b/i.test(r.cells.join(' ')) &&
      (r.rowTotal !== 0 || r.monthlyAmounts.some((v) => v !== null))
  );

  const selectedCogsRows =
    cogsTotalRowCandidates.length > 0 ? cogsTotalRowCandidates : cogsGenericRowCandidates;
  const hasCogsRow = selectedCogsRows.length > 0;
  const cogsRowSet = new Set(selectedCogsRows.map((r) => r.rowIndex));

  parsedRows.forEach((r) => {
    r.isCogsRow = cogsRowSet.has(r.rowIndex);
  });

  // Detect all columns that primarily contain numeric values (excluding No / Date / Text)
  const numericColIndices: number[] = [];
  for (let c = 0; c < trimmedHeaders.length; c++) {
    if (c === dateColIndex || c === labelColIndex || c === categoryColIndex) continue;
    const nonEmptyCells = parsedRows.map((r) => r.cells[c]).filter(Boolean);
    if (nonEmptyCells.length === 0) continue;
    const numericCount = nonEmptyCells.filter((val) => parseNumericCell(val) !== null).length;
    if (numericCount / nonEmptyCells.length >= 0.7 && !/^no\.?$/i.test(trimmedHeaders[c])) {
      numericColIndices.push(c);
    }
  }

  const aggregationSource = hasCogsRow ? selectedCogsRows : parsedRows;
  const monthlyTotals = Array.from({ length: 12 }, (_, mIdx) =>
    aggregationSource.reduce((sum, r) => sum + (r.monthlyAmounts[mIdx] ?? 0), 0)
  );
  const grandTotal = aggregationSource.reduce((sum, r) => sum + r.rowTotal, 0);

  return {
    sheetName,
    sourceName,
    title: titleCandidate || 'Analisis Belanja Lazmart',
    headers: trimmedHeaders,
    rows: parsedRows,
    hasMonthlyColumns,
    monthColIndices,
    numericColIndices,
    amountColIndex,
    dateColIndex,
    categoryColIndex,
    hasCogsRow,
    hasCogsColumn,
    monthlyTotals,
    grandTotal,
  };
}

export function exportNormalizedCsv(
  data: ShuttleReportData,
  startIdx = 0,
  endIdx = 11
): string {
  const s = Math.max(0, Math.min(11, startIdx));
  const e = Math.max(s, Math.min(11, endIdx));
  const monthIndices = Array.from({ length: e - s + 1 }, (_, i) => s + i);
  const rangeLabel = `${MONTH_SHORT[s]}${s === e ? '' : `-${MONTH_SHORT[e]}`} 2026`;

  const lines: string[] = [];
  lines.push(`LAPORAN ANTAR JEMPUT SISWA - LAZUARDI (PERIODE: ${rangeLabel})`);
  lines.push('');
  lines.push(
    [
      'No',
      'Kode Mobil',
      'Mobil',
      'Pemilik',
      'Kategori',
      'Tahun',
      'Area Rute',
      ...monthIndices.map((idx) => `Siswa ${MONTH_SHORT[idx]}`),
      'Total Siswa-Bulan',
      ...monthIndices.map((idx) => `Pendapatan ${MONTH_SHORT[idx]}`),
      'Total Pendapatan',
    ].join(',')
  );

  for (const v of data.vehicles) {
    const siswaTotal = monthIndices.reduce((sum, idx) => sum + (v.siswaPerBulan[idx] ?? 0), 0);
    const revTotal = monthIndices.reduce((sum, idx) => sum + (v.pendapatanPerBulan[idx] ?? 0), 0);
    lines.push(
      [
        v.no,
        v.kodeMobil,
        `"${v.mobil}"`,
        `"${v.pemilik}"`,
        v.kategori,
        v.tahunMobil,
        `"${v.area}"`,
        ...monthIndices.map((idx) => v.siswaPerBulan[idx] ?? 0),
        siswaTotal,
        ...monthIndices.map((idx) => v.pendapatanPerBulan[idx] ?? 0),
        revTotal,
      ].join(',')
    );
  }

  lines.push('');
  lines.push('PENGAJUAN PROVIDER & PERBANDINGAN REALISASI');
  lines.push('No,Bulan,Internal,External,Total Pengajuan,Realisasi Armada,Selisih');
  monthIndices.forEach((idx) => {
    const sub = data.submissions[idx];
    if (!sub) return;
    const realized = data.computedMonthlyPendapatanTotals[idx] ?? 0;
    const diff = sub.total !== null ? sub.total - realized : 0;
    lines.push(
      [
        sub.no,
        sub.bulan,
        sub.internal ?? 0,
        sub.external ?? 0,
        sub.total ?? 0,
        realized,
        sub.total !== null ? diff : 'Belum Diajukan',
      ].join(',')
    );
  });

  return lines.join('\n');
}

export function exportLazmartCsv(data: LazmartReportData): string {
  const lines: string[] = [];
  lines.push(`LAPORAN BELANJA LAZMART - ${data.sheetName.toUpperCase()}`);
  lines.push('');
  lines.push(data.headers.map((h) => `"${h.replace(/"/g, '""')}"`).join(','));
  for (const row of data.rows) {
    lines.push(row.cells.map((c) => `"${c.replace(/"/g, '""')}"`).join(','));
  }
  return lines.join('\n');
}
