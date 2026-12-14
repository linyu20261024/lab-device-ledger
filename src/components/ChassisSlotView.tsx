import React, { useMemo } from 'react';
import { Copy, Layers, Plus, RotateCcw, Server, ServerCog } from 'lucide-react';
import { DeviceFormValues, DeviceRecord, PRESET_SLOT_IDS } from '../types/device';

interface ChassisSlotViewProps {
  allDevices: DeviceRecord[];
  filteredDevices: DeviceRecord[];
  hasExplicitSlotOrModuleFilter: boolean;
  hasAnyFilter: boolean;
  onResetFilters: () => void;
  onEditDevice: (device: DeviceRecord) => void;
  onEditChassis: (ip: string) => void;
  onAddSlotOnChassis: (prefill: Partial<DeviceFormValues>) => void;
  onBatchEditChassis: (prefill: Partial<DeviceFormValues>) => void;
  onCopyText: (text: string, label: string) => void;
}

interface ChassisGroup {
  ip: string;
  aliases: string[];
  username: string;
  password: string;
  rackLocation: string;
  slotMap: Map<string, DeviceRecord[]>;
  allSlots: string[];
  totalConfiguredBoards: number;
  totalRecordCount: number;
  matchedCount: number;
}

export const ChassisSlotView: React.FC<ChassisSlotViewProps> = ({
  allDevices,
  filteredDevices,
  hasExplicitSlotOrModuleFilter,
  hasAnyFilter,
  onResetFilters,
  onEditDevice,
  onEditChassis,
  onAddSlotOnChassis,
  onBatchEditChassis,
  onCopyText,
}) => {
  const matchedIds = useMemo(
    () => new Set(filteredDevices.map((d) => d.id)),
    [filteredDevices]
  );

  const groups = useMemo<ChassisGroup[]>(() => {
    const matchedIpSet = new Set(
      filteredDevices.map((d) => d.ip.trim()).filter(Boolean)
    );
    if (matchedIpSet.size === 0) return [];

    // Group full device records by IP so each chassis always displays all its configured boards
    const byIp = new Map<string, DeviceRecord[]>();
    for (const dev of allDevices) {
      const key = dev.ip.trim();
      if (!matchedIpSet.has(key)) continue;
      const existing = byIp.get(key) || [];
      existing.push(dev);
      byIp.set(key, existing);
    }

    const result: ChassisGroup[] = [];
    for (const [ip, list] of byIp.entries()) {
      const aliases = Array.from(
        new Set(list.map((d) => d.alias.trim()).filter(Boolean))
      );
      const sortedByTime = [...list].sort((a, b) => b.updatedAt - a.updatedAt);
      const latest = sortedByTime[0];

      const slotMap = new Map<string, DeviceRecord[]>();
      const extraSlots: string[] = [];
      let totalConfiguredBoards = 0;
      let matchedCount = 0;

      for (const dev of list) {
        if (matchedIds.has(dev.id)) {
          matchedCount++;
        }
        const s = dev.slotId.trim();
        const curr = slotMap.get(s) || [];
        curr.push(dev);
        slotMap.set(s, curr);
        if (dev.moduleType && dev.moduleType !== '空槽位') {
          totalConfiguredBoards++;
        }
        if (
          !PRESET_SLOT_IDS.includes(s as (typeof PRESET_SLOT_IDS)[number]) &&
          !extraSlots.includes(s)
        ) {
          extraSlots.push(s);
        }
      }

      const firstRack =
        sortedByTime.find((d) => d.rackLocation?.trim())?.rackLocation?.trim() || '';

      result.push({
        ip,
        aliases,
        username: latest?.username || '',
        password: latest?.password || '',
        rackLocation: latest?.rackLocation?.trim() || firstRack,
        slotMap,
        allSlots: [...PRESET_SLOT_IDS, ...extraSlots],
        totalConfiguredBoards,
        totalRecordCount: list.length,
        matchedCount,
      });
    }

    return result.sort((a, b) => a.ip.localeCompare(b.ip, undefined, { numeric: true }));
  }, [allDevices, filteredDevices, matchedIds]);

  if (groups.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center space-y-3">
        <p className="text-sm font-medium text-slate-700">
          {allDevices.length === 0
            ? '尚未录入任何机框设备，请先新增设备或从 Excel 导入。'
            : '当前筛选条件下没有可展示的机框槽位。'}
        </p>
        {allDevices.length > 0 && hasAnyFilter && (
          <button
            type="button"
            onClick={onResetFilters}
            className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>重置筛选条件</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {groups.map((group) => {
        const showSlotHighlight =
          hasExplicitSlotOrModuleFilter ||
          (hasAnyFilter && group.matchedCount < group.totalRecordCount);

        return (
          <section
            key={group.ip}
            className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                  <Server className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <h3 className="text-base font-semibold text-slate-900 truncate">
                      {group.aliases.length > 0 ? group.aliases.join(' / ') : '未命名设备'}
                    </h3>
                    <span className="text-xs text-slate-400" aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => onCopyText(group.ip, '设备IP')}
                      className="inline-flex items-center gap-1 font-mono text-sm font-semibold text-blue-700 hover:text-blue-800 tabular-nums cursor-pointer"
                    >
                      <span>{group.ip}</span>
                      <Copy className="w-3 h-3" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {showSlotHighlight && (
                      <>
                        <span className="font-semibold text-blue-700">
                          命中 {group.matchedCount} 槽位
                        </span>
                        <span> · </span>
                      </>
                    )}
                    {showSlotHighlight ? '全框已配单板' : '已配单板'}{' '}
                    {group.totalConfiguredBoards} 块 · 机架位置{' '}
                    {group.rackLocation || '未填写'} · 登录账号 {group.username || '未设置'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onEditChassis(group.ip)}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ServerCog className="w-3.5 h-3.5 text-blue-700" />
                  <span>修改整框信息</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onBatchEditChassis({
                      alias: group.aliases[0] || '',
                      ip: group.ip,
                      username: group.username,
                      password: group.password,
                      rackLocation: group.rackLocation,
                    })
                  }
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg border border-blue-200 bg-blue-50 text-xs font-semibold text-blue-800 hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>批量配置 17 槽位</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onAddSlotOnChassis({
                      alias: group.aliases[0] || '',
                      ip: group.ip,
                      username: group.username,
                      password: group.password,
                      rackLocation: group.rackLocation,
                    })
                  }
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>单槽位录入</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-9 gap-2.5">
              {group.allSlots.map((slot) => {
                const occupied = group.slotMap.get(slot);
                if (occupied && occupied.length > 0) {
                  const matchedInSlot = occupied.filter((d) => matchedIds.has(d.id));
                  const primary = matchedInSlot[0] || occupied[0];
                  const isEmptyPlaceholder = primary.moduleType === '空槽位';
                  const isMatchedSlot = showSlotHighlight && matchedInSlot.length > 0;

                  const cardClasses = isMatchedSlot
                    ? 'border-blue-600 ring-2 ring-blue-600/20 bg-blue-50/90 hover:bg-blue-50'
                    : isEmptyPlaceholder
                    ? 'border-slate-200 bg-slate-50 hover:border-blue-300'
                    : showSlotHighlight
                    ? 'border-slate-300 bg-white hover:border-blue-400'
                    : 'border-blue-200 bg-blue-50/50 hover:bg-blue-50';

                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => onEditDevice(primary)}
                      className={`min-h-[68px] p-2.5 rounded-lg border text-left flex flex-col justify-between transition-colors cursor-pointer ${cardClasses}`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`font-mono text-xs font-semibold tabular-nums ${
                            isMatchedSlot
                              ? 'text-blue-800'
                              : isEmptyPlaceholder
                              ? 'text-slate-500'
                              : showSlotHighlight
                              ? 'text-slate-700'
                              : 'text-blue-700'
                          }`}
                        >
                          {slot}
                        </span>
                        {isMatchedSlot ? (
                          <span className="text-[10px] font-semibold text-blue-700">命中</span>
                        ) : (
                          occupied.length > 1 && (
                            <span className="text-[10px] font-medium text-amber-700 tabular-nums">
                              {occupied.length}条
                            </span>
                          )
                        )}
                      </div>
                      <span
                        className={`font-mono text-xs font-medium truncate mt-1 ${
                          isEmptyPlaceholder
                            ? 'text-slate-400 font-sans'
                            : isMatchedSlot
                            ? 'text-blue-950 font-semibold'
                            : 'text-slate-900'
                        }`}
                        title={primary.moduleType}
                      >
                        {primary.moduleType}
                      </span>
                    </button>
                  );
                }

                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() =>
                      onAddSlotOnChassis({
                        alias: group.aliases[0] || '',
                        ip: group.ip,
                        username: group.username,
                        password: group.password,
                        rackLocation: group.rackLocation,
                        slotId: slot,
                      })
                    }
                    className="min-h-[68px] p-2.5 rounded-lg border border-dashed border-slate-200 bg-slate-50/40 hover:border-blue-300 hover:bg-white text-left flex flex-col justify-between transition-colors group cursor-pointer"
                  >
                    <span className="font-mono text-xs font-medium text-slate-400 group-hover:text-blue-700 tabular-nums">
                      {slot}
                    </span>
                    <span className="text-[11px] text-slate-400 group-hover:text-blue-600">
                      + 录入
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
};
