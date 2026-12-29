import { createDefaultCustomization, VehicleCustomization, VEHICLES } from './vehicles';

export interface KeyBindings {
  forward: string;
  backward: string;
  left: string;
  right: string;
  handbrake: string;
  nitro: string;
  interact: string;
  camera: string;
  map: string;
  doors: string;
}

import type { ExtendedWeatherMode } from './cityEvents';
export type WeatherMode = ExtendedWeatherMode;

export interface GameSettings {
  audioMuted: boolean;
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  manualTransmission: boolean;
  weather: WeatherMode;
  timeOfDay: number; // 0..24
  autoCycleTime: boolean;
  graphicsQuality: 'balanced' | 'high';
  keyBindings: KeyBindings;
}

export interface PlayerSaveData {
  money: number;
  reputation: number;
  ownedVehicleIds: string[];
  selectedVehicleId: string;
  customizations: Record<string, VehicleCustomization>;
  completedEventIds: string[];
  bestTimes: Record<string, number>;
  settings: GameSettings;
}

export const SAVE_STORAGE_KEY = 'sunset_horizon_save_v3';

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  forward: 'KeyW',
  backward: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  handbrake: 'Space',
  nitro: 'ShiftLeft',
  interact: 'KeyE',
  camera: 'KeyC',
  map: 'KeyM',
  doors: 'KeyO',
};

export function createDefaultSaveData(): PlayerSaveData {
  const starter = VEHICLES[0];
  const second = VEHICLES.find((v) => v.id === 'nissan-skyline-r34') ?? VEHICLES[1];
  return {
    money: 145000,
    reputation: 0,
    ownedVehicleIds: [starter.id, second.id],
    selectedVehicleId: starter.id,
    customizations: {
      [starter.id]: createDefaultCustomization(starter),
      [second.id]: createDefaultCustomization(second),
    },
    completedEventIds: [],
    bestTimes: {},
    settings: {
      audioMuted: false,
      musicVolume: 0.35,
      sfxVolume: 0.7,
      manualTransmission: false,
      weather: 'sunset',
      timeOfDay: 17.6,
      autoCycleTime: true,
      graphicsQuality: 'high',
      keyBindings: { ...DEFAULT_KEY_BINDINGS },
    },
  };
}

export function loadSaveData(): PlayerSaveData {
  const fallback = createDefaultSaveData();
  const validIds = new Set(VEHICLES.map((v) => v.id));
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PlayerSaveData>;
    const cleanOwned = Array.isArray(parsed.ownedVehicleIds)
      ? parsed.ownedVehicleIds.filter((id) => validIds.has(id))
      : [];
    const ownedVehicleIds = cleanOwned.length > 0 ? cleanOwned : fallback.ownedVehicleIds;
    const selectedVehicleId =
      parsed.selectedVehicleId && ownedVehicleIds.includes(parsed.selectedVehicleId)
        ? parsed.selectedVehicleId
        : ownedVehicleIds[0];
    return {
      ...fallback,
      ...parsed,
      ownedVehicleIds,
      selectedVehicleId,
      customizations: {
        ...fallback.customizations,
        ...(parsed.customizations ?? {}),
      },
      settings: {
        ...fallback.settings,
        ...(parsed.settings ?? {}),
        keyBindings: {
          ...DEFAULT_KEY_BINDINGS,
          ...(parsed.settings?.keyBindings ?? {}),
        },
      },
    };
  } catch {
    return fallback;
  }
}

export function persistSaveData(data: PlayerSaveData): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}
