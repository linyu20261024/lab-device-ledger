import React, { useState } from 'react';
import {
  ArrowUpDown,
  Check,
  Copy,
  CopyPlus,
  Eye,
  EyeOff,
  Pencil,
  ServerCog,
  Trash2,
} from 'lucide-react';
import { DeviceRecord } from '../types/device';

export type SortField = 'alias' | 'ip' | 'rackLocation' | 'slotId' | 'moduleType' | 'updatedAt';
export type SortDirection = 'asc' | 'desc';

interface DeviceTableAndCardsProps {
  devices: DeviceRecord[];
  sortField: SortField;
  sortDirection: SortDirection;
  onSort: (field: SortField) => void;
  onEdit: (device: DeviceRecord) => void;
  onEditChassis: (ip: string) => void;
  onCloneSlot: (device: DeviceRecord) => void;
  onDelete: (device: DeviceRecord) => void;
  onCopyText: (text: string, label: string) => void;
}

export const DeviceTableAndCards: React.FC<DeviceTableAndCardsProps> = ({
  devices,
  sortField,
  sortDirection,
  onSort,
  onEdit,
  onEditChassis,
  onCloneSlot,
  onDelete,
  onCopyText,
}) => {
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopy = (text: string, label: string, key: string) => {
    onCopyText(text, label);
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((curr) => (curr === key ? null : curr));
    }, 1500);
  };

  const renderSortHeader = (field: SortField, label: string) => {
    const isActive = sortField === field;
    return (
      <button
        type="button"
        onClick={() => onSort(field)}
        className={`inline-flex items-center gap-1.5 text-left text-xs font-semibold tracking-tight whitespace-nowrap cursor-pointer transition-colors ${
          isActive ? 'text-blue-700' : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        <span>{label}</span>
        <ArrowUpDown className={`w-3.5 h-3.5 ${isActive ? 'text-blue-700' : 'text-slate-400'}`} />
        {isActive && (
          <span className="text-[10px] font-normal text-blue-600">
            {sortDirection === 'asc' ? '↑' : '↓'}
          </span>
        )}
      </button>
    );
  };

  const formatTime = (ts: number) =>
    new Date(ts).toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });

  return (
    <>
      {/* Desktop High-Density Table */}
      <div className="hidden md:block rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80">
                <th className="py-3 px-4">{renderSortHeader('alias', '设备别名')}</th>
                <th className="py-3 px-4">{renderSortHeader('ip', '设备IP')}</th>
                <th className="py-3 px-4">{renderSortHeader('rackLocation', '机架位置')}</th>
                <th className="py-3 px-4">{renderSortHeader('slotId', '槽位ID')}</th>
                <th className="py-3 px-4">{renderSortHeader('moduleType', '单板类型 (module-type)')}</th>
                <th className="py-3 px-4 text-xs font-semibold text-slate-600 whitespace-nowrap">
                  登录凭据（账号 / 密码）
                </th>
                <th className="py-3 px-4">{renderSortHeader('updatedAt', '备注 / 更新')}</th>
                <th className="py-3 px-4 text-right text-xs font-semibold text-slate-600 whitespace-nowrap">
                  操作
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {devices.map((device) => {
                const isRevealed = Boolean(revealedIds[device.id]);
                const ipCopyKey = `ip-${device.id}`;
                const pwdCopyKey = `pwd-${device.id}`;

                return (
                  <tr
                    key={device.id}
                    className="hover:bg-slate-50/90 transition-colors group"
                  >
                    <td className="py-3 px-4 align-middle">
                      <div className="font-medium text-slate-900 max-w-[200px] truncate" title={device.alias}>
                        {device.alias || <span className="text-slate-400 font-normal">未命名设备</span>}
                      </div>
                    </td>

                    <td className="py-3 px-4 align-middle">
                      <div className="inline-flex items-center gap-1.5 font-mono text-xs sm:text-sm text-slate-900 tabular-nums">
                        <span>{device.ip}</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(device.ip, '设备IP', ipCopyKey)}
                          title="复制设备IP"
                          className="p-1 text-slate-400 hover:text-blue-700 rounded transition-colors cursor-pointer"
                        >
                          {copiedKey === ipCopyKey ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </td>

                    <td className="py-3 px-4 align-middle">
                      <div
                        className="text-xs sm:text-sm text-slate-700 max-w-[160px] truncate"
                        title={device.rackLocation || ''}
                      >
                        {device.rackLocation || <span className="text-slate-400">-</span>}
                      </div>
                    </td>

                    <td className="py-3 px-4 align-middle">
                      <span className="font-mono text-sm font-semibold text-blue-700 tabular-nums">
                        {device.slotId}
                      </span>
                    </td>

                    <td className="py-3 px-4 align-middle">
                      <span className="font-mono text-xs sm:text-sm font-medium text-slate-800">
                        {device.moduleType}
                      </span>
                    </td>

                    <td className="py-3 px-4 align-middle">
                      <div className="flex items-center gap-2 font-mono text-xs text-slate-700">
                        <span className="text-slate-900 font-medium">
                          {device.username || '-'}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">/</span>
                        <span className="text-slate-600 tabular-nums">
                          {device.password
                            ? isRevealed
                              ? device.password
                              : '••••••••'
                            : '-'}
                        </span>
                        {device.password && (
                          <div className="inline-flex items-center gap-0.5 ml-1">
                            <button
                              type="button"
                              onClick={() => toggleReveal(device.id)}
                              title={isRevealed ? '隐藏密码' : '显示密码'}
                              className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                            >
                              {isRevealed ? (
                                <EyeOff className="w-3.5 h-3.5" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopy(device.password, '登录密码', pwdCopyKey)}
                              title="复制密码"
                              className="p-1 text-slate-400 hover:text-blue-700 rounded cursor-pointer"
                            >
                              {copiedKey === pwdCopyKey ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-4 align-middle">
                      <div className="max-w-[200px]">
                        {device.notes && (
                          <p className="text-xs text-slate-600 truncate" title={device.notes}>
                            {device.notes}
                          </p>
                        )}
                        <p className="text-[11px] text-slate-400 tabular-nums">
                          {formatTime(device.updatedAt)}
                        </p>
                      </div>
                    </td>

                    <td className="py-3 px-4 align-middle text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onEditChassis(device.ip)}
                          title="按该IP一次修改整框别名/IP/账号密码"
                          className="p-2 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <ServerCog className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onCloneSlot(device)}
                          title="沿用该设备IP与凭据新增槽位"
                          className="p-2 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <CopyPlus className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEdit(device)}
                          title="编辑当前槽位记录"
                          className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(device)}
                          title="删除记录"
                          className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Touch-First Cards */}
      <div className="md:hidden space-y-3">
        {devices.map((device) => {
          const isRevealed = Boolean(revealedIds[device.id]);
          const ipCopyKey = `m-ip-${device.id}`;
          const pwdCopyKey = `m-pwd-${device.id}`;

          return (
            <div
              key={device.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-slate-900 truncate">
                    {device.alias || '未命名设备'}
                  </h3>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-blue-700 tabular-nums">
                      槽位 {device.slotId}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-slate-800 font-medium">
                      {device.moduleType}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopy(device.ip, '设备IP', ipCopyKey)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs font-medium text-slate-900 tabular-nums shrink-0 active:scale-[0.98] transition-transform"
                >
                  <span>{device.ip}</span>
                  {copiedKey === ipCopyKey ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-slate-400" />
                  )}
                </button>
              </div>

              <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                <div className="min-w-0 font-mono text-xs text-slate-700 space-y-0.5">
                  <div className="truncate font-sans">
                    <span className="text-slate-400 mr-1.5">机架:</span>
                    <span className="text-slate-800">{device.rackLocation || '-'}</span>
                  </div>
                  <div className="truncate">
                    <span className="text-slate-400 font-sans mr-1.5">账号:</span>
                    <span className="text-slate-900 font-medium">{device.username || '-'}</span>
                  </div>
                  <div className="truncate">
                    <span className="text-slate-400 font-sans mr-1.5">密码:</span>
                    <span className="text-slate-800">
                      {device.password ? (isRevealed ? device.password : '••••••••') : '-'}
                    </span>
                  </div>
                </div>

                {device.password && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleReveal(device.id)}
                      aria-label={isRevealed ? '隐藏密码' : '显示密码'}
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                    >
                      {isRevealed ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(device.password, '登录密码', pwdCopyKey)}
                      aria-label="复制密码"
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                    >
                      {copiedKey === pwdCopyKey ? (
                        <Check className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                )}
              </div>

              {device.notes && (
                <p className="text-xs text-slate-500 leading-relaxed">{device.notes}</p>
              )}

              <div className="pt-2 border-t border-slate-100 grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => onEditChassis(device.ip)}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1 rounded-xl bg-blue-50/70 text-xs font-medium text-blue-800 hover:bg-blue-100 active:scale-[0.98]"
                >
                  <ServerCog className="w-3.5 h-3.5" />
                  <span>改整框</span>
                </button>
                <button
                  type="button"
                  onClick={() => onCloneSlot(device)}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1 rounded-xl bg-slate-50 text-xs font-medium text-slate-700 hover:bg-slate-100 active:scale-[0.98]"
                >
                  <CopyPlus className="w-3.5 h-3.5" />
                  <span>加槽位</span>
                </button>
                <button
                  type="button"
                  onClick={() => onEdit(device)}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1 rounded-xl bg-slate-50 text-xs font-medium text-slate-700 hover:bg-slate-100 active:scale-[0.98]"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>编辑</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(device)}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1 rounded-xl bg-slate-50 text-xs font-medium text-red-600 hover:bg-red-50 active:scale-[0.98]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>删除</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
};
