import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  History,
  Info,
  Layers,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ChassisLookupItem,
  DeviceFormValues,
  DeviceRecord,
  MemoryFieldKey,
  PRESET_SLOT_IDS,
  SmartMemoryStore,
} from '../types/device';
import { buildChassisLookupList } from '../utils/storage';
import { SmartMemoryInput } from './SmartMemoryInput';

export type ModalEntryMode = 'single' | 'batch';

interface BatchSlotDraft {
  slotId: string;
  moduleType: string;
  notes: string;
}

interface DeviceFormModalProps {
  isOpen: boolean;
  editingDevice: DeviceRecord | null;
  prefill?: Partial<DeviceFormValues> | null;
  initialMode?: ModalEntryMode;
  existingDevices: DeviceRecord[];
  memory: SmartMemoryStore;
  onClose: () => void;
  onSave: (values: DeviceFormValues, editingId?: string, syncChassis?: boolean) => void;
  onSaveBatch: (
    chassisBase: {
      alias: string;
      ip: string;
      username: string;
      password: string;
      rackLocation: string;
    },
    slots: BatchSlotDraft[],
    includeEmptySlots: boolean
  ) => void;
  onSwitchToEdit: (device: DeviceRecord) => void;
  onRemoveMemoryValue: (field: MemoryFieldKey, value: string) => void;
}

const DEFAULT_FORM: DeviceFormValues = {
  alias: '',
  ip: '',
  username: '',
  password: '',
  rackLocation: '',
  slotId: '',
  moduleType: '',
  notes: '',
};

function createEmptyBatchSlots(): BatchSlotDraft[] {
  return PRESET_SLOT_IDS.map((slotId) => ({
    slotId,
    moduleType: '',
    notes: '',
  }));
}

