export const PRESET_SLOT_IDS = [
  '1-1',
  '1-2',
  '1-3',
  '1-4',
  '1-5',
  '1-6',
  '1-7',
  '1-8',
  '1-21',
  '1-22',
  '1-31',
  '1-32',
  '1-33',
  '1-40',
  '1-41',
  '1-42',
  '1-50',
] as const;

export type MemoryFieldKey =
  | 'alias'
  | 'ip'
  | 'username'
  | 'password'
  | 'rackLocation'
  | 'slotId'
  | 'moduleType';

export interface DeviceRecord {
  id: string;
  alias: string;
  ip: string;
  username: string;
  password: string;
  rackLocation?: string;
  slotId: string;
  moduleType: string;
  notes?: string;
  createdAt: number;
  updatedAt: number;
}

export type DeviceFormValues = Omit<DeviceRecord, 'id' | 'createdAt' | 'updatedAt'>;

export interface MemoryItem {
  value: string;
  count: number;
  lastUsedAt: number;
}

export interface DeviceProfilePreset {
  key: string;
  ip: string;
  alias: string;
  username: string;
  password: string;
  rackLocation?: string;
  count: number;
  lastUsedAt: number;
}

export interface SmartMemoryStore {
  alias: MemoryItem[];
  ip: MemoryItem[];
  username: MemoryItem[];
  password: MemoryItem[];
  rackLocation: MemoryItem[];
  slotId: MemoryItem[];
  moduleType: MemoryItem[];
  profiles: DeviceProfilePreset[];
}

export interface DeviceFilters {
  search: string;
  alias: string;
  ip: string;
  moduleType: string;
  slotId: string;
}

export interface ChassisLookupItem {
  ip: string;
  alias: string;
  username: string;
  password: string;
  rackLocation: string;
  slotCount: number;
  inLedger: boolean;
  lastUsedAt: number;
}

export type WorkspaceTab = 'table' | 'chassis' | 'excel' | 'memory';
