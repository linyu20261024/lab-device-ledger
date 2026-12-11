import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, History, Info, Sparkles, X } from 'lucide-react';
import {
  DeviceFormValues,
  DeviceProfilePreset,
  DeviceRecord,
  MemoryFieldKey,
  PRESET_SLOT_IDS,
  SmartMemoryStore,
} from '../types/device';
import { SmartMemoryInput } from './SmartMemoryInput';

interface DeviceFormModalProps {
  isOpen: boolean;
  editingDevice: DeviceRecord | null;
  prefill?: Partial<DeviceFormValues> | null;
  existingDevices: DeviceRecord[];
  memory: SmartMemoryStore;
  onClose: () => void;
  onSave: (values: DeviceFormValues, editingId?: string) => void;
  onSwitchToEdit: (device: DeviceRecord) => void;
  onRemoveMemoryValue: (field: MemoryFieldKey, value: string) => void;
}

const DEFAULT_FORM: DeviceFormValues = {
  alias: '',
  ip: '',
  username: '',
  password: '',
  slotId: '',
  moduleType: '',
  notes: '',
};

export const DeviceFormModal: React.FC<DeviceFormModalProps> = ({
  isOpen,
  editingDevice,
  prefill,
  existingDevices,
  memory,
  onClose,
  onSave,
  onSwitchToEdit,
  onRemoveMemoryValue,
}) => {
  const [form, setForm] = useState<DeviceFormValues>(DEFAULT_FORM);
  const [errorMsg, setErrorMsg] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    if (editingDevice) {
      setForm({
        alias: editingDevice.alias,
        ip: editingDevice.ip,
        username: editingDevice.username,
        password: editingDevice.password,
        slotId: editingDevice.slotId,
        moduleType: editingDevice.moduleType,
        notes: editingDevice.notes || '',
      });
    } else {
      setForm({
        ...DEFAULT_FORM,
        ...prefill,
      });
    }
  }, [isOpen, editingDevice, prefill]);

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

  const applyProfilePreset = (preset: DeviceProfilePreset) => {
    setForm((prev) => ({
      ...prev,
      alias: preset.alias || prev.alias,
      ip: preset.ip,
      username: preset.username || prev.username,
      password: preset.password || prev.password,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ip = form.ip.trim();
    const slotId = form.slotId.trim();
    const moduleType = form.moduleType.trim();

    if (!ip) {
      setErrorMsg('请输入设备IP地址。');
      return;
    }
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
        slotId,
        moduleType,
        notes: form.notes?.trim() || '',
      },
      editingDevice?.id
    );
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="device-modal-title"
    >
      <div className="w-full sm:max-w-2xl max-h-[92dvh] flex flex-col bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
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
              所有输入字段会自动记忆，下次录入可直接点击选择或修改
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

        {/* Scrollable Form Body */}
        <form id="device-entry-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5 space-y-5">
          {/* Quick-fill from remembered device profiles */}
          {!editingDevice && memory.profiles.length > 0 && (
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <History className="w-3.5 h-3.5 text-blue-700" />
                  <span>历史设备一键带入（自动填充别名 / IP / 账号 / 密码）</span>
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {memory.profiles.slice(0, 6).map((preset) => {
                  const isActive = form.ip.trim() === preset.ip && form.alias.trim() === preset.alias;
                  return (
                    <button
                      key={preset.key}
                      type="button"
                      onClick={() => applyProfilePreset(preset)}
                      className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                        isActive
                          ? 'border-blue-600 bg-blue-50 text-blue-900 font-medium'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:text-slate-900'
                      }`}
                    >
                      <span className="font-mono font-medium">{preset.ip}</span>
                      {preset.alias && (
                        <span className="ml-1.5 text-slate-500">· {preset.alias}</span>
                      )}
                    </button>
                  );
                })}
              </div>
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
              onChange={(val) => setForm((p) => ({ ...p, ip: val }))}
              suggestions={memory.ip}
              onRemoveMemory={(val) => onRemoveMemoryValue('ip', val)}
              placeholder="例如：192.168.10.11"
              required
              mono
            />
          </div>

          {/* IP Uniqueness / Multi-slot feedback */}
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
                    该 IP 已有 {sameIpRecords.length} 条其他槽位记录（已占用槽位：
                    <span className="font-mono text-slate-800">
                      {Array.from(occupiedSlotsForIp).join('、')}
                    </span>
                    ）。
                  </span>
                </div>
              )}
            </div>
          )}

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

          {/* Slot ID with preset quick-pick grid + custom input */}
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
                  <span>预置槽位快速点选</span>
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

          {/* Module Type + Notes */}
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
            {editingDevice ? '保存修改' : '保存并记忆'}
          </button>
        </div>
      </div>
    </div>
  );
};