export const DeviceFormModal: React.FC<DeviceFormModalProps> = ({
  isOpen,
  editingDevice,
  prefill,
  initialMode = 'single',
  existingDevices,
  memory,
  onClose,
  onSave,
  onSaveBatch,
  onSwitchToEdit,
  onRemoveMemoryValue,
}) => {
  const [entryMode, setEntryMode] = useState<ModalEntryMode>('single');
  const [form, setForm] = useState<DeviceFormValues>(DEFAULT_FORM);
  const [batchSlots, setBatchSlots] = useState<BatchSlotDraft[]>(() => createEmptyBatchSlots());
  const [includeEmptySlots, setIncludeEmptySlots] = useState<boolean>(true);
  const [presetSearch, setPresetSearch] = useState<string>('');
  const [syncChassisOnEdit, setSyncChassisOnEdit] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const populateBatchFromIp = (ipVal: string) => {
    const trimmed = ipVal.trim();
    const mapBySlot = new Map<string, DeviceRecord>();
    if (trimmed) {
      for (const dev of existingDevices) {
        if (dev.ip.trim() === trimmed) {
          mapBySlot.set(dev.slotId.trim(), dev);
        }
      }
    }

    setBatchSlots(
      PRESET_SLOT_IDS.map((slotId) => {
        const existing = mapBySlot.get(slotId);
        return {
          slotId,
          moduleType:
            existing?.moduleType && existing.moduleType !== '空槽位'
              ? existing.moduleType
              : '',
          notes: existing?.notes || '',
        };
      })
    );
  };

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setPresetSearch('');
    setSyncChassisOnEdit(true);
    if (editingDevice) {
      setEntryMode('single');
      setForm({
        alias: editingDevice.alias,
        ip: editingDevice.ip,
        username: editingDevice.username,
        password: editingDevice.password,
        rackLocation: editingDevice.rackLocation || '',
        slotId: editingDevice.slotId,
        moduleType: editingDevice.moduleType,
        notes: editingDevice.notes || '',
      });
    } else {
      setEntryMode(initialMode);
      const nextForm = {
        ...DEFAULT_FORM,
        ...prefill,
      };
      setForm(nextForm);
      populateBatchFromIp(nextForm.ip);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingDevice, prefill, initialMode]);

  const sameIpRecords = useMemo(() => {
    const trimmedIp = form.ip.trim();
    if (!trimmedIp) return [];
    return existingDevices.filter(
      (d) => d.ip.trim() === trimmedIp && d.id !== editingDevice?.id
    );
  }, [existingDevices, form.ip, editingDevice]);

  const occupiedSlotsForIp = useMemo(() => {
    return new Set(sameIpRecords.map((d) => d.slotId.trim()));
  }, [sameIpRecords]);

  const exactDuplicateRecord = useMemo(() => {
    const trimmedSlot = form.slotId.trim();
    if (!trimmedSlot) return null;
    return sameIpRecords.find((d) => d.slotId.trim() === trimmedSlot) || null;
  }, [sameIpRecords, form.slotId]);

  const chassisLookupList = useMemo(
    () => buildChassisLookupList(existingDevices, memory),
    [existingDevices, memory]
  );

  const filteredLookupList = useMemo(() => {
    const q = presetSearch.trim().toLowerCase();
    if (!q) return chassisLookupList;
    return chassisLookupList.filter(
      (item) =>
        item.ip.toLowerCase().includes(q) ||
        item.alias.toLowerCase().includes(q) ||
        item.username.toLowerCase().includes(q) ||
        item.rackLocation.toLowerCase().includes(q)
    );
  }, [chassisLookupList, presetSearch]);

  const originalChassisSlotCount = useMemo(() => {
    if (!editingDevice) return 0;
    const origIp = editingDevice.ip.trim();
    return existingDevices.filter((d) => d.ip.trim() === origIp).length;
  }, [editingDevice, existingDevices]);

  const applyChassisPreset = (preset: ChassisLookupItem) => {
    setForm((prev) => ({
      ...prev,
      alias: preset.alias || prev.alias,
      ip: preset.ip,
      username: preset.username || prev.username,
      password: preset.password || prev.password,
      rackLocation: preset.rackLocation || prev.rackLocation || '',
    }));
    if (entryMode === 'batch') {
      populateBatchFromIp(preset.ip);
    }
  };

  const handleIpChange = (val: string) => {
    setForm((p) => ({ ...p, ip: val }));
    if (entryMode === 'batch') {
      populateBatchFromIp(val);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ip = form.ip.trim();

    if (!ip) {
      setErrorMsg('请输入设备IP地址。');
      return;
    }

    if (entryMode === 'batch' && !editingDevice) {
      const filledCount = batchSlots.filter((s) => s.moduleType.trim()).length;
      if (!includeEmptySlots && filledCount === 0) {
        setErrorMsg('请至少为一个槽位填写单板类型，或勾选保存全套 17 个预置槽位。');
        return;
      }
      onSaveBatch(
        {
          alias: form.alias.trim(),
          ip,
          username: form.username.trim(),
          password: form.password,
          rackLocation: form.rackLocation?.trim() || '',
        },
        batchSlots,
        includeEmptySlots
      );
      return;
    }

    const slotId = form.slotId.trim();
    const moduleType = form.moduleType.trim();

    if (!slotId) {
      setErrorMsg('请选择或输入槽位ID。');
      return;
    }
    if (!moduleType) {
      setErrorMsg('请输入单板类型（module-type）。');
      return;
    }

    onSave(
      {
        alias: form.alias.trim(),
        ip,
        username: form.username.trim(),
        password: form.password,
        rackLocation: form.rackLocation?.trim() || '',
        slotId,
        moduleType,
        notes: form.notes?.trim() || '',
      },
      editingDevice?.id,
      editingDevice ? syncChassisOnEdit : false
    );
  };

  if (!isOpen) return null;

  const filledBatchCount = batchSlots.filter((s) => s.moduleType.trim()).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="device-modal-title"
    >
      <div
        className={`w-full ${
          entryMode === 'batch' && !editingDevice ? 'sm:max-w-3xl' : 'sm:max-w-2xl'
        } max-h-[92dvh] flex flex-col bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden transition-[max-width] duration-150`}
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center">
          <div className="w-10 h-1 rounded-full bg-slate-300" />
        </div>

        {/* Header */}
        <div className="px-5 py-3.5 sm:px-6 sm:py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 id="device-modal-title" className="text-base sm:text-lg font-bold text-slate-900">
              {editingDevice ? '修改设备与单板信息' : '录入实验室设备'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              支持单槽位录入，或按设备 IP 一次性预置全套 17 个标准槽位
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭弹窗"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher (only when adding/batch-configuring) */}
        {!editingDevice && (
          <div className="px-5 py-2.5 sm:px-6 bg-slate-50/70 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
            <div className="inline-flex rounded-lg bg-slate-200/70 p-0.5">
              <button
                type="button"
                onClick={() => setEntryMode('single')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  entryMode === 'single'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                单槽位录入
              </button>
              <button
                type="button"
                onClick={() => {
                  setEntryMode('batch');
                  populateBatchFromIp(form.ip);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  entryMode === 'batch'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>整机框 17 槽位批量录入</span>
              </button>
            </div>
            {entryMode === 'batch' && (
              <span className="hidden sm:inline text-xs text-slate-500 tabular-nums">
                已填单板 {filledBatchCount} / {PRESET_SLOT_IDS.length}
              </span>
            )}
          </div>
        )}

        {/* Scrollable Form Body */}
        <form
          id="device-entry-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5 space-y-5"
        >
          {/* Searchable Historical Device Lookup Panel */}
          {!editingDevice && chassisLookupList.length > 0 && (
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <History className="w-3.5 h-3.5 text-blue-700" />
                  <span>历史设备一键带入（按 IP 查找后点击选择，共 {chassisLookupList.length} 台）</span>
                </span>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={presetSearch}
                  onChange={(e) => setPresetSearch(e.target.value)}
                  placeholder="输入 IP 片段或设备别名筛选，如 10.11..."
                  className="w-full min-h-[40px] sm:min-h-[36px] rounded-lg border border-slate-200 bg-white pl-8 pr-8 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
                {presetSearch && (
                  <button
                    type="button"
                    onClick={() => setPresetSearch('')}
                    aria-label="清空历史设备筛选"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {filteredLookupList.length === 0 ? (
                <p className="text-xs text-slate-400 py-2 text-center">
                  未找到匹配「{presetSearch}」的历史设备，可直接下方手动录入新 IP。
                </p>
              ) : (
                <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
                  {filteredLookupList.map((preset) => {
                    const isSelected = form.ip.trim() === preset.ip;
                    return (
                      <button
                        key={preset.ip}
                        type="button"
                        onClick={() => applyChassisPreset(preset)}
                        className={`w-full min-h-[44px] sm:min-h-[40px] px-3 py-2 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-blue-50/80 text-blue-950'
                            : 'hover:bg-slate-50 text-slate-800'
                        }`}
                      >
                        <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="font-mono text-xs sm:text-sm font-semibold text-slate-900 tabular-nums">
                            {preset.ip}
                          </span>
                          <span className="text-xs text-slate-600 truncate max-w-[180px]">
                            {preset.alias || '未命名设备'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 text-[11px] text-slate-500 tabular-nums">
                          <span>
                            {preset.rackLocation ? `${preset.rackLocation} · ` : ''}
                            账号 {preset.username || '未设'} ·{' '}
                            {preset.inLedger ? `台账 ${preset.slotCount}槽位` : '历史记忆'}
                          </span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-blue-700" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Primary identity fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SmartMemoryInput
              id="field-alias"
              label="设备别名（允许重复）"
              value={form.alias}
              onChange={(val) => setForm((p) => ({ ...p, alias: val }))}
              suggestions={memory.alias}
              onRemoveMemory={(val) => onRemoveMemoryValue('alias', val)}
              placeholder="例如：核心波分机框-A01"
            />

            <SmartMemoryInput
              id="field-ip"
              label="设备IP"
              value={form.ip}
              onChange={handleIpChange}
              suggestions={memory.ip}
              onRemoveMemory={(val) => onRemoveMemoryValue('ip', val)}
              placeholder="例如：192.168.10.11"
              required
              mono
            />
          </div>

          {/* Credentials */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SmartMemoryInput
              id="field-username"
              label="登录用户名"
              value={form.username}
              onChange={(val) => setForm((p) => ({ ...p, username: val }))}
              suggestions={memory.username}
              onRemoveMemory={(val) => onRemoveMemoryValue('username', val)}
              placeholder="例如：admin / root"
              mono
            />

            <SmartMemoryInput
              id="field-password"
              label="登录密码"
              value={form.password}
              onChange={(val) => setForm((p) => ({ ...p, password: val }))}
              suggestions={memory.password}
              onRemoveMemory={(val) => onRemoveMemoryValue('password', val)}
              placeholder="输入或选择历史密码"
              isPassword
              mono
            />
          </div>

          <SmartMemoryInput
            id="field-rack-location"
            label="机架位置（机架/槽位，全框共用，可先留空）"
            value={form.rackLocation || ''}
            onChange={(val) => setForm((p) => ({ ...p, rackLocation: val }))}
            suggestions={memory.rackLocation}
            onRemoveMemory={(val) => onRemoveMemoryValue('rackLocation', val)}
            placeholder="可先留空，后续补充（如 A03机柜-U12）"
          />

          {/* Whole-chassis auto-sync toggle when editing an existing slot on a multi-slot IP */}
          {editingDevice && originalChassisSlotCount > 1 && (
            <div className="rounded-xl border border-blue-200 bg-blue-50/60 px-3.5 py-2.5">
              <label className="flex items-start sm:items-center gap-2.5 text-xs text-slate-800 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={syncChassisOnEdit}
                  onChange={(e) => setSyncChassisOnEdit(e.target.checked)}
                  className="mt-0.5 sm:mt-0 w-4 h-4 rounded border-blue-300 text-blue-700 focus:ring-blue-600 shrink-0"
                />
                <span className="leading-relaxed">
                  联动同步整框：修改设备别名、IP、用户名、密码或机架位置时，自动同步更新原 IP{' '}
                  <span className="font-mono font-semibold text-blue-800">{editingDevice.ip}</span>{' '}
                  下全部 <span className="font-semibold">{originalChassisSlotCount}</span> 个槽位
                </span>
              </label>
            </div>
          )}

          {/* Single-Slot Entry Body */}
          {entryMode === 'single' && (
            <>
              {form.ip.trim() && (exactDuplicateRecord || sameIpRecords.length > 0) && (
                <div className="space-y-2">
                  {exactDuplicateRecord ? (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-900">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <span>
                          IP <span className="font-mono font-semibold">{form.ip.trim()}</span> 的槽位{' '}
                          <span className="font-mono font-semibold">{form.slotId.trim()}</span> 已有记录（单板：
                          <span className="font-mono">{exactDuplicateRecord.moduleType}</span>）。
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSwitchToEdit(exactDuplicateRecord)}
                        className="text-xs font-semibold text-amber-800 underline hover:text-amber-950 whitespace-nowrap self-end sm:self-center cursor-pointer"
                      >
                        转为编辑原记录
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 flex items-center gap-2 text-xs text-slate-600">
                      <Info className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>
                        该 IP 已有 {sameIpRecords.length} 条其他槽位记录（已录入：
                        <span className="font-mono text-slate-800">
                          {Array.from(occupiedSlotsForIp).join('、')}
                        </span>
                        ）。
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2.5">
                <SmartMemoryInput
                  id="field-slot"
                  label="槽位ID"
                  value={form.slotId}
                  onChange={(val) => setForm((p) => ({ ...p, slotId: val }))}
                  suggestions={memory.slotId}
                  extraPresets={PRESET_SLOT_IDS}
                  onRemoveMemory={(val) => onRemoveMemoryValue('slotId', val)}
                  placeholder="从下方预置槽位点选，或输入自定义槽位如 1-15"
                  required
                  mono
                />

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] font-medium text-slate-500 inline-flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-blue-600" />
                      <span>预置槽位快速点选（共 {PRESET_SLOT_IDS.length} 个）</span>
                    </span>
                    {occupiedSlotsForIp.size > 0 && (
                      <span className="text-[11px] text-amber-700">带点表示当前 IP 已录入</span>
                    )}
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                    {PRESET_SLOT_IDS.map((slot) => {
                      const isSelected = form.slotId.trim() === slot;
                      const isOccupied = occupiedSlotsForIp.has(slot);
                      return (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setForm((p) => ({ ...p, slotId: slot }))}
                          className={`relative min-h-[40px] sm:min-h-[34px] px-2 rounded-lg border font-mono text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-blue-700 border-blue-700 text-white'
                              : isOccupied
                              ? 'bg-amber-50/70 border-amber-200 text-amber-900 hover:border-amber-400'
                              : 'bg-white border-slate-200 text-slate-700 hover:border-blue-400 hover:text-blue-700'
                          }`}
                        >
                          {slot}
                          {isOccupied && !isSelected && (
                            <span
                              className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-amber-500"
                              title="该IP下已录入此槽位"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <SmartMemoryInput
                  id="field-module-type"
                  label="单板类型 (module-type)"
                  value={form.moduleType}
                  onChange={(val) => setForm((p) => ({ ...p, moduleType: val }))}
                  suggestions={memory.moduleType}
                  onRemoveMemory={(val) => onRemoveMemoryValue('moduleType', val)}
                  placeholder="例如：TN18LSC / OSN-PIU"
                  required
                  mono
                />

                <div>
                  <label htmlFor="field-notes" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    备注说明（选填）
                  </label>
                  <input
                    id="field-notes"
                    type="text"
                    value={form.notes || ''}
                    onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="例如：100G 线路侧调试板"
                    className="w-full min-h-[44px] sm:min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                  />
                </div>
              </div>
            </>
          )}

          {/* Batch 17-Slot Chassis Mode */}
          {entryMode === 'batch' && !editingDevice && (
            <div className="space-y-3 pt-1">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1">
                <div>
                  <h3 className="text-xs font-semibold text-slate-800">
                    全套 17 个预置槽位配置（保存时将按「IP + 槽位ID」自动新增或覆盖更新）
                  </h3>
                  {memory.moduleType.length > 0 && (
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      单板类型输入框支持从历史记忆中联想选择
                    </p>
                  )}
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={includeEmptySlots}
                    onChange={(e) => setIncludeEmptySlots(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                  />
                  <span>空槽位也一并生成记录（记为「空槽位」）</span>
                </label>
              </div>

              <datalist id="batch-module-type-memory">
                {memory.moduleType.map((item) => (
                  <option key={item.value} value={item.value} />
                ))}
              </datalist>

              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <div className="grid grid-cols-[76px_1fr_1fr] bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600 px-3 py-2">
                  <span>槽位ID</span>
                  <span>单板类型 (module-type)</span>
                  <span className="pl-2">备注（选填）</span>
                </div>
                <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                  {batchSlots.map((item, idx) => (
                    <div
                      key={item.slotId}
                      className="grid grid-cols-[76px_1fr_1fr] items-center gap-2 px-3 py-2 bg-white hover:bg-slate-50/70"
                    >
                      <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                        {item.slotId}
                      </span>
                      <input
                        type="text"
                        list="batch-module-type-memory"
                        value={item.moduleType}
                        onChange={(e) => {
                          const val = e.target.value;
                          setBatchSlots((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, moduleType: val } : row))
                          );
                        }}
                        placeholder="如 TN18LSC"
                        className="min-h-[38px] rounded-md border border-slate-200 bg-white px-2.5 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={item.notes}
                        onChange={(e) => {
                          const val = e.target.value;
                          setBatchSlots((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, notes: val } : row))
                          );
                        }}
                        placeholder="槽位说明"
                        className="min-h-[38px] rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {errorMsg}
            </div>
          )}
        </form>

        {/* Footer */}
        <div className="px-5 py-3.5 sm:px-6 sm:py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-3 shrink-0 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            取消
          </button>
          <button
            type="submit"
            form="device-entry-form"
            className="min-h-[44px] sm:min-h-[40px] px-5 py-2 rounded-lg bg-blue-700 text-sm font-semibold text-white hover:bg-blue-800 active:scale-[0.99] transition-all cursor-pointer"
          >
            {editingDevice
              ? '保存修改'
              : entryMode === 'batch'
              ? `保存整机框 (${includeEmptySlots ? PRESET_SLOT_IDS.length : filledBatchCount} 槽位)`
              : '保存并记忆'}
          </button>
        </div>
      </div>
    </div>
  );
};
