import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Database,
  Download,
  FileSpreadsheet,
  Filter,
  HardDrive,
  History,
  Layers,
  LayoutGrid,
  ListFilter,
  Plus,
  RotateCcw,
  Search,
  Server,
  ServerCog,
  Trash2,
  X,
} from 'lucide-react';
import { ChassisEditModal } from './components/ChassisEditModal';
import { ChassisSlotView } from './components/ChassisSlotView';
import { DeviceFormModal, ModalEntryMode } from './components/DeviceFormModal';
import {
  DeviceTableAndCards,
  SortDirection,
  SortField,
} from './components/DeviceTableAndCards';
import { ExcelHubView } from './components/ExcelHubView';
import { MemoryManagerView } from './components/MemoryManagerView';
import {
  DeviceFilters,
  DeviceFormValues,
  DeviceRecord,
  MemoryFieldKey,
  SmartMemoryStore,
  WorkspaceTab,
} from './types/device';
import { downloadExcelTemplate, exportDevicesToExcel } from './utils/excel';
import {
  applyChassisCommonUpdate,
  buildChassisLookupList,
  clearMemoryField,
  generateId,
  getAllKnownSlotIds,
  loadDevices,
  loadMemory,
  recordEntryToMemory,
  removeMemoryValue,
  removeProfilePreset,
  replaceChassisMemoryProfile,
  SAMPLE_DEVICE_RECORDS,
  saveDevices,
  saveMemory,
  syncMemoryFromDevices,
} from './utils/storage';

const INITIAL_FILTERS: DeviceFilters = {
  search: '',
  alias: '',
  ip: '',
  moduleType: '',
  slotId: '',
};

