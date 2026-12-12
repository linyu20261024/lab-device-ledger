import {
  ChassisLookupItem,
  DeviceFormValues,
  DeviceProfilePreset,
  DeviceRecord,
  MemoryFieldKey,
  MemoryItem,
  PRESET_SLOT_IDS,
  SmartMemoryStore,
} from '../types/device';

const DEVICES_STORAGE_KEY = 'lab_device_inventory_records_v1';
const MEMORY_STORAGE_KEY = 'lab_device_smart_memory_v1';

const EMPTY_MEMORY: SmartMemoryStore = {
  alias: [],
  ip: [],
  username: [],
  password: [],
  rackLocation: [],
  slotId: [],
  moduleType: [],
  profiles: [],
};

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `dev_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function loadDevices(): DeviceRecord[] {
  try {
    const raw = localStorage.getItem(DEVICES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is DeviceRecord =>
        item &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.ip === 'string'
    );
  } catch {
    return [];
  }
}

export function saveDevices(devices: DeviceRecord[]): void {
  localStorage.setItem(DEVICES_STORAGE_KEY, JSON.stringify(devices));
}

export function loadMemory(): SmartMemoryStore {
  try {
    const raw = localStorage.getItem(MEMORY_STORAGE_KEY);
    if (!raw) return structuredClone(EMPTY_MEMORY);
    const parsed = JSON.parse(raw);
    return {
      alias: Array.isArray(parsed.alias) ? parsed.alias : [],
      ip: Array.isArray(parsed.ip) ? parsed.ip : [],
      username: Array.isArray(parsed.username) ? parsed.username : [],
      password: Array.isArray(parsed.password) ? parsed.password : [],
      rackLocation: Array.isArray(parsed.rackLocation) ? parsed.rackLocation : [],
      slotId: Array.isArray(parsed.slotId) ? parsed.slotId : [],
      moduleType: Array.isArray(parsed.moduleType) ? parsed.moduleType : [],
      profiles: Array.isArray(parsed.profiles) ? parsed.profiles : [],
    };
  } catch {
    return structuredClone(EMPTY_MEMORY);
  }
}

export function saveMemory(memory: SmartMemoryStore): void {
  localStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(memory));
}

function upsertMemoryList(list: MemoryItem[], rawValue: string, timestamp: number): MemoryItem[] {
  const value = rawValue.trim();
  if (!value) return list;

  const existingIndex = list.findIndex((item) => item.value === value);
  let next: MemoryItem[];
  if (existingIndex >= 0) {
    next = list.map((item, idx) =>
      idx === existingIndex
        ? { ...item, count: item.count + 1, lastUsedAt: timestamp }
        : item
    );
  } else {
    next = [{ value, count: 1, lastUsedAt: timestamp }, ...list];
  }

  return next
    .sort((a, b) => b.lastUsedAt - a.lastUsedAt || b.count - a.count)
    .slice(0, 100);
}

export function recordEntryToMemory(
  memory: SmartMemoryStore,
  entry: DeviceFormValues,
  timestamp = Date.now()
): SmartMemoryStore {
  const next: SmartMemoryStore = {
    alias: upsertMemoryList(memory.alias, entry.alias, timestamp),
    ip: upsertMemoryList(memory.ip, entry.ip, timestamp),
    username: upsertMemoryList(memory.username, entry.username, timestamp),
    password: upsertMemoryList(memory.password, entry.password, timestamp),
    rackLocation: upsertMemoryList(memory.rackLocation, entry.rackLocation || '', timestamp),
    slotId: upsertMemoryList(memory.slotId, entry.slotId, timestamp),
    moduleType: upsertMemoryList(memory.moduleType, entry.moduleType, timestamp),
    profiles: [...memory.profiles],
  };

  const ip = entry.ip.trim();
  const alias = entry.alias.trim();
  if (ip) {
    const profileKey = `${ip}||${alias}`;
    const existingIdx = next.profiles.findIndex((p) => p.key === profileKey);
    const updatedProfile: DeviceProfilePreset = {
      key: profileKey,
      ip,
      alias,
      username: entry.username.trim(),
      password: entry.password,
      rackLocation: (entry.rackLocation || '').trim(),
      count: existingIdx >= 0 ? next.profiles[existingIdx].count + 1 : 1,
      lastUsedAt: timestamp,
    };
    if (existingIdx >= 0) {
      next.profiles[existingIdx] = updatedProfile;
    } else {
      next.profiles.unshift(updatedProfile);
    }
    next.profiles = next.profiles
      .sort((a, b) => b.lastUsedAt - a.lastUsedAt || b.count - a.count)
      .slice(0, 60);
  }

  return next;
}

export function removeMemoryValue(
  memory: SmartMemoryStore,
  field: MemoryFieldKey,
  value: string
): SmartMemoryStore {
  return {
    ...memory,
    [field]: memory[field].filter((item) => item.value !== value),
  };
}

export function removeProfilePreset(
  memory: SmartMemoryStore,
  profileKey: string
): SmartMemoryStore {
  return {
    ...memory,
    profiles: memory.profiles.filter((p) => p.key !== profileKey),
  };
}

export function clearMemoryField(
  memory: SmartMemoryStore,
  field?: MemoryFieldKey | 'profiles'
): SmartMemoryStore {
  if (!field) return structuredClone(EMPTY_MEMORY);
  return {
    ...memory,
    [field]: [],
  };
}

export function syncMemoryFromDevices(
  memory: SmartMemoryStore,
  devices: DeviceRecord[]
): SmartMemoryStore {
  let next = memory;
  for (const dev of devices) {
    next = recordEntryToMemory(
      next,
      {
        alias: dev.alias,
        ip: dev.ip,
        username: dev.username,
        password: dev.password,
        rackLocation: dev.rackLocation || '',
        slotId: dev.slotId,
        moduleType: dev.moduleType,
        notes: dev.notes,
      },
      dev.updatedAt || Date.now()
    );
  }
  return next;
}

export function getAllKnownSlotIds(
  devices: DeviceRecord[],
  memory: SmartMemoryStore
): string[] {
  const set = new Set<string>(PRESET_SLOT_IDS);
  for (const item of memory.slotId) {
    if (item.value.trim()) set.add(item.value.trim());
  }
  for (const dev of devices) {
    if (dev.slotId.trim()) set.add(dev.slotId.trim());
  }
  return Array.from(set);
}

export function buildChassisLookupList(
  devices: DeviceRecord[],
  memory: SmartMemoryStore
): ChassisLookupItem[] {
  const byIp = new Map<string, ChassisLookupItem>();

  // 1. Live ledger records grouped by IP take highest priority for latest credentials/alias
  const grouped = new Map<string, DeviceRecord[]>();
  for (const dev of devices) {
    const ip = dev.ip.trim();
    if (!ip) continue;
    const list = grouped.get(ip) || [];
    list.push(dev);
    grouped.set(ip, list);
  }

  for (const [ip, list] of grouped.entries()) {
    const sorted = [...list].sort((a, b) => b.updatedAt - a.updatedAt);
    const latest = sorted[0];
    const firstAlias = sorted.find((d) => d.alias.trim())?.alias.trim() || '';
    const firstUser = sorted.find((d) => d.username.trim())?.username.trim() || '';
    const firstPwd = sorted.find((d) => d.password)?.password || '';
    const firstRack = sorted.find((d) => d.rackLocation?.trim())?.rackLocation?.trim() || '';

    byIp.set(ip, {
      ip,
      alias: latest.alias.trim() || firstAlias,
      username: latest.username.trim() || firstUser,
      password: latest.password || firstPwd,
      rackLocation: latest.rackLocation?.trim() || firstRack,
      slotCount: list.length,
      inLedger: true,
      lastUsedAt: latest.updatedAt || Date.now(),
    });
  }

  // 2. Merge historical memory profiles for IPs not currently in the active ledger
  for (const profile of memory.profiles) {
    const ip = profile.ip.trim();
    if (!ip) continue;
    if (!byIp.has(ip)) {
      byIp.set(ip, {
        ip,
        alias: profile.alias.trim(),
        username: profile.username.trim(),
        password: profile.password,
        rackLocation: (profile.rackLocation || '').trim(),
        slotCount: 0,
        inLedger: false,
        lastUsedAt: profile.lastUsedAt || 0,
      });
    }
  }

  return Array.from(byIp.values()).sort((a, b) => {
    if (a.inLedger !== b.inLedger) return a.inLedger ? -1 : 1;
    if (b.lastUsedAt !== a.lastUsedAt) return b.lastUsedAt - a.lastUsedAt;
    return a.ip.localeCompare(b.ip, undefined, { numeric: true });
  });
}

export function applyChassisCommonUpdate(
  devices: DeviceRecord[],
  originalIp: string,
  nextValues: {
    alias: string;
    ip: string;
    username: string;
    password: string;
    rackLocation?: string;
  }
): { nextDevices: DeviceRecord[]; updatedCount: number; mergedCount: number } {
  const now = Date.now();
  const origIp = originalIp.trim();
  const newIp = nextValues.ip.trim();
  const nextAlias = nextValues.alias.trim();
  const nextUsername = nextValues.username.trim();
  const nextPassword = nextValues.password;
  const hasRackUpdate = nextValues.rackLocation !== undefined;
  const nextRackLocation = (nextValues.rackLocation ?? '').trim();

  if (origIp === newIp) {
    let updatedCount = 0;
    const nextDevices = devices.map((d) => {
      if (d.ip.trim() !== origIp) return d;
      updatedCount++;
      return {
        ...d,
        alias: nextAlias,
        username: nextUsername,
        password: nextPassword,
        rackLocation: hasRackUpdate ? nextRackLocation : d.rackLocation || '',
        updatedAt: now,
      };
    });
    return { nextDevices, updatedCount, mergedCount: 0 };
  }

  // Changing IP: handle merge cleanly if target IP already has slots
  const targetSlotMap = new Map<string, DeviceRecord>();
  for (const d of devices) {
    if (d.ip.trim() === newIp) {
      targetSlotMap.set(d.slotId.trim(), d);
    }
  }

  let updatedCount = 0;
  let mergedCount = 0;
  const result: DeviceRecord[] = [];
  const upgradedTargetSlots = new Map<string, Partial<DeviceRecord>>();

  // Pre-scan source records for slots that also exist on target
  for (const d of devices) {
    if (d.ip.trim() !== origIp) continue;
    const slotKey = d.slotId.trim();
    const existingTarget = targetSlotMap.get(slotKey);
    if (existingTarget) {
      mergedCount++;
      // Prefer non-empty board over '空槽位'
      if (existingTarget.moduleType === '空槽位' && d.moduleType !== '空槽位') {
        upgradedTargetSlots.set(existingTarget.id, {
          moduleType: d.moduleType,
          notes: d.notes || existingTarget.notes,
        });
      }
    }
  }

  for (const d of devices) {
    const dIp = d.ip.trim();
    if (dIp === newIp) {
      updatedCount++;
      const upgrade = upgradedTargetSlots.get(d.id);
      result.push({
        ...d,
        alias: nextAlias,
        username: nextUsername,
        password: nextPassword,
        rackLocation: hasRackUpdate ? nextRackLocation : d.rackLocation || '',
        ...(upgrade || {}),
        updatedAt: now,
      });
    } else if (dIp === origIp) {
      const slotKey = d.slotId.trim();
      if (targetSlotMap.has(slotKey)) {
        // Merged into target slot above; drop duplicate
        continue;
      }
      updatedCount++;
      result.push({
        ...d,
        ip: newIp,
        alias: nextAlias,
        username: nextUsername,
        password: nextPassword,
        rackLocation: hasRackUpdate ? nextRackLocation : d.rackLocation || '',
        updatedAt: now,
      });
    } else {
      result.push(d);
    }
  }

  return { nextDevices: result, updatedCount, mergedCount };
}

export function replaceChassisMemoryProfile(
  memory: SmartMemoryStore,
  originalIp: string,
  nextValues: {
    alias: string;
    ip: string;
    username: string;
    password: string;
    rackLocation?: string;
  },
  timestamp = Date.now()
): SmartMemoryStore {
  const origIp = originalIp.trim();
  const filteredProfiles = memory.profiles.filter((p) => p.ip.trim() !== origIp);
  return recordEntryToMemory(
    {
      ...memory,
      profiles: filteredProfiles,
    },
    {
      alias: nextValues.alias,
      ip: nextValues.ip,
      username: nextValues.username,
      password: nextValues.password,
      rackLocation: nextValues.rackLocation || '',
      slotId: '',
      moduleType: '',
    },
    timestamp
  );
}

export const SAMPLE_DEVICE_RECORDS: DeviceFormValues[] = [
  {
    alias: '核心波分机框-A01',
    ip: '192.168.10.11',
    username: 'admin',
    password: 'Lab@2026!A1',
    slotId: '1-1',
    moduleType: 'TN18LSC',
    notes: '100G 相干线路板',
  },
  {
    alias: '核心波分机框-A01',
    ip: '192.168.10.11',
    username: 'admin',
    password: 'Lab@2026!A1',
    slotId: '1-2',
    moduleType: 'TN16N402',
    notes: '400G 客户侧支路板',
  },
  {
    alias: '核心波分机框-A01',
    ip: '192.168.10.11',
    username: 'admin',
    password: 'Lab@2026!A1',
    slotId: '1-21',
    moduleType: 'TN18XCH',
    notes: '主控交叉板(主)',
  },
  {
    alias: '核心波分机框-A01',
    ip: '192.168.10.11',
    username: 'admin',
    password: 'Lab@2026!A1',
    slotId: '1-22',
    moduleType: 'TN18XCH',
    notes: '主控交叉板(备)',
  },
  {
    alias: '城域接入框-B04',
    ip: '192.168.10.24',
    username: 'root',
    password: 'Test#Root88',
    slotId: '1-40',
    moduleType: 'OSN-PIU',
    notes: '直流电源单板',
  },
  {
    alias: '测试仪表架-C02',
    ip: '10.88.12.105',
    username: 'labuser',
    password: 'Optic$990',
    slotId: '1-5',
    moduleType: 'TN18LSC',
    notes: '误码仪直连调试槽位',
  },
];
