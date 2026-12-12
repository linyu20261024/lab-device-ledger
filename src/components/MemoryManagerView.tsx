import React, { useState } from 'react';
import { History, Plus, RefreshCw, Trash2 } from 'lucide-react';
import {
  MemoryFieldKey,
  PRESET_SLOT_IDS,
  SmartMemoryStore,
} from '../types/device';

interface MemoryManagerViewProps {
  memory: SmartMemoryStore;
  onRemoveValue: (field: MemoryFieldKey, value: string) => void;
  onRemoveProfile: (key: string) => void;
  onClearField: (field: MemoryFieldKey | 'profiles') => void;
  onSyncFromRecords: () => void;
  onAddManualMemory: (field: MemoryFieldKey, value: string) => void;
}

const FIELD_META: Array<{ key: MemoryFieldKey; label: string; mono?: boolean; placeholder: string }> = [
  { key: 'alias', label: '设备别名记忆', placeholder: '添加常用设备别名' },
  { key: 'ip', label: '设备IP记忆', mono: true, placeholder: '添加常用设备IP' },
  { key: 'username', label: '登录用户名记忆', mono: true, placeholder: '添加常用用户名' },
  { key: 'password', label: '登录密码记忆', mono: true, placeholder: '添加常用密码' },
  { key: 'rackLocation', label: '机架位置（机架/槽位）记忆', placeholder: '添加常用机架位置（如 A03机柜-U12）' },
  { key: 'moduleType', label: '单板类型 (module-type)', mono: true, placeholder: '添加常用单板型号' },
  { key: 'slotId', label: '自定义槽位ID记忆', mono: true, placeholder: '添加额外槽位ID' },
];

export const MemoryManagerView: React.FC<MemoryManagerViewProps> = ({
  memory,
  onRemoveValue,
  onRemoveProfile,
  onClearField,
  onSyncFromRecords,
  onAddManualMemory,
}) => {
  const [drafts, setDrafts] = useState<Partial<Record<MemoryFieldKey, string>>>({});

  const handleAdd = (field: MemoryFieldKey) => {
    const val = (drafts[field] || '').trim();
    if (!val) return;
    onAddManualMemory(field, val);
    setDrafts((prev) => ({ ...prev, [field]: '' }));
  };

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">输入记忆库与预置槽位管理</h2>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            每次新增、修改或导入 Excel 时，所有字段均会自动沉淀至此记忆库；您可以随时补充常用项或清理误输入的旧记录。
          </p>
        </div>

        <button
          type="button"
          onClick={onSyncFromRecords}
          className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>从当前台账同步记忆</span>
        </button>
      </div>

      {/* Preset Slots Overview */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            系统预置槽位 ID（{PRESET_SLOT_IDS.length} 个固定内置）
          </h3>
          <span className="text-xs text-slate-500">录入表单中可直接一键点选</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {PRESET_SLOT_IDS.map((slot) => (
            <span
              key={slot}
              className="px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 font-mono text-xs text-slate-700 tabular-nums"
            >
              {slot}
            </span>
          ))}
        </div>
      </div>

      {/* Remembered Device Profiles */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-blue-700" />
            <h3 className="text-sm font-semibold text-slate-900">
              历史设备组合（IP + 别名 + 凭据，{memory.profiles.length} 组）
            </h3>
          </div>
          {memory.profiles.length > 0 && (
            <button
              type="button"
              onClick={() => onClearField('profiles')}
              className="text-xs text-red-600 hover:text-red-700 font-medium cursor-pointer"
            >
              清空组合
            </button>
          )}
        </div>

        {memory.profiles.length === 0 ? (
          <p className="text-xs text-slate-400 py-2">
            暂无设备组合记忆，录入第一条设备记录后会自动生成。
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {memory.profiles.map((profile) => (
              <div
                key={profile.key}
                className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border border-slate-200 bg-slate-50/50"
              >
                <div className="min-w-0">
                  <div className="font-mono text-xs font-semibold text-slate-900 truncate">
                    {profile.ip}
                  </div>
                  <div className="text-xs text-slate-500 truncate mt-0.5">
                    {profile.alias || '未命名'} · 账号 {profile.username || '-'}
                    {profile.rackLocation ? ` · 机架 ${profile.rackLocation}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveProfile(profile.key)}
                  title="删除该组合"
                  className="p-1.5 text-slate-400 hover:text-red-600 rounded cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Individual Field Memories */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {FIELD_META.map((meta) => {
          const items = memory[meta.key];
          return (
            <div key={meta.key} className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  {meta.label}（{items.length}）
                </h3>
                {items.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onClearField(meta.key)}
                    className="text-xs text-red-600 hover:text-red-700 font-medium cursor-pointer"
                  >
                    清空
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={drafts[meta.key] || ''}
                  onChange={(e) =>
                    setDrafts((prev) => ({ ...prev, [meta.key]: e.target.value }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAdd(meta.key);
                    }
                  }}
                  placeholder={meta.placeholder}
                  className={`flex-1 min-h-[38px] rounded-lg border border-slate-300 px-3 text-xs text-slate-900 focus:border-blue-600 focus:outline-none ${
                    meta.mono ? 'font-mono' : ''
                  }`}
                />
                <button
                  type="button"
                  onClick={() => handleAdd(meta.key)}
                  className="min-h-[38px] px-3 rounded-lg border border-slate-300 bg-slate-50 text-xs font-medium text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>添加</span>
                </button>
              </div>

              {items.length === 0 ? (
                <p className="text-xs text-slate-400 py-1">暂无记忆项</p>
              ) : (
                <div className="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto pt-1">
                  {items.map((item) => (
                    <div
                      key={item.value}
                      className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-md border border-slate-200 bg-slate-50 text-xs text-slate-800"
                    >
                      <span className={meta.mono ? 'font-mono' : ''}>
                        {meta.key === 'password'
                          ? `${item.value.slice(0, 1)}••••${item.value.slice(-1)}`
                          : item.value}
                      </span>
                      <span className="text-[10px] text-slate-400 tabular-nums">
                        ×{item.count}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveValue(meta.key, item.value)}
                        aria-label={`删除 ${item.value}`}
                        className="p-0.5 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
