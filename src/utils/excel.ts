import * as XLSX from 'xlsx';
import { DeviceFormValues, DeviceRecord, PRESET_SLOT_IDS } from '../types/device';

export interface ParsedExcelRow {
  rowNumber: number;
  data: DeviceFormValues;
  slotRecoveredFromDate: boolean;
  warnings: string[];
  errors: string[];
}

export interface ExcelParseResult {
  sheetName: string;
  rows: ParsedExcelRow[];
  validCount: number;
  errorCount: number;
  recoveredSlotCount: number;
}

const TEMPLATE_HEADERS = [
  '设备别名',
  '设备IP',
  '登录用户名',
  '登录密码',
  '机架位置(机架/槽位)',
  '槽位ID',
  '单板类型(module-type)',
  '备注',
];

function applyTextColumnFormat(
  ws: XLSX.WorkSheet,
  colIndex: number,
  startRow: number,
  endRow: number
) {
  const range = XLSX.utils.decode_range(ws['!ref'] || 'A1');
  if (endRow > range.e.r) {
    range.e.r = endRow;
    ws['!ref'] = XLSX.utils.encode_range(range);
  }
  for (let r = startRow; r <= endRow; r++) {
    const addr = XLSX.utils.encode_cell({ r, c: colIndex });
    const cell = ws[addr];
    if (cell) {
      cell.t = 's';
      cell.v = cell.v === undefined || cell.v === null ? '' : String(cell.v);
      cell.z = '@';
    } else {
      ws[addr] = { t: 's', v: '', z: '@' };
    }
  }
}

export function downloadExcelTemplate(): void {
  const wb = XLSX.utils.book_new();

  // Pre-populate all 17 preset slot IDs as a complete chassis set for easy copy/modification
  const presetSampleBoards: Record<string, string> = {
    '1-1': 'TN18LSC',
    '1-2': 'TN16N402',
    '1-21': 'TN18XCH',
    '1-22': 'TN18XCH',
    '1-40': 'OSN-PIU',
  };

  const templateRows: string[][] = [
    TEMPLATE_HEADERS,
    ...PRESET_SLOT_IDS.map((slot, index) => [
      '示例设备框-01（可修改）',
      '192.168.10.11',
      'admin',
      'Lab@2026',
      '',
      slot,
      presetSampleBoards[slot] || '',
      index === 0 ? '已预置全套17个槽位并锁定文本格式；新增IP可复制整组17行修改' : '',
    ]),
  ];

  const wsData = XLSX.utils.aoa_to_sheet(templateRows);
  wsData['!cols'] = [
    { wch: 24 },
    { wch: 18 },
    { wch: 16 },
    { wch: 18 },
    { wch: 22 },
    { wch: 12 },
    { wch: 24 },
    { wch: 46 },
  ];

  // Lock Slot ID column (index 5) as Text ('@') down to row 300 so Excel won't convert "1-1" into Jan 1
  applyTextColumnFormat(wsData, 5, 1, 300);
  // Also lock Password column (index 3) and Rack Location (index 4) as Text ('@')
  applyTextColumnFormat(wsData, 3, 1, 300);
  applyTextColumnFormat(wsData, 4, 1, 300);

  XLSX.utils.book_append_sheet(wb, wsData, '设备信息录入');

  const guideRows = [
    ['字段名称', '是否必填', '说明与防坑指南'],
    ['设备别名', '建议填写', '设备的识别名称或机架别名，允许不唯一（同一机框多槽位可共用）'],
    ['设备IP', '必填', '设备管理 IP 地址，如 192.168.10.11；每个 IP 建议配套一组预置槽位'],
    ['登录用户名', '建议填写', 'SSH / Telnet / 网管登录账号'],
    ['登录密码', '建议填写', '对应账号的登录密码（仅保存在本地浏览器，不上传网络）'],
    ['机架位置(机架/槽位)', '选填', '记录设备所在物理机架及位置（如 A03机柜-U12），方便定位；可先留空后续补充'],
    ['槽位ID', '必填', '模板已锁定为文本格式；若在自建表格中被 Excel 自动转为 1月1日，导入时本工具也会自动还原为 1-1'],
    ['单板类型(module-type)', '建议填写', '单板型号标识，如 TN18LSC；未插板的预置槽位可留空，导入时可选择跳过或记为空槽位'],
    ['备注', '选填', '补充用途、端口连线或责任人信息'],
    [],
    ['预置槽位ID标准清单（共 17 个）'],
    ...PRESET_SLOT_IDS.map((slot) => [slot]),
  ];

  const wsGuide = XLSX.utils.aoa_to_sheet(guideRows);
  wsGuide['!cols'] = [{ wch: 24 }, { wch: 14 }, { wch: 72 }];
  applyTextColumnFormat(wsGuide, 0, 11, 11 + PRESET_SLOT_IDS.length);
  XLSX.utils.book_append_sheet(wb, wsGuide, '填写说明与预置槽位');

  XLSX.writeFile(wb, '实验室设备录入模板.xlsx', { cellStyles: true });
}

