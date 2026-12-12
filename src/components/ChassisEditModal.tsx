import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Server, X } from 'lucide-react';
import { DeviceRecord, MemoryFieldKey, SmartMemoryStore } from '../types/device';
import { SmartMemoryInput } from './SmartMemoryInput';

interface ChassisEditModalProps {
  isOpen: boolean;
  targetIp: string | null;
  devices: DeviceRecord[];
  memory: SmartMemoryStore;
  onClose: () => void;
  onConfirmUpdate: (
    originalIp: string,
    nextValues: {
      alias: string;
      ip: string;
      username: string;
      password: string;
      rackLocation: string;
    }
  ) => void;
  onRemoveMemoryValue: (field: MemoryFieldKey, value: string) => void;
}

export const ChassisEditModal: React.FC<ChassisEditModalProps> = ({
  isOpen,
  targetIp,
  devices,
  memory,
  onClose,
  onConfirmUpdate,
  onRemoveMemoryValue,
}) => {
  const [alias, setAlias] = useState('');
  const [ip, setIp] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rackLocation, setRackLocation] = useState('');
  const [confirmMerge, setConfirmMerge] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const sourceRecords = useMemo(() => {
    if (!targetIp) return [];
    const trimmed = targetIp.trim();
    return devices
      .filter((d) => d.ip.trim() === trimmed)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [devices, targetIp]);

  useEffect(() => {
    if (!isOpen || !targetIp) return;
    setErrorMsg('');
    setConfirmMerge(false);
    const latest = sourceRecords[0];
    const firstAlias = sourceRecords.find((d) => d.alias.trim())?.alias.trim() || '';
    const firstUser = sourceRecords.find((d) => d.username.trim())?.username.trim() || '';
    const firstPwd = sourceRecords.find((d) => d.password)?.password || '';
    const firstRack = sourceRecords.find((d) => d.rackLocation?.trim())?.rackLocation?.trim() || '';

    setAlias(latest?.alias.trim() || firstAlias);
    setIp(targetIp.trim());
    setUsername(latest?.username.trim() || firstUser);
    setPassword(latest?.password || firstPwd);
    setRackLocation(latest?.rackLocation?.trim() || firstRack);
  }, [isOpen, targetIp, sourceRecords]);

  const targetCollisionRecords = useMemo(() => {
    if (!targetIp) return [];
    const nextIp = ip.trim();
    if (!nextIp || nextIp === targetIp.trim()) return [];
    return devices.filter((d) => d.ip.trim() === nextIp);
  }, [devices, ip, targetIp]);

  const hasIpCollision = targetCollisionRecords.length > 0;

  useEffect(() => {
    setConfirmMerge(false);
  }, [ip]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetIp) return;
    const nextIp = ip.trim();
    if (!nextIp) {
      setErrorMsg('请输入设备IP地址。');
      return;
    }
    if (hasIpCollision && !confirmMerge) {
      setErrorMsg(`目标 IP ${nextIp} 已存在记录，请先勾选下方合并确认选项。`);
      return;
    }
    onConfirmUpdate(targetIp, {
      alias: alias.trim(),
      ip: nextIp,
      username: username.trim(),
      password,
      rackLocation: rackLocation.trim(),
    });
  };

  if (!isOpen || !targetIp) return null;

  const configuredBoards = sourceRecords.filter(
    (d) => d.moduleType && d.moduleType !== '空槽位'
  ).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="chassis-edit-title"
    >
      <div className="w-full sm:max-w-xl max-h-[90dvh] flex flex-col bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center">
          <div className="w-10 h-1 rounded-full bg-slate-300" />
        </div>

        {/* Header */}
        <div className="px-5 py-3.5 sm:px-6 sm:py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 id="chassis-edit-title" className="text-base sm:text-lg font-bold text-slate-900">
              修改整框设备共用信息
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums truncate">
              原 IP <span className="font-mono text-slate-700">{targetIp}</span> · 将一次同步更新{' '}
              <span className="font-semibold text-blue-700">{sourceRecords.length}</span> 条槽位记录
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭弹窗"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form
          id="chassis-bulk-edit-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5 space-y-4"
        >
          {/* Affected Chassis Summary */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
              <Server className="w-4 h-4" />
            </div>
            <div className="min-w-0 text-xs text-slate-600 space-y-1">
              <div className="font-medium text-slate-800 tabular-nums">
                该机框共包含 {sourceRecords.length} 个槽位（其中已配单板 {configuredBoards} 块）
              </div>
              <div className="font-mono text-[11px] text-slate-500 leading-relaxed break-all">
                槽位：{sourceRecords.map((r) => r.slotId).join('、')}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SmartMemoryInput
              id="chassis-edit-alias"
              label="设备别名（全框同步）"
              value={alias}
              onChange={setAlias}
              suggestions={memory.alias}
              onRemoveMemory={(val) => onRemoveMemoryValue('alias', val)}
              placeholder="例如：核心波分机框-A01"
            />

            <SmartMemoryInput
              id="chassis-edit-ip"
              label="设备IP（支持直接变更整框IP）"
              value={ip}
              onChange={setIp}
              suggestions={memory.ip}
              onRemoveMemory={(val) => onRemoveMemoryValue('ip', val)}
              placeholder="例如：192.168.10.11"
              required
              mono
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SmartMemoryInput
              id="chassis-edit-username"
              label="登录用户名（全框同步）"
              value={username}
              onChange={setUsername}
              suggestions={memory.username}
              onRemoveMemory={(val) => onRemoveMemoryValue('username', val)}
              placeholder="例如：admin / root"
              mono
            />

            <SmartMemoryInput
              id="chassis-edit-password"
              label="登录密码（全框同步）"
              value={password}
              onChange={setPassword}
              suggestions={memory.password}
              onRemoveMemory={(val) => onRemoveMemoryValue('password', val)}
              placeholder="输入或选择历史密码"
              isPassword
              mono
            />
          </div>

          <SmartMemoryInput
            id="chassis-edit-rack-location"
            label="机架位置（机架/槽位，全框同步，选填）"
            value={rackLocation}
            onChange={setRackLocation}
            suggestions={memory.rackLocation}
            onRemoveMemory={(val) => onRemoveMemoryValue('rackLocation', val)}
            placeholder="可先留空，后续补充（如 A03机柜-U12）"
          />

          {hasIpCollision && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 space-y-2.5 text-xs text-amber-900">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span className="leading-relaxed">
                  目标 IP <span className="font-mono font-semibold">{ip.trim()}</span> 当前已存在{' '}
                  <span className="font-semibold">{targetCollisionRecords.length}</span>{' '}
                  条槽位记录。保存后将把原机框槽位合并至该 IP，并统一更新为上述别名与账号密码（同槽位优先保留非空单板）。
                </span>
              </div>
              <label className="inline-flex items-center gap-2 font-medium text-amber-950 cursor-pointer select-none pl-6">
                <input
                  type="checkbox"
                  checked={confirmMerge}
                  onChange={(e) => setConfirmMerge(e.target.checked)}
                  className="w-4 h-4 rounded border-amber-400 text-amber-700 focus:ring-amber-600"
                />
                <span>确认合并到目标 IP {ip.trim()}</span>
              </label>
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
            form="chassis-bulk-edit-form"
            className="min-h-[44px] sm:min-h-[40px] px-5 py-2 rounded-lg bg-blue-700 text-sm font-semibold text-white hover:bg-blue-800 active:scale-[0.99] transition-all cursor-pointer"
          >
            保存并同步全框 ({sourceRecords.length} 条)
          </button>
        </div>
      </div>
    </div>
  );
};
