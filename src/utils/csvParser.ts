import {
  MONTH_SHORT,
  ShuttleReportData,
  SubmissionRecord,
  TariffRecord,
  VehicleRecord,
} from '../types/shuttle';

function parseCsvRows(text: string): string[][] {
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

function parseNumericCell(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[",\s]/g, '');
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function parsePercentCell(raw: string | undefined): number {
  if (!raw) return 0;
  const cleaned = raw.replace(/[%\s]/g, '');
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

export function parseShuttleCsv(csvText: string, sourceName = 'ANALISIS__DATA_LAZMART_DAN_AJ_2026-2027'): ShuttleReportData {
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
        // Summary row at row 17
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