export function exportDevicesToExcel(
  devices: DeviceRecord[],
  filenamePrefix = '实验室设备台账'
): void {
  const wb = XLSX.utils.book_new();
  const rows = [
    [...TEMPLATE_HEADERS, '最近更新时间'],
    ...devices.map((d) => [
      d.alias,
      d.ip,
      d.username,
      d.password,
      d.rackLocation || '',
      d.slotId,
      d.moduleType,
      d.notes || '',
      new Date(d.updatedAt).toLocaleString('zh-CN', { hour12: false }),
    ]),
  ];

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [
    { wch: 24 },
    { wch: 18 },
    { wch: 16 },
    { wch: 18 },
    { wch: 22 },
    { wch: 12 },
    { wch: 24 },
    { wch: 30 },
    { wch: 20 },
  ];

  applyTextColumnFormat(ws, 5, 1, Math.max(rows.length + 20, 100));
  applyTextColumnFormat(ws, 4, 1, Math.max(rows.length + 20, 100));
  applyTextColumnFormat(ws, 3, 1, Math.max(rows.length + 20, 100));

  XLSX.utils.book_append_sheet(wb, ws, '设备台账');

  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(
    now.getHours()
  )}${pad(now.getMinutes())}`;

  XLSX.writeFile(wb, `${filenamePrefix}_${stamp}.xlsx`, { cellStyles: true });
}

function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/[\s_-]+/g, '');
}

function resolveFieldKey(header: string): keyof DeviceFormValues | null {
  const norm = normalizeHeader(header);
  const map: Array<{ key: keyof DeviceFormValues; aliases: string[] }> = [
    { key: 'alias', aliases: ['设备别名', '别名', 'alias', 'devicealias', '设备名称', 'name'] },
    { key: 'ip', aliases: ['设备ip', 'ip', 'ip地址', '管理ip', 'deviceip'] },
    { key: 'username', aliases: ['登录用户名', '用户名', '账号', 'username', 'user', 'login'] },
    { key: 'password', aliases: ['登录密码', '密码', '口令', 'password', 'pwd'] },
    {
      key: 'rackLocation',
      aliases: [
        '机架位置(机架/槽位)',
        '机架位置（机架/槽位）',
        '机架位置',
        '机架及槽位',
        '机架槽位',
        '机柜位置',
        '机架',
        'racklocation',
        'rack',
        'location',
      ],
    },
    { key: 'slotId', aliases: ['槽位id', '槽位', 'slotid', 'slot'] },
    {
      key: 'moduleType',
      aliases: [
        '单板类型(moduletype)',
        '单板类型（moduletype）',
        '单板类型',
        'moduletype',
        '单板',
        '板卡类型',
      ],
    },
    { key: 'notes', aliases: ['备注', '说明', 'notes', 'note', 'remark'] },
  ];

  for (const item of map) {
    if (item.aliases.some((a) => normalizeHeader(a) === norm)) {
      return item.key;
    }
  }
  return null;
}

const MONTH_ABBR_MAP: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

function recoverMonthDayString(month: number, day: number): string {
  // Handle rare DD-MMM reversal (e.g. "8-Jan" -> m=1,d=8 already fine; if m=8,d=1 and 1-8 is preset -> 1-8)
  const candidate = `${month}-${day}`;
  const swapped = `${day}-${month}`;
  if (
    !PRESET_SLOT_IDS.includes(candidate as (typeof PRESET_SLOT_IDS)[number]) &&
    PRESET_SLOT_IDS.includes(swapped as (typeof PRESET_SLOT_IDS)[number])
  ) {
    return swapped;
  }
  return candidate;
}

/**
 * Automatically recovers Excel date-converted cells (e.g. "1-1" converted to serial 46023,
 * "2026/1/1", "1月1日", or "1-Jan") back into standard "1-1" slot ID strings.
 */
export function parseSlotCell(cell: XLSX.CellObject | undefined): {
  value: string;
  recoveredFromDate: boolean;
} {
  if (!cell || cell.v === undefined || cell.v === null) {
    return { value: '', recoveredFromDate: false };
  }

  // Case 1: Excel stored it as a numeric date serial (e.g. 46023 -> 2026-01-01)
  if (cell.t === 'n' && typeof cell.v === 'number') {
    const isDateFormatted =
      (cell.z && XLSX.SSF.is_date(String(cell.z))) ||
      (cell.w && /[\/月\-a-zA-Z]/.test(cell.w)) ||
      (cell.v >= 30000 && cell.v <= 80000);

    if (isDateFormatted) {
      const parsed = XLSX.SSF.parse_date_code(cell.v);
      if (parsed && parsed.m >= 1 && parsed.m <= 12 && parsed.d >= 1 && parsed.d <= 31) {
        return {
          value: recoverMonthDayString(parsed.m, parsed.d),
          recoveredFromDate: true,
        };
      }
    }
    return { value: String(cell.v).trim(), recoveredFromDate: false };
  }

  // Case 2: SheetJS Date object
  if (cell.t === 'd' && cell.v instanceof Date) {
    const m = cell.v.getMonth() + 1;
    const d = cell.v.getDate();
    return {
      value: recoverMonthDayString(m, d),
      recoveredFromDate: true,
    };
  }

  const rawText = String(cell.v).trim();
  if (!rawText) return { value: '', recoveredFromDate: false };

  // Case 3: String already formatted like date: "2026/1/5", "2026-01-05", "1月5日", "5-Jan", "Jan-5"
  const ymdMatch = rawText.match(/^\d{4}[\/\-年](\d{1,2})[\/\-月](\d{1,2})日?$/);
  if (ymdMatch) {
    return {
      value: recoverMonthDayString(Number(ymdMatch[1]), Number(ymdMatch[2])),
      recoveredFromDate: true,
    };
  }

  const mdCnMatch = rawText.match(/^(\d{1,2})月(\d{1,2})日$/);
  if (mdCnMatch) {
    return {
      value: recoverMonthDayString(Number(mdCnMatch[1]), Number(mdCnMatch[2])),
      recoveredFromDate: true,
    };
  }

  const slashMdYMatch = rawText.match(/^(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?$/);
  if (slashMdYMatch) {
    return {
      value: recoverMonthDayString(Number(slashMdYMatch[1]), Number(slashMdYMatch[2])),
      recoveredFromDate: true,
    };
  }

  const dMonMatch = rawText.match(/^(\d{1,2})[\-\s]([a-zA-Z]{3})$/);
  if (dMonMatch) {
    const mon = MONTH_ABBR_MAP[dMonMatch[2].toLowerCase()];
    if (mon) {
      return {
        value: recoverMonthDayString(mon, Number(dMonMatch[1])),
        recoveredFromDate: true,
      };
    }
  }

  const monDMatch = rawText.match(/^([a-zA-Z]{3})[\-\s](\d{1,2})$/);
  if (monDMatch) {
    const mon = MONTH_ABBR_MAP[monDMatch[1].toLowerCase()];
    if (mon) {
      return {
        value: recoverMonthDayString(mon, Number(monDMatch[2])),
        recoveredFromDate: true,
      };
    }
  }

  return { value: rawText, recoveredFromDate: false };
}

function readPlainCell(cell: XLSX.CellObject | undefined): string {
  if (!cell || cell.v === undefined || cell.v === null) return '';
  if (cell.t === 'n' && cell.w) return cell.w.trim();
  return String(cell.v).trim();
}

export async function parseExcelFile(file: File): Promise<ExcelParseResult> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array', cellNF: true, cellText: true });

  const preferredName =
    wb.SheetNames.find((n) => n.includes('设备')) || wb.SheetNames[0];
  const sheet = wb.Sheets[preferredName];
  if (!sheet || !sheet['!ref']) {
    throw new Error('未在 Excel 文件中找到有效的工作表');
  }

  const range = XLSX.utils.decode_range(sheet['!ref']);
  const colToField = new Map<number, keyof DeviceFormValues>();

  // Read header row (row 0 in range)
  for (let c = range.s.c; c <= range.e.c; c++) {
    const headerCell = sheet[XLSX.utils.encode_cell({ r: range.s.r, c })];
    const headerText = readPlainCell(headerCell);
    if (!headerText) continue;
    const fieldKey = resolveFieldKey(headerText);
    if (fieldKey) {
      colToField.set(c, fieldKey);
    }
  }

  if (colToField.size === 0) {
    throw new Error('未识别到有效表头，请下载标准模板或确认首行为列名（设备IP、槽位ID 等）');
  }

  const parsedRows: ParsedExcelRow[] = [];
  let recoveredSlotCount = 0;

  for (let r = range.s.r + 1; r <= range.e.r; r++) {
    const data: DeviceFormValues = {
      alias: '',
      ip: '',
      username: '',
      password: '',
      rackLocation: '',
      slotId: '',
      moduleType: '',
      notes: '',
    };
    let slotRecoveredFromDate = false;

    for (const [c, fieldKey] of colToField.entries()) {
      const cell = sheet[XLSX.utils.encode_cell({ r, c })];
      if (fieldKey === 'slotId') {
        const parsedSlot = parseSlotCell(cell);
        data.slotId = parsedSlot.value;
        slotRecoveredFromDate = parsedSlot.recoveredFromDate;
      } else {
        data[fieldKey] = readPlainCell(cell);
      }
    }

    const isBlankRow =
      !data.alias &&
      !data.ip &&
      !data.username &&
      !data.password &&
      !data.rackLocation &&
      !data.slotId &&
      !data.moduleType &&
      !data.notes;
    if (isBlankRow) continue;

    if (slotRecoveredFromDate) recoveredSlotCount++;

    const errors: string[] = [];
    const warnings: string[] = [];

    if (!data.ip) errors.push('缺少设备IP');
    if (!data.slotId) errors.push('缺少槽位ID');

    if (!data.moduleType) warnings.push('单板类型为空');
    if (!data.alias) warnings.push('设备别名为空');
    if (!data.username) warnings.push('用户名为空');

    parsedRows.push({
      rowNumber: r + 1,
      data,
      slotRecoveredFromDate,
      warnings,
      errors,
    });
  }

  const validCount = parsedRows.filter((r) => r.errors.length === 0).length;
  const errorCount = parsedRows.length - validCount;

  return {
    sheetName: preferredName,
    rows: parsedRows,
    validCount,
    errorCount,
    recoveredSlotCount,
  };
}
