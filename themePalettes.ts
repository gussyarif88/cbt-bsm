import type { CSSProperties } from 'react';
import { BackgroundStyleId, SchoolProfile, ThemePaletteId } from '../types/cbt';

export interface ThemePalette {
  id: ThemePaletteId;
  name: string;
  description: string;
  primary: string;
  primaryEnd: string;
  primaryHover: string;
  glow: string;
  softBg: string;
  softText: string;
  softBorder: string;
  rgb: [number, number, number];
}

export const THEME_PALETTES: ThemePalette[] = [
  {
    id: 'amber',
    name: 'Oranye Taktil',
    description: 'Aksen emas-oranye hangat khas Neumorphism dengan kontras jelas.',
    primary: '#FFB300',
    primaryEnd: '#FF8A00',
    primaryHover: '#EA8C00',
    glow: 'rgba(255, 145, 0, 0.34)',
    softBg: '#FFF8E6',
    softText: '#B45309',
    softBorder: '#F59E0B',
    rgb: [245, 158, 11],
  },
  {
    id: 'cobalt',
    name: 'Biru Akademik',
    description: 'Standar pendidikan formal yang fokus dan kontras tinggi.',
    primary: '#2563EB',
    primaryEnd: '#1D4ED8',
    primaryHover: '#1E40AF',
    glow: 'rgba(37, 99, 235, 0.28)',
    softBg: '#EFF6FF',
    softText: '#1E40AF',
    softBorder: '#93C5FD',
    rgb: [29, 78, 216],
  },
  {
    id: 'emerald',
    name: 'Zamrud Madrasah',
    description: 'Hijau zamrud tenang yang sejuk untuk sesi ujian panjang.',
    primary: '#059669',
    primaryEnd: '#047857',
    primaryHover: '#065F46',
    glow: 'rgba(5, 150, 105, 0.28)',
    softBg: '#ECFDF5',
    softText: '#065F46',
    softBorder: '#6EE7B7',
    rgb: [4, 120, 87],
  },
  {
    id: 'indigo',
    name: 'Nila Nusantara',
    description: 'Indigo modern dengan aksen kontemporer yang tegas.',
    primary: '#4F46E5',
    primaryEnd: '#4338CA',
    primaryHover: '#3730A3',
    glow: 'rgba(79, 70, 229, 0.28)',
    softBg: '#EEF2FF',
    softText: '#3730A3',
    softBorder: '#A5B4FC',
    rgb: [67, 56, 202],
  },
  {
    id: 'slate',
    name: 'Sabak Monokrom',
    description: 'Netral gelap profesional dengan gangguan visual minimal.',
    primary: '#334155',
    primaryEnd: '#0F172A',
    primaryHover: '#1E293B',
    glow: 'rgba(15, 23, 42, 0.24)',
    softBg: '#F1F5F9',
    softText: '#0F172A',
    softBorder: '#94A3B8',
    rgb: [15, 23, 42],
  },
  {
    id: 'crimson',
    name: 'Marun Klasik',
    description: 'Merah marun institusional yang berwibawa dan jelas.',
    primary: '#BE123C',
    primaryEnd: '#9F1239',
    primaryHover: '#881337',
    glow: 'rgba(190, 18, 60, 0.28)',
    softBg: '#FFF1F2',
    softText: '#881337',
    softBorder: '#FDA4AF',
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
    name: 'Abu Soft UI (Default)',
    preview: '#EBEEF2',
  },
  {
    id: 'sky-mist',
    name: 'Kabut Biru Lembut',
    preview: 'linear-gradient(135deg, #E8EEF5 0%, #EBEEF2 55%, #E0EBF5 100%)',
  },
  {
    id: 'sage-mint',
    name: 'Hijau Mint Sejuk',
    preview: 'linear-gradient(135deg, #E7F0EC 0%, #EBEEF2 55%, #E3ECE8 100%)',
  },
  {
    id: 'warm-linen',
    name: 'Linen Hangat',
    preview: 'linear-gradient(135deg, #F2EDE6 0%, #EEECE9 55%, #EAE4DC 100%)',
  },
  {
    id: 'geometric-grid',
    name: 'Kisi Akademik Halus',
    preview: 'radial-gradient(#CBD5E1 1px, #EBEEF2 1px)',
  },
];

export function getBackgroundWrapperStyle(profile: SchoolProfile): CSSProperties {
  const styleId = profile.backgroundStyle ?? 'slate';

  if (styleId === 'custom-image' && profile.backgroundImageUrl?.trim()) {
    const safeUrl = profile.backgroundImageUrl.trim().replace(/"/g, '\\"');
    return {
      backgroundColor: '#EBEEF2',
      backgroundImage: `linear-gradient(rgba(235, 238, 242, 0.72), rgba(235, 238, 242, 0.72)), url("${safeUrl}")`,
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
      background: 'linear-gradient(135deg, #E8EEF5 0%, #EBEEF2 55%, #E0EBF5 100%)',
    };
  }

  if (styleId === 'sage-mint') {
    return {
      background: 'linear-gradient(135deg, #E7F0EC 0%, #EBEEF2 55%, #E3ECE8 100%)',
    };
  }

  if (styleId === 'warm-linen') {
    return {
      background: 'linear-gradient(135deg, #F2EDE6 0%, #EEECE9 55%, #EAE4DC 100%)',
    };
  }

  if (styleId === 'geometric-grid') {
    return {
      backgroundColor: '#EBEEF2',
      backgroundImage:
        'linear-gradient(to right, rgba(148, 163, 184, 0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.16) 1px, transparent 1px)',
      backgroundSize: '28px 28px',
    };
  }

  return {
    backgroundColor: '#EBEEF2',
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
    root.setProperty('--cbt-primary-end', palette.primaryEnd);
    root.setProperty('--cbt-primary-hover', palette.primaryHover);
    root.setProperty('--cbt-primary-glow', palette.glow);
    root.setProperty('--cbt-soft-bg', palette.softBg);
    root.setProperty('--cbt-soft-text', palette.softText);
    root.setProperty('--cbt-soft-border', palette.softBorder);
  }
  return palette;
}
