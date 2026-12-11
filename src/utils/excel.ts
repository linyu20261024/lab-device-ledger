import * as XLSX from 'xlsx';
import { DeviceFormValues, DeviceRecord, PRESET_SLOT_IDS } from '../types/device';

export interface ParsedExcelRow {
  rowNumber: number;
  data: DeviceFormValues;
  warnings: string[];
  errors: string[];
}

export interface ExcelParseResult {
  sheetName: string;
  rows: ParsedExcelRow[];
  validCount: number;
  errorCount: number;
}

const TEMPLATE_HEADERS = [
  '设备别名',
  '设备IP',
  '登录用户名',
  '登录密码',
  '槽位ID',
  '单板类型(module-type)',
  '备注',
];

export function downloadExcelTemplate(): void {
  const wb = XLSX.utils.book_new();

  const templateRows = [
    TEMPLATE_HEADERS,
    [
      '核心波分机框-示例01',
      '192.168.10.11',
      'admin',
      'Lab@2026',
      '1-1',
      'TN18LSC',
      '示例行：可直接修改或删除后填写实际设备',
    ],
    [
      '核心波分机框-示例01',
      '192.168.10.11',
      'admin',
      'Lab@2026',
      '1-21',
      'TN18XCH',
      '同一设备IP下可填写多个不同槽位ID',
    ],
  ];

  const wsData = XLSX.utils.aoa_to_sheet(templateRows);
  wsData['!cols'] = [
    { wch: 24 },
    { wch: 18 },
    { wch: 16 },
    { wch: 18 },
    { wch: 12 },
    { wch: 24 },
    { wch: 36 },
  ];
  XLSX.utils.book_append_sheet(wb, wsData, '设备信息录入');

  const guideRows = [
    ['字段名称', '是否必填', '说明与填写规范'],
    ['设备别名', '建议填写', '设备的识别名称或机架别名，允许不唯一（多槽位可共用）'],
    ['设备IP', '必填', '设备管理 IPv4/IPv6 地址，如 192.168.10.11'],
    ['登录用户名', '建议填写', 'SSH / Telnet / 网管登录账号'],
    ['登录密码', '建议填写', '对应账号的登录密码（仅保存在本地浏览器，不上传网络）'],
    ['槽位ID', '必填', `预置常见槽位：${PRESET_SLOT_IDS.join('、')}，也支持自定义槽位`],
    ['单板类型(module-type)', '必填', '单板型号标识，如 TN18LSC、OSN-PIU 等'],
    ['备注', '选填', '补充用途、端口连线或责任人信息'],
    [],
    ['预置槽位ID参考列表'],
    ...PRESET_SLOT_IDS.map((slot) => [slot]),
  ];

  const wsGuide = XLSX.utils.aoa_to_sheet(guideRows);
  wsGuide['!cols'] = [{ wch: 24 }, { wch: 14 }, { wch: 64 }];
  XLSX.utils.book_append_sheet(wb, wsGuide, '填写说明与预置槽位');

  XLSX.writeFile(wb, '实验室设备录入模板.xlsx');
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
    { wch: 12 },
    { wch: 24 },
    { wch: 30 },
    { wch: 20 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, '设备台账');

  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(
    now.getHours()
  )}${pad(now.getMinutes())}`;

  XLSX.writeFile(wb, `${filenamePrefix}_${stamp}.xlsx`);
}

function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/[\s_-]+/g, '');
}

function pickField(
  rawRow: Record<string, unknown>,
  candidates: string[]
): string {
  const normalizedCandidates = candidates.map(normalizeHeader);
  for (const [key, val] of Object.entries(rawRow)) {
    const normKey = normalizeHeader(key);
    if (normalizedCandidates.includes(normKey)) {
      return val === null || val === undefined ? '' : String(val).trim();
    }
  }
  return '';
}

export async function parseExcelFile(file: File): Promise<ExcelParseResult> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });

  const preferredName =
    wb.SheetNames.find((n) => n.includes('设备')) || wb.SheetNames[0];
  const sheet = wb.Sheets[preferredName];
  if (!sheet) {
    throw new Error('未在 Excel 文件中找到有效的工作表');
  }

  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
  });

  const parsedRows: ParsedExcelRow[] = [];

  rawRows.forEach((rawRow, idx) => {
    const alias = pickField(rawRow, ['设备别名', '别名', 'alias', 'devicealias', '设备名称', 'name']);
    const ip = pickField(rawRow, ['设备IP', 'IP', 'IP地址', '管理IP', 'deviceip']);
    const username = pickField(rawRow, ['登录用户名', '用户名', '账号', 'username', 'user', 'login']);
    const password = pickField(rawRow, ['登录密码', '密码', '口令', 'password', 'pwd']);
    const slotId = pickField(rawRow, ['槽位ID', '槽位id', '槽位', 'slotId', 'slot', 'slot_id']);
    const moduleType = pickField(rawRow, [
      '单板类型(module-type)',
      '单板类型（module-type）',
      '单板类型',
      'module-type',
      'moduleType',
      'module_type',
      '单板',
      '板卡类型',
    ]);
    const notes = pickField(rawRow, ['备注', '说明', 'notes', 'note', 'remark']);

    const isBlankRow =
      !alias && !ip && !username && !password && !slotId && !moduleType && !notes;
    if (isBlankRow) return;

    const errors: string[] = [];
    const warnings: string[] = [];

    if (!ip) errors.push('缺少设备IP');
    if (!slotId) errors.push('缺少槽位ID');
    if (!moduleType) errors.push('缺少单板类型');

    if (!alias) warnings.push('设备别名为空');
    if (!username) warnings.push('用户名为空');

    parsedRows.push({
      rowNumber: idx + 2,
      data: {
        alias,
        ip,
        username,
        password,
        slotId,
        moduleType,
        notes,
      },
      warnings,
      errors,
    });
  });

  const validCount = parsedRows.filter((r) => r.errors.length === 0).length;
  const errorCount = parsedRows.length - validCount;

  return {
    sheetName: preferredName,
    rows: parsedRows,
    validCount,
    errorCount,
  };
}
