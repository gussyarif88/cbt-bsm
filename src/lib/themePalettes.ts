import type { CSSProperties } from 'react';
import { BackgroundStyleId, SchoolProfile, ThemePaletteId } from '../types/cbt';

export interface ThemePalette {
  id: ThemePaletteId;
  name: string;
  description: string;
  primary: string;
  primaryHover: string;
  softBg: string;
  softText: string;
  softBorder: string;
  rgb: [number, number, number];
}

export const THEME_PALETTES: ThemePalette[] = [
  {
    id: 'cobalt',
    name: 'Biru Akademik',
    description: 'Standar pendidikan formal yang fokus dan kontras tinggi.',
    primary: '#1D4ED8',
    primaryHover: '#1E40AF',
    softBg: '#EFF6FF',
    softText: '#1E40AF',
    softBorder: '#BFDBFE',
    rgb: [29, 78, 216],
  },
  {
    id: 'emerald',
    name: 'Zamrud Madrasah',
    description: 'Hijau zamrud tenang yang sejuk untuk sesi ujian panjang.',
    primary: '#047857',
    primaryHover: '#065F46',
    softBg: '#ECFDF5',
    softText: '#065F46',
    softBorder: '#A7F3D0',
    rgb: [4, 120, 87],
  },
  {
    id: 'indigo',
    name: 'Nila Nusantara',
    description: 'Indigo modern dengan aksen kontemporer yang tegas.',
    primary: '#4338CA',
    primaryHover: '#3730A3',
    softBg: '#EEF2FF',
    softText: '#3730A3',
    softBorder: '#C7D2FE',
    rgb: [67, 56, 202],
  },
  {
    id: 'slate',
    name: 'Sabak Monokrom',
    description: 'Netral gelap profesional dengan gangguan visual minimal.',
    primary: '#0F172A',
    primaryHover: '#1E293B',
    softBg: '#F1F5F9',
    softText: '#0F172A',
    softBorder: '#CBD5E1',
    rgb: [15, 23, 42],
  },
  {
    id: 'crimson',
    name: 'Marun Klasik',
    description: 'Merah marun institusional yang berwibawa dan jelas.',
    primary: '#9F1239',
    primaryHover: '#881337',
    softBg: '#FFF1F2',
    softText: '#881337',
    softBorder: '#FECDD3',
    rgb: [159, 18, 57],
  },
];

export interface BackgroundPreset {
  id: BackgroundStyleId;
  name: string;
  preview: string;
}

export const BACKGROUND_PRESETS: BackgroundPreset[] = [
  {
    id: 'slate',
    name: 'Putih Sabak Bersih',
    preview: '#f8fafc',
  },
  {
    id: 'sky-mist',
    name: 'Kabut Biru Lembut',
    preview: 'linear-gradient(135deg, #eff6ff 0%, #f8fafc 55%, #e0f2fe 100%)',
  },
  {
    id: 'sage-mint',
    name: 'Hijau Mint Sejuk',
    preview: 'linear-gradient(135deg, #ecfdf5 0%, #f8fafc 55%, #e6f4ea 100%)',
  },
  {
    id: 'warm-linen',
    name: 'Linen Hangat',
    preview: 'linear-gradient(135deg, #fdf8f3 0%, #fafaf9 55%, #f3ede2 100%)',
  },
  {
    id: 'geometric-grid',
    name: 'Kisi Akademik Halus',
    preview: 'radial-gradient(#cbd5e1 1px, #f8fafc 1px)',
  },
];

export function getBackgroundWrapperStyle(profile: SchoolProfile): CSSProperties {
  const styleId = profile.backgroundStyle ?? 'slate';

  if (styleId === 'custom-image' && profile.backgroundImageUrl?.trim()) {
    const safeUrl = profile.backgroundImageUrl.trim().replace(/"/g, '\\"');
    return {
      backgroundColor: '#f8fafc',
      backgroundImage: `linear-gradient(rgba(248, 250, 252, 0.72), rgba(248, 250, 252, 0.72)), url("${safeUrl}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      backgroundAttachment: 'fixed',
    };
  }

  if (styleId === 'custom-color' && profile.backgroundColor?.trim()) {
    return {
      backgroundColor: profile.backgroundColor.trim(),
    };
  }

  if (styleId === 'sky-mist') {
    return {
      background: 'linear-gradient(135deg, #eff6ff 0%, #f8fafc 55%, #e0f2fe 100%)',
    };
  }

  if (styleId === 'sage-mint') {
    return {
      background: 'linear-gradient(135deg, #ecfdf5 0%, #f8fafc 55%, #e6f4ea 100%)',
    };
  }

  if (styleId === 'warm-linen') {
    return {
      background: 'linear-gradient(135deg, #fdf8f3 0%, #fafaf9 55%, #f3ede2 100%)',
    };
  }

  if (styleId === 'geometric-grid') {
    return {
      backgroundColor: '#f8fafc',
      backgroundImage:
        'linear-gradient(to right, rgba(148, 163, 184, 0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.14) 1px, transparent 1px)',
      backgroundSize: '28px 28px',
    };
  }

  return {
    backgroundColor: '#f8fafc',
  };
}

export function getThemePalette(id?: ThemePaletteId): ThemePalette {
  return THEME_PALETTES.find((p) => p.id === id) ?? THEME_PALETTES[0];
}

export function applyThemePalette(id?: ThemePaletteId): ThemePalette {
  const palette = getThemePalette(id);
  if (typeof document !== 'undefined') {
    const root = document.documentElement.style;
    root.setProperty('--cbt-primary', palette.primary);
    root.setProperty('--cbt-primary-hover', palette.primaryHover);
    root.setProperty('--cbt-soft-bg', palette.softBg);
    root.setProperty('--cbt-soft-text', palette.softText);
    root.setProperty('--cbt-soft-border', palette.softBorder);
  }
  return palette;
}