export default function App() {
  const [devices, setDevices] = useState<DeviceRecord[]>(() => loadDevices());
  const [memory, setMemory] = useState<SmartMemoryStore>(() => loadMemory());
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('table');
  const [filters, setFilters] = useState<DeviceFilters>(INITIAL_FILTERS);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const [sortField, setSortField] = useState<SortField>('updatedAt');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [modalInitialMode, setModalInitialMode] = useState<ModalEntryMode>('single');
  const [editingDevice, setEditingDevice] = useState<DeviceRecord | null>(null);
  const [formPrefill, setFormPrefill] = useState<Partial<DeviceFormValues> | null>(null);

  const [chassisEditIp, setChassisEditIp] = useState<string | null>(null);
  const [isIpPickerOpen, setIsIpPickerOpen] = useState(false);
  const [ipPickerQuery, setIpPickerQuery] = useState('');
  const ipPickerRef = useRef<HTMLDivElement>(null);

  const [deleteTarget, setDeleteTarget] = useState<DeviceRecord | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    saveDevices(devices);
  }, [devices]);

  useEffect(() => {
    saveMemory(memory);
  }, [memory]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    if (!isIpPickerOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (ipPickerRef.current && !ipPickerRef.current.contains(e.target as Node)) {
        setIsIpPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isIpPickerOpen]);

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`已复制${label}：${text}`);
    } catch {
      showToast(`请手动复制${label}：${text}`);
    }
  };

  const uniqueAliases = useMemo(
    () =>
      Array.from(new Set(devices.map((d) => d.alias.trim()).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b, 'zh-CN')
      ),
    [devices]
  );

  const uniqueIps = useMemo(
    () =>
      Array.from(new Set(devices.map((d) => d.ip.trim()).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b, undefined, { numeric: true })
      ),
    [devices]
  );

  const uniqueModuleTypes = useMemo(
    () =>
      Array.from(new Set(devices.map((d) => d.moduleType.trim()).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b, undefined, { numeric: true })
      ),
    [devices]
  );

  const aliasCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const dev of devices) {
      const key = dev.alias.trim();
      if (!key) continue;
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [devices]);

  const moduleTypeCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const dev of devices) {
      const key = dev.moduleType.trim();
      if (!key || key === '空槽位') continue;
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [devices]);

  const availableSlotFilterOptions = useMemo(
    () => getAllKnownSlotIds(devices, memory),
    [devices, memory]
  );

  const activeLedgerChassisList = useMemo(
    () => buildChassisLookupList(devices, memory).filter((item) => item.inLedger),
    [devices, memory]
  );

  const filteredIpPickerList = useMemo(() => {
    const q = ipPickerQuery.trim().toLowerCase();
    if (!q) return activeLedgerChassisList;
    return activeLedgerChassisList.filter(
      (item) =>
        item.ip.toLowerCase().includes(q) ||
        item.alias.toLowerCase().includes(q) ||
        item.username.toLowerCase().includes(q) ||
        item.rackLocation.toLowerCase().includes(q)
    );
  }, [activeLedgerChassisList, ipPickerQuery]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.alias) count++;
    if (filters.ip) count++;
    if (filters.moduleType) count++;
    if (filters.slotId) count++;
    return count;
  }, [filters]);

  const filteredDevices = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    const list = devices.filter((dev) => {
      if (filters.alias && dev.alias.trim() !== filters.alias) return false;
      if (filters.ip && dev.ip.trim() !== filters.ip) return false;
      if (filters.moduleType && dev.moduleType.trim() !== filters.moduleType) return false;
      if (filters.slotId && dev.slotId.trim() !== filters.slotId) return false;

      if (q) {
        const haystack = [
          dev.alias,
          dev.ip,
          dev.username,
          dev.rackLocation || '',
          dev.slotId,
          dev.moduleType,
          dev.notes || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'updatedAt') {
        cmp = a.updatedAt - b.updatedAt;
      } else {
        cmp = (a[sortField] || '').localeCompare(b[sortField] || '', 'zh-CN', {
          numeric: true,
        });
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [devices, filters, sortField, sortDirection]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'updatedAt' ? 'desc' : 'asc');
    }
  };

  const handleOpenAddModal = (
    prefill?: Partial<DeviceFormValues>,
    mode: ModalEntryMode = 'single'
  ) => {
    setEditingDevice(null);
    setFormPrefill(prefill || null);
    setModalInitialMode(mode);
    setIsFormOpen(true);
  };

  const handleOpenEditModal = (device: DeviceRecord) => {
    setEditingDevice(device);
    setFormPrefill(null);
    setModalInitialMode('single');
    setIsFormOpen(true);
  };

  const handleSaveDevice = (
    values: DeviceFormValues,
    editingId?: string,
    syncChassis = false
  ) => {
    const now = Date.now();
    if (editingId) {
      const original = devices.find((d) => d.id === editingId);

      if (syncChassis && original) {
        const originalIp = original.ip.trim();
        // Update the edited row's slot-specific fields first while preserving original IP for atomic chassis sync
        const withSlotUpdated = devices.map((d) =>
          d.id === editingId
            ? {
                ...d,
                slotId: values.slotId,
                moduleType: values.moduleType,
                notes: values.notes,
                updatedAt: now,
              }
            : d
        );
        const { nextDevices, updatedCount } = applyChassisCommonUpdate(
          withSlotUpdated,
          originalIp,
          {
            alias: values.alias,
            ip: values.ip,
            username: values.username,
            password: values.password,
            rackLocation: values.rackLocation || '',
          }
        );
        setDevices(nextDevices);
        setMemory((prev) =>
          replaceChassisMemoryProfile(
            recordEntryToMemory(prev, values, now),
            originalIp,
            values,
            now
          )
        );
        showToast(`已更新记录，并同步整框共 ${Math.max(1, updatedCount)} 个槽位`);
      } else {
        const updatedSingleList = devices.map((d) =>
          d.id === editingId ? { ...d, ...values, updatedAt: now } : d
        );
        setDevices(updatedSingleList);
        setMemory((prev) => recordEntryToMemory(prev, values, now));
        showToast('设备记录已更新，并已同步输入记忆');
      }
    } else {
      const newRecord: DeviceRecord = {
        id: generateId(),
        ...values,
        createdAt: now,
        updatedAt: now,
      };
      setDevices((prev) => [newRecord, ...prev]);
      setMemory((prev) => recordEntryToMemory(prev, values, now));
      showToast('已保存设备记录至本地，并更新输入记忆');
    }

    setIsFormOpen(false);
    setEditingDevice(null);
    setFormPrefill(null);
  };

  const handleSaveChassisCommon = (
    originalIp: string,
    nextValues: {
      alias: string;
      ip: string;
      username: string;
      password: string;
      rackLocation: string;
    }
  ) => {
    const { nextDevices, updatedCount, mergedCount } = applyChassisCommonUpdate(
      devices,
      originalIp,
      nextValues
    );
    setDevices(nextDevices);
    setMemory((prev) => replaceChassisMemoryProfile(prev, originalIp, nextValues));
    setChassisEditIp(null);

    if (mergedCount > 0) {
      showToast(
        `已同步并合并至 ${nextValues.ip}（共更新 ${updatedCount} 条槽位，合并 ${mergedCount} 个同槽位）`
      );
    } else {
      showToast(`已一次同步更新 ${nextValues.ip} 下共 ${updatedCount} 条槽位信息`);
    }
  };

  const handleSaveBatch = (
    chassisBase: {
      alias: string;
      ip: string;
      username: string;
      password: string;
      rackLocation: string;
    },
    slots: Array<{ slotId: string; moduleType: string; notes: string }>,
    includeEmptySlots: boolean
  ) => {
    const now = Date.now();
    const targetSlots = slots
      .filter((s) => includeEmptySlots || s.moduleType.trim())
      .map((s) => ({
        alias: chassisBase.alias,
        ip: chassisBase.ip,
        username: chassisBase.username,
        password: chassisBase.password,
        rackLocation: chassisBase.rackLocation,
        slotId: s.slotId,
        moduleType: s.moduleType.trim() || '空槽位',
        notes: s.notes.trim(),
      }));

    let added = 0;
    let updated = 0;

    setDevices((prev) => {
      const next = prev.map((d) =>
        d.ip.trim() === chassisBase.ip.trim()
          ? {
              ...d,
              alias: chassisBase.alias,
              username: chassisBase.username,
              password: chassisBase.password,
              rackLocation: chassisBase.rackLocation,
              updatedAt: now,
            }
          : d
      );
      for (const row of targetSlots) {
        const matchIdx = next.findIndex(
          (d) => d.ip.trim() === row.ip.trim() && d.slotId.trim() === row.slotId.trim()
        );
        if (matchIdx >= 0) {
          next[matchIdx] = {
            ...next[matchIdx],
            ...row,
            updatedAt: now,
          };
          updated++;
        } else {
          next.unshift({
            id: generateId(),
            ...row,
            createdAt: now,
            updatedAt: now,
          });
          added++;
        }
      }
      return next;
    });

    setMemory((prev) => {
      let nextMem = prev;
      for (const row of targetSlots) {
        nextMem = recordEntryToMemory(
          nextMem,
          {
            ...row,
            moduleType: row.moduleType === '空槽位' ? '' : row.moduleType,
          },
          now
        );
      }
      return replaceChassisMemoryProfile(nextMem, chassisBase.ip, chassisBase, now);
    });

    showToast(`整机框保存成功：新增 ${added} 槽位，更新 ${updated} 槽位`);
    setIsFormOpen(false);
    setEditingDevice(null);
    setFormPrefill(null);
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    setDevices((prev) => prev.filter((d) => d.id !== deleteTarget.id));
    showToast(`已删除 ${deleteTarget.ip}（槽位 ${deleteTarget.slotId}）`);
    setDeleteTarget(null);
  };

  const handleImportExcelRows = (
    rows: DeviceFormValues[],
    mode: 'append' | 'upsert'
  ): { added: number; updated: number } => {
    const now = Date.now();
    let added = 0;
    let updated = 0;

    setDevices((prev) => {
      const next = [...prev];
      for (const row of rows) {
        if (mode === 'upsert') {
          const matchIdx = next.findIndex(
            (d) =>
              d.ip.trim() === row.ip.trim() && d.slotId.trim() === row.slotId.trim()
          );
          if (matchIdx >= 0) {
            next[matchIdx] = {
              ...next[matchIdx],
              ...row,
              updatedAt: now,
            };
            updated++;
            continue;
          }
        }
        next.unshift({
          id: generateId(),
          ...row,
          createdAt: now,
          updatedAt: now,
        });
        added++;
      }
      return next;
    });

    setMemory((prev) => {
      let nextMem = prev;
      for (const row of rows) {
        nextMem = recordEntryToMemory(nextMem, row, now);
      }
      return nextMem;
    });

    setActiveTab('table');
    return { added, updated };
  };

  const handleRestoreBackup = (list: DeviceRecord[]) => {
    const now = Date.now();
    const sanitized: DeviceRecord[] = list
      .filter((item) => item && typeof item.ip === 'string')
      .map((item) => ({
        id: item.id || generateId(),
        alias: String(item.alias || ''),
        ip: String(item.ip || ''),
        username: String(item.username || ''),
        password: String(item.password || ''),
        rackLocation: item.rackLocation ? String(item.rackLocation) : '',
        slotId: String(item.slotId || ''),
        moduleType: String(item.moduleType || ''),
        notes: item.notes ? String(item.notes) : '',
        createdAt: typeof item.createdAt === 'number' ? item.createdAt : now,
        updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : now,
      }));

    setDevices(sanitized);
    setMemory((prev) => syncMemoryFromDevices(prev, sanitized));
    setActiveTab('table');
  };

  const handleLoadSampleData = () => {
    const now = Date.now();
    const samples: DeviceRecord[] = SAMPLE_DEVICE_RECORDS.map((item, idx) => ({
      id: generateId(),
      ...item,
      createdAt: now - idx * 60000,
      updatedAt: now - idx * 60000,
    }));
    setDevices(samples);
    setMemory((prev) => syncMemoryFromDevices(prev, samples));
    showToast('已载入 6 条实验室示例数据并更新输入记忆');
  };

  const hasAnyFilter = Boolean(filters.search.trim()) || activeFilterCount > 0;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      {/* Top Bar Contract: 3 exact zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('table')}
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            实验室设备台账
          </button>

          {/* Zone 2: Clean single-line nav links (Desktop) */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => setActiveTab('table')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'table'
                  ? 'border-blue-700 text-slate-900 font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              设备台账
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('chassis')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'chassis'
                  ? 'border-blue-700 text-slate-900 font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              机框槽位
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('excel')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'excel'
                  ? 'border-blue-700 text-slate-900 font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Excel 导入导出
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('memory')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'memory'
                  ? 'border-blue-700 text-slate-900 font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              输入记忆库
            </button>
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => handleOpenAddModal()}
              className="inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-[40px] px-3.5 sm:px-4 py-2 rounded-lg bg-blue-700 text-xs sm:text-sm font-semibold text-white hover:bg-blue-800 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>新增设备</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-5 sm:py-6 pb-24 md:pb-10 space-y-5">
        {/* Clean Unboxed Metadata Line (Zero-Pill Discipline) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 tabular-nums">
            <span className="font-medium text-slate-700">共 {devices.length} 条记录</span>
            <span aria-hidden="true">·</span>
            <span>{uniqueIps.length} 个设备 IP</span>
            <span aria-hidden="true">·</span>
            <span>
              {uniqueModuleTypes.filter((m) => m !== '空槽位').length} 类单板
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-slate-500">
              <HardDrive className="w-3 h-3" />
              数据仅保存在本地浏览器
            </span>
          </div>

          {(activeTab === 'table' || activeTab === 'chassis') && devices.length > 0 && (
            <div className="hidden sm:flex items-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => {
                  downloadExcelTemplate();
                  showToast('已下载《实验室设备录入模板.xlsx》');
                }}
                className="text-slate-600 hover:text-blue-700 font-medium inline-flex items-center gap-1 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>下载模板</span>
              </button>
              <span className="text-slate-300" aria-hidden="true">|</span>
              <button
                type="button"
                onClick={() => {
                  exportDevicesToExcel(
                    filteredDevices,
                    hasAnyFilter ? '实验室设备台账_筛选' : '实验室设备台账_全部'
                  );
                  showToast(`已导出 ${filteredDevices.length} 条记录到 Excel`);
                }}
                className="text-slate-600 hover:text-blue-700 font-medium inline-flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>导出当前 ({filteredDevices.length})</span>
              </button>
            </div>
          )}
        </div>

        {/* Multi-Dimensional Filter Toolbar (shown on Table and Chassis views) */}
        {(activeTab === 'table' || activeTab === 'chassis') && (
          <section
            aria-label="设备筛选工具栏"
            className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4 space-y-3"
          >
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={filters.search}
                  onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
                  placeholder="快速检索：设备IP、设备别名、机架位置、单板类型、槽位ID、用户名..."
                  className="w-full min-h-[42px] sm:min-h-[40px] rounded-lg border border-slate-200 bg-slate-50/60 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
                {filters.search && (
                  <button
                    type="button"
                    onClick={() => setFilters((p) => ({ ...p, search: '' }))}
                    aria-label="清空搜索"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Toolbar Entry 1: Quick IP Picker to Edit Whole Chassis */}
              {activeLedgerChassisList.length > 0 && (
                <div ref={ipPickerRef} className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setIsIpPickerOpen((prev) => !prev);
                      setIpPickerQuery('');
                    }}
                    className={`min-h-[42px] sm:min-h-[40px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                      isIpPickerOpen
                        ? 'border-blue-600 bg-blue-50 text-blue-800'
                        : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <ServerCog className="w-4 h-4 text-blue-700" />
                    <span>按 IP 改整框</span>
                  </button>

                  {isIpPickerOpen && (
                    <div className="absolute right-0 mt-1.5 z-40 w-[min(90vw,340px)] rounded-xl border border-slate-200 bg-white shadow-xl p-2.5 space-y-2">
                      <div className="text-[11px] font-semibold text-slate-600 px-1">
                        选择设备 IP，一次性修改该框别名/IP/账号密码
                      </div>
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={ipPickerQuery}
                          onChange={(e) => setIpPickerQuery(e.target.value)}
                          placeholder="输入 IP 片段或别名查找..."
                          autoFocus
                          className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs text-slate-900 focus:bg-white focus:border-blue-600 focus:outline-none"
                        />
                      </div>
                      <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-100">
                        {filteredIpPickerList.length === 0 ? (
                          <div className="py-4 text-center text-xs text-slate-400">
                            未匹配到对应设备 IP
                          </div>
                        ) : (
                          filteredIpPickerList.map((item) => (
                            <button
                              key={item.ip}
                              type="button"
                              onClick={() => {
                                setIsIpPickerOpen(false);
                                setChassisEditIp(item.ip);
                              }}
                              className="w-full min-h-[44px] px-3 py-2 text-left hover:bg-blue-50/70 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                            >
                              <div className="min-w-0">
                                <div className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                                  {item.ip}
                                </div>
                                <div className="text-[11px] text-slate-500 truncate">
                                  {item.alias || '未命名设备'}
                                  {item.rackLocation ? ` · ${item.rackLocation}` : ''} · 账号{' '}
                                  {item.username || '未设'}
                                </div>
                              </div>
                              <span className="text-[11px] font-medium text-blue-700 shrink-0 tabular-nums">
                                {item.slotCount} 槽位 →
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Mobile Filter Toggle Button */}
              <button
                type="button"
                onClick={() => setShowMobileFilters((p) => !p)}
                className={`md:hidden min-h-[42px] px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 shrink-0 ${
                  activeFilterCount > 0 || showMobileFilters
                    ? 'border-blue-600 bg-blue-50 text-blue-800'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                <Filter className="w-3.5 h-3.5" />
                <span>筛选{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
              </button>

              {hasAnyFilter && (
                <button
                  type="button"
                  onClick={() => setFilters(INITIAL_FILTERS)}
                  className="hidden md:inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>重置筛选</span>
                </button>
              )}
            </div>

            {/* Dimension Dropdown Filters */}
            <div
              className={`${
                showMobileFilters ? 'grid' : 'hidden md:grid'
              } grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1`}
            >
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  按设备别名筛选
                </label>
                <select
                  value={filters.alias}
                  onChange={(e) => setFilters((p) => ({ ...p, alias: e.target.value }))}
                  className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs sm:text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
                >
                  <option value="">全部设备别名 ({uniqueAliases.length})</option>
                  {uniqueAliases.map((alias) => (
                    <option key={alias} value={alias}>
                      {alias} ({aliasCounts.get(alias) ?? 0})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  按设备IP筛选
                </label>
                <select
                  value={filters.ip}
                  onChange={(e) => setFilters((p) => ({ ...p, ip: e.target.value }))}
                  className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs sm:text-sm font-mono text-slate-800 focus:border-blue-600 focus:outline-none"
                >
                  <option value="">全部设备IP ({uniqueIps.length})</option>
                  {uniqueIps.map((ip) => (
                    <option key={ip} value={ip}>
                      {ip}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  按单板类型 (module-type) 筛选
                </label>
                <select
                  value={filters.moduleType}
                  onChange={(e) => setFilters((p) => ({ ...p, moduleType: e.target.value }))}
                  className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs sm:text-sm font-mono text-slate-800 focus:border-blue-600 focus:outline-none"
                >
                  <option value="">
                    全部单板类型 ({uniqueModuleTypes.filter((m) => m !== '空槽位').length})
                  </option>
                  {uniqueModuleTypes.map((mt) => (
                    <option key={mt} value={mt}>
                      {mt === '空槽位' ? mt : `${mt} (${moduleTypeCounts.get(mt) ?? 0})`}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  按槽位ID筛选
                </label>
                <select
                  value={filters.slotId}
                  onChange={(e) => setFilters((p) => ({ ...p, slotId: e.target.value }))}
                  className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs sm:text-sm font-mono text-slate-800 focus:border-blue-600 focus:outline-none"
                >
                  <option value="">全部槽位ID</option>
                  {availableSlotFilterOptions.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>

              {hasAnyFilter && (
                <div className="md:hidden pt-1">
                  <button
                    type="button"
                    onClick={() => setFilters(INITIAL_FILTERS)}
                    className="w-full min-h-[40px] rounded-lg border border-slate-200 text-xs font-medium text-slate-700 inline-flex items-center justify-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>清空所有筛选条件</span>
                  </button>
                </div>
              )}
            </div>

            {hasAnyFilter && (
              <div className="pt-1 text-xs text-slate-500 tabular-nums">
                筛选结果：匹配 <span className="font-semibold text-slate-900">{filteredDevices.length}</span> / {devices.length} 条记录
              </div>
            )}
          </section>
        )}

        {/* Active View Content */}
        {activeTab === 'table' && (
          <>
            {devices.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-8 sm:p-12 text-center space-y-5">
                <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center mx-auto">
                  <Server className="w-6 h-6" />
                </div>
                <div className="max-w-md mx-auto space-y-1.5">
                  <h2 className="text-base sm:text-lg font-bold text-slate-900">
                    尚未录入实验室设备
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                    您可以直接新增单条设备记录（自动记忆所有字段），或下载标准 Excel 模板批量导入。所有数据均保存在当前设备本地。
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleOpenAddModal(undefined, 'batch')}
                    className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-lg bg-blue-700 text-sm font-semibold text-white hover:bg-blue-800 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Layers className="w-4 h-4" />
                    <span>整机框 17 槽位批量录入</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenAddModal(undefined, 'single')}
                    className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>单槽位录入</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('excel')}
                    className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>Excel 模板与导入</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleLoadSampleData}
                    className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-lg bg-slate-100 text-sm font-medium text-slate-700 hover:bg-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Database className="w-4 h-4" />
                    <span>载入演示数据</span>
                  </button>
                </div>
              </div>
            ) : filteredDevices.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-10 text-center space-y-3">
                <p className="text-sm font-medium text-slate-700">
                  没有符合当前筛选条件的设备记录
                </p>
                <button
                  type="button"
                  onClick={() => setFilters(INITIAL_FILTERS)}
                  className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  重置全部筛选条件
                </button>
              </div>
            ) : (
              <DeviceTableAndCards
                devices={filteredDevices}
                sortField={sortField}
                sortDirection={sortDirection}
                onSort={handleSort}
                onEdit={handleOpenEditModal}
                onEditChassis={(ip) => setChassisEditIp(ip)}
                onCloneSlot={(dev) =>
                  handleOpenAddModal({
                    alias: dev.alias,
                    ip: dev.ip,
                    username: dev.username,
                    password: dev.password,
                    rackLocation: dev.rackLocation || '',
                  })
                }
                onDelete={(dev) => setDeleteTarget(dev)}
                onCopyText={handleCopyText}
              />
            )}
          </>
        )}

        {activeTab === 'chassis' && (
          <ChassisSlotView
            allDevices={devices}
            filteredDevices={filteredDevices}
            hasExplicitSlotOrModuleFilter={Boolean(filters.moduleType || filters.slotId)}
            hasAnyFilter={hasAnyFilter}
            onResetFilters={() => setFilters(INITIAL_FILTERS)}
            onEditDevice={handleOpenEditModal}
            onEditChassis={(ip) => setChassisEditIp(ip)}
            onAddSlotOnChassis={(prefill) => handleOpenAddModal(prefill, 'single')}
            onBatchEditChassis={(prefill) => handleOpenAddModal(prefill, 'batch')}
            onCopyText={handleCopyText}
          />
        )}

        {activeTab === 'excel' && (
          <ExcelHubView
            allDevices={devices}
            filteredDevices={filteredDevices}
            onImportRows={handleImportExcelRows}
            onRestoreBackup={handleRestoreBackup}
            onNotify={showToast}
          />
        )}

        {activeTab === 'memory' && (
          <MemoryManagerView
            memory={memory}
            onRemoveValue={(field, val) => {
              setMemory((prev) => removeMemoryValue(prev, field, val));
              showToast(`已移除记忆项「${val}」`);
            }}
            onRemoveProfile={(key) => {
              setMemory((prev) => removeProfilePreset(prev, key));
              showToast('已删除该历史设备组合');
            }}
            onClearField={(field) => {
              setMemory((prev) => clearMemoryField(prev, field));
              showToast('已清空对应记忆列表');
            }}
            onSyncFromRecords={() => {
              setMemory((prev) => syncMemoryFromDevices(prev, devices));
              showToast('已从当前台账同步所有字段至记忆库');
            }}
            onAddManualMemory={(field, val) => {
              const now = Date.now();
              setMemory((prev) =>
                recordEntryToMemory(
                  prev,
                  {
                    alias: field === 'alias' ? val : '',
                    ip: field === 'ip' ? val : '',
                    username: field === 'username' ? val : '',
                    password: field === 'password' ? val : '',
                    rackLocation: field === 'rackLocation' ? val : '',
                    slotId: field === 'slotId' ? val : '',
                    moduleType: field === 'moduleType' ? val : '',
                  },
                  now
                )
              );
              showToast(`已添加「${val}」到输入记忆`);
            }}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar (Compact <= 15% mobile height budget) */}
      <nav
        aria-label="移动端主导航"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-4 h-14">
          <button
            type="button"
            onClick={() => setActiveTab('table')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              activeTab === 'table' ? 'text-blue-700' : 'text-slate-500'
            }`}
          >
            <ListFilter className="w-5 h-5" />
            <span>台账</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('chassis')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              activeTab === 'chassis' ? 'text-blue-700' : 'text-slate-500'
            }`}
          >
            <LayoutGrid className="w-5 h-5" />
            <span>机框</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('excel')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              activeTab === 'excel' ? 'text-blue-700' : 'text-slate-500'
            }`}
          >
            <FileSpreadsheet className="w-5 h-5" />
            <span>Excel</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('memory')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              activeTab === 'memory' ? 'text-blue-700' : 'text-slate-500'
            }`}
          >
            <History className="w-5 h-5" />
            <span>记忆库</span>
          </button>
        </div>
      </nav>

      {/* Add / Edit Modal with Smart Memory */}
      <DeviceFormModal
        isOpen={isFormOpen}
        editingDevice={editingDevice}
        prefill={formPrefill}
        initialMode={modalInitialMode}
        existingDevices={devices}
        memory={memory}
        onClose={() => {
          setIsFormOpen(false);
          setEditingDevice(null);
          setFormPrefill(null);
        }}
        onSave={handleSaveDevice}
        onSaveBatch={handleSaveBatch}
        onSwitchToEdit={(target) => {
          setEditingDevice(target);
          setFormPrefill(null);
        }}
        onRemoveMemoryValue={(field: MemoryFieldKey, val: string) => {
          setMemory((prev) => removeMemoryValue(prev, field, val));
        }}
      />

      {/* Whole-Chassis Common Fields Edit Modal */}
      <ChassisEditModal
        isOpen={chassisEditIp !== null}
        targetIp={chassisEditIp}
        devices={devices}
        memory={memory}
        onClose={() => setChassisEditIp(null)}
        onConfirmUpdate={handleSaveChassisCommon}
        onRemoveMemoryValue={(field: MemoryFieldKey, val: string) => {
          setMemory((prev) => removeMemoryValue(prev, field, val));
        }}
      />

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">确认删除该设备记录？</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  即将删除 <span className="font-medium text-slate-800">{deleteTarget.alias || '未命名设备'}</span>（
                  <span className="font-mono">{deleteTarget.ip}</span> · 槽位{' '}
                  <span className="font-mono">{deleteTarget.slotId}</span>）。已保存的历史输入记忆不会受影响。
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[40px] px-4 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="min-h-[40px] px-4 rounded-lg bg-red-600 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
              >
                确认删除
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Non-blocking Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-18 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-medium shadow-lg max-w-[90vw] truncate"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
