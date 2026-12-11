import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  HardDrive,
  Upload,
} from 'lucide-react';
import { DeviceFormValues, DeviceRecord, PRESET_SLOT_IDS } from '../types/device';
import {
  downloadExcelTemplate,
  ExcelParseResult,
  exportDevicesToExcel,
  parseExcelFile,
} from '../utils/excel';

interface ExcelHubViewProps {
  allDevices: DeviceRecord[];
  filteredDevices: DeviceRecord[];
  onImportRows: (rows: DeviceFormValues[], mode: 'append' | 'upsert') => { added: number; updated: number };
  onRestoreBackup: (devices: DeviceRecord[]) => void;
  onNotify: (msg: string) => void;
}

export const ExcelHubView: React.FC<ExcelHubViewProps> = ({
  allDevices,
  filteredDevices,
  onImportRows,
  onRestoreBackup,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const [parseResult, setParseResult] = useState<ExcelParseResult | null>(null);
  const [parseError, setParseError] = useState<string>('');
  const [importMode, setImportMode] = useState<'upsert' | 'append'>('upsert');
  const [isDragging, setIsDragging] = useState(false);

  const handleFileSelected = async (file: File) => {
    setParseError('');
    try {
      const result = await parseExcelFile(file);
      if (result.rows.length === 0) {
        setParseError('未解析到有效的数据行，请确认表格包含数据或使用标准模板填写。');
        setParseResult(null);
        return;
      }
      setParseResult(result);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Excel 解析失败，请检查文件格式。');
      setParseResult(null);
    }
  };

  const handleConfirmImport = () => {
    if (!parseResult) return;
    const validRows = parseResult.rows.filter((r) => r.errors.length === 0).map((r) => r.data);
    if (validRows.length === 0) {
      setParseError('没有可通过校验的数据行，请修正缺失字段后重新上传。');
      return;
    }
    const { added, updated } = onImportRows(validRows, importMode);
    setParseResult(null);
    onNotify(`Excel 导入成功：新增 ${added} 条，更新 ${updated} 条，字段已加入输入记忆`);
  };

  const handleExportJsonBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      version: 1,
      devices: allDevices,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `实验室设备本地备份_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('已导出本地 JSON 完整备份');
  };

  const handleImportJsonBackup = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed) ? parsed : parsed?.devices;
      if (!Array.isArray(list)) {
        throw new Error('无效的 JSON 备份格式');
      }
      onRestoreBackup(list);
      onNotify(`已从 JSON 备份恢复 ${list.length} 条设备记录`);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'JSON 备份解析失败');
    }
  };

  return (
    <div className="space-y-6">
      {/* Three-column action grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Step 1: Download Template */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <FileSpreadsheet className="w-4 h-4 text-blue-700" />
              <span>01. 下载标准录入模板</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              模板包含「设备信息录入」表头与示例行，以及「填写说明与预置槽位」工作表（含全部 {PRESET_SLOT_IDS.length} 个预置槽位 ID）。
            </p>
            <div className="pt-1 text-[11px] text-slate-500 font-mono leading-relaxed">
              字段：设备别名 · 设备IP · 登录用户名 · 登录密码 · 槽位ID · 单板类型(module-type) · 备注
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              downloadExcelTemplate();
              onNotify('已下载《实验室设备录入模板.xlsx》');
            }}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-100 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>下载 Excel 录入模板 (.xlsx)</span>
          </button>
        </div>

        {/* Step 2: Upload & Parse */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file) handleFileSelected(file);
          }}
          className={`rounded-xl border p-5 flex flex-col justify-between space-y-4 transition-colors ${
            isDragging
              ? 'border-blue-500 bg-blue-50/50'
              : 'border-slate-200 bg-white'
          }`}
        >
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Upload className="w-4 h-4 text-blue-700" />
              <span>02. 上传 Excel 批量录入</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              支持 <span className="font-mono">.xlsx / .xls / .csv</span>。上传后先在本地预览校验结果，确认后再写入浏览器本地存储并同步记忆词库。
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFileSelected(file);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>选择 Excel 文件导入</span>
          </button>
        </div>

        {/* Step 3: Export & Local Backup */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <HardDrive className="w-4 h-4 text-slate-700" />
              <span>03. 导出 Excel 与本地备份</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              所有数据仅保存在当前设备本地。建议定期导出 Excel 台账或 JSON 备份文件，方便跨 PC / 手机迁移。
            </p>
          </div>

          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={allDevices.length === 0}
                onClick={() => {
                  exportDevicesToExcel(allDevices, '实验室设备台账_全部');
                  onNotify(`已导出全部 ${allDevices.length} 条记录`);
                }}
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <Download className="w-3.5 h-3.5" />
                <span>导出全部 ({allDevices.length})</span>
              </button>

              <button
                type="button"
                disabled={filteredDevices.length === 0}
                onClick={() => {
                  exportDevicesToExcel(filteredDevices, '实验室设备台账_筛选');
                  onNotify(`已导出当前筛选 ${filteredDevices.length} 条记录`);
                }}
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <Download className="w-3.5 h-3.5" />
                <span>导出筛选 ({filteredDevices.length})</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={allDevices.length === 0}
                onClick={handleExportJsonBackup}
                className="min-h-[38px] rounded-lg bg-slate-100 px-3 text-xs font-medium text-slate-700 hover:bg-slate-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                导出 JSON 备份
              </button>
              <button
                type="button"
                onClick={() => jsonInputRef.current?.click()}
                className="min-h-[38px] rounded-lg bg-slate-100 px-3 text-xs font-medium text-slate-700 hover:bg-slate-200 cursor-pointer"
              >
                恢复 JSON 备份
              </button>
              <input
                ref={jsonInputRef}
                type="file"
                accept=".json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleImportJsonBackup(file);
                  e.target.value = '';
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {parseError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex items-center gap-2.5 text-sm text-red-800">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{parseError}</span>
        </div>
      )}

      {/* Import Preview Panel */}
      {parseResult && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                导入预览（工作表：{parseResult.sheetName}）
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                共读取 {parseResult.rows.length} 行 · 有效 {parseResult.validCount} 行 · 异常 {parseResult.errorCount} 行
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => setImportMode('upsert')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    importMode === 'upsert'
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  按 IP+槽位 覆盖更新
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode('append')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    importMode === 'append'
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  全部追加导入
                </button>
              </div>

              <button
                type="button"
                onClick={() => setParseResult(null)}
                className="min-h-[38px] px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                disabled={parseResult.validCount === 0}
                className="min-h-[38px] px-4 rounded-lg bg-blue-700 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-40 cursor-pointer"
              >
                确认导入 ({parseResult.validCount} 条)
              </button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 sticky top-0">
                <tr>
                  <th className="py-2.5 px-3 font-semibold text-slate-600">行号</th>
                  <th className="py-2.5 px-3 font-semibold text-slate-600">校验状态</th>
                  <th className="py-2.5 px-3 font-semibold text-slate-600">设备别名</th>
                  <th className="py-2.5 px-3 font-semibold text-slate-600">设备IP</th>
                  <th className="py-2.5 px-3 font-semibold text-slate-600">槽位ID</th>
                  <th className="py-2.5 px-3 font-semibold text-slate-600">单板类型</th>
                  <th className="py-2.5 px-3 font-semibold text-slate-600">用户名</th>
                  <th className="py-2.5 px-3 font-semibold text-slate-600">备注</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {parseResult.rows.map((row) => {
                  const hasError = row.errors.length > 0;
                  return (
                    <tr key={row.rowNumber} className={hasError ? 'bg-red-50/50' : 'hover:bg-slate-50'}>
                      <td className="py-2.5 px-3 font-mono text-slate-500 tabular-nums">
                        #{row.rowNumber}
                      </td>
                      <td className="py-2.5 px-3">
                        {hasError ? (
                          <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                            <AlertCircle className="w-3.5 h-3.5" />
                            {row.errors.join('、')}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            可导入
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-800">{row.data.alias || '-'}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-900">{row.data.ip || '-'}</td>
                      <td className="py-2.5 px-3 font-mono text-blue-700 font-medium">
                        {row.data.slotId || '-'}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-800">
                        {row.data.moduleType || '-'}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700">
                        {row.data.username || '-'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-500 truncate max-w-[160px]">
                        {row.data.notes || '-'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
