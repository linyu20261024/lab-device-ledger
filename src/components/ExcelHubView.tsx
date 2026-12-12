import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarCheck2,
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
  const [skipEmptyModuleRows, setSkipEmptyModuleRows] = useState<boolean>(false);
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

  const rowsReadyToImport = useMemo(() => {
    if (!parseResult) return [];
    return parseResult.rows
      .filter((r) => r.errors.length === 0)
      .filter((r) => !(skipEmptyModuleRows && !r.data.moduleType.trim()))
      .map((r) => ({
        ...r.data,
        moduleType: r.data.moduleType.trim() || '空槽位',
      }));
  }, [parseResult, skipEmptyModuleRows]);

  const emptyModuleRowCount = useMemo(() => {
    if (!parseResult) return 0;
    return parseResult.rows.filter(
      (r) => r.errors.length === 0 && !r.data.moduleType.trim()
    ).length;
  }, [parseResult]);

  const handleConfirmImport = () => {
    if (!parseResult) return;
    if (rowsReadyToImport.length === 0) {
      setParseError('没有可导入的数据行，请检查必填字段（设备IP、槽位ID）或取消跳过空单板行。');
      return;
    }
    const { added, updated } = onImportRows(rowsReadyToImport, importMode);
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
              <span>01. 下载 17 槽位标准录入模板</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              模板已为设备预置完整 <span className="font-mono font-medium">{PRESET_SLOT_IDS.length}</span> 个槽位（<span className="font-mono">1-1</span> 至 <span className="font-mono">1-50</span>），新增设备可直接复制整组 17 行修改 IP 与别名。
            </p>
            <p className="text-[11px] text-blue-800 bg-blue-50/70 border border-blue-100 rounded-lg px-2.5 py-2 leading-relaxed">
              防日历转换保护：模板已将「槽位ID」与「密码」列锁定为纯文本格式，避免 Excel 自动将 <span className="font-mono">1-1</span> 改为「1月1日」。
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              downloadExcelTemplate();
              onNotify('已下载《实验室设备录入模板.xlsx》（含全套17预置槽位与文本锁）');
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
            isDragging ? 'border-blue-500 bg-blue-50/50' : 'border-slate-200 bg-white'
          }`}
        >
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Upload className="w-4 h-4 text-blue-700" />
              <span>02. 上传 Excel 批量录入</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              支持 <span className="font-mono">.xlsx / .xls / .csv</span>。即使自建表格中的 <span className="font-mono">1-1</span> 已被 Excel 误转为「1月1日 / 2026-01-01」日期，导入时也会自动智能还原为 <span className="font-mono">1-1</span> 槽位格式。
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
              导出文件同样对槽位列锁定纯文本格式，方便再次修改后回传导入；并提供 JSON 全量备份用于跨 PC / 手机迁移。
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
          <div className="px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-slate-50/70">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900">
                导入预览（工作表：{parseResult.sheetName}）
              </h3>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 tabular-nums">
                <span>共读取 {parseResult.rows.length} 行</span>
                <span aria-hidden="true">·</span>
                <span>有效 {parseResult.validCount} 行</span>
                <span aria-hidden="true">·</span>
                <span>异常 {parseResult.errorCount} 行</span>
                {parseResult.recoveredSlotCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-blue-700 font-medium">
                      <CalendarCheck2 className="w-3.5 h-3.5" />
                      已自动还原 {parseResult.recoveredSlotCount} 个被 Excel 转为日期的槽位
                    </span>
                  </>
                )}
              </div>
              {emptyModuleRowCount > 0 && (
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 pt-1 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={skipEmptyModuleRows}
                    onChange={(e) => setSkipEmptyModuleRows(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                  />
                  <span>
                    跳过「单板类型」为空的预置行（共 {emptyModuleRowCount} 行；不勾选则记为「空槽位」保留全套槽位）
                  </span>
                </label>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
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
                disabled={rowsReadyToImport.length === 0}
                className="min-h-[38px] px-4 rounded-lg bg-blue-700 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-40 cursor-pointer"
              >
                确认导入 ({rowsReadyToImport.length} 条)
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
                  <th className="py-2.5 px-3 font-semibold text-slate-600">机架位置</th>
                  <th className="py-2.5 px-3 font-semibold text-slate-600">槽位ID</th>
                  <th className="py-2.5 px-3 font-semibold text-slate-600">单板类型</th>
                  <th className="py-2.5 px-3 font-semibold text-slate-600">用户名</th>
                  <th className="py-2.5 px-3 font-semibold text-slate-600">备注</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {parseResult.rows.map((row) => {
                  const hasError = row.errors.length > 0;
                  const isSkipped =
                    !hasError && skipEmptyModuleRows && !row.data.moduleType.trim();
                  return (
                    <tr
                      key={row.rowNumber}
                      className={
                        hasError
                          ? 'bg-red-50/50'
                          : isSkipped
                          ? 'bg-slate-50/60 opacity-55'
                          : 'hover:bg-slate-50'
                      }
                    >
                      <td className="py-2.5 px-3 font-mono text-slate-500 tabular-nums">
                        #{row.rowNumber}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {hasError ? (
                          <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                            <AlertCircle className="w-3.5 h-3.5" />
                            {row.errors.join('、')}
                          </span>
                        ) : isSkipped ? (
                          <span className="text-slate-500">已跳过（空单板）</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            可导入
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-800">{row.data.alias || '-'}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-900">{row.data.ip || '-'}</td>
                      <td className="py-2.5 px-3 text-slate-700">{row.data.rackLocation || '-'}</td>
                      <td className="py-2.5 px-3 font-mono text-blue-700 font-medium whitespace-nowrap">
                        <span>{row.data.slotId || '-'}</span>
                        {row.slotRecoveredFromDate && (
                          <span className="ml-1.5 text-[10px] font-sans text-blue-600">
                            (日期还原)
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-800">
                        {row.data.moduleType || (
                          <span className="text-slate-400 font-sans">空槽位</span>
                        )}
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
