import React, { useEffect, useRef, useState } from 'react';
import {
  Building2,
  Check,
  Image as ImageIcon,
  Palette,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { useCbt } from '../../context/CbtContext';
import { SCHOOL_CREST_IMAGE } from '../../data/seedData';
import { BACKGROUND_PRESETS, THEME_PALETTES } from '../../lib/themePalettes';
import { BackgroundStyleId, ThemePaletteId } from '../../types/cbt';

async function resizeImageToDataUrl(
  file: File,
  maxSize = 256,
  mimeType: 'image/png' | 'image/jpeg' = 'image/png',
  quality = 0.9
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File bukan gambar yang valid.'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL(mimeType, quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const AdminProfileTab: React.FC = () => {
  const { state, updateSchoolProfile } = useCbt();
  const [schoolName, setSchoolName] = useState(state.schoolProfile.schoolName);
  const [academicYear, setAcademicYear] = useState(state.schoolProfile.academicYear);
  const [kkm, setKkm] = useState(state.schoolProfile.kkm);
  const [adminPassword, setAdminPassword] = useState(state.schoolProfile.adminPassword);
  const [logoUrl, setLogoUrl] = useState(state.schoolProfile.logoUrl ?? '');
  const [themePalette, setThemePalette] = useState<ThemePaletteId>(
    state.schoolProfile.themePalette ?? 'cobalt'
  );
  const [backgroundStyle, setBackgroundStyle] = useState<BackgroundStyleId>(
    state.schoolProfile.backgroundStyle ?? 'slate'
  );
  const [backgroundColor, setBackgroundColor] = useState(
    state.schoolProfile.backgroundColor ?? '#f8fafc'
  );
  const [backgroundImageUrl, setBackgroundImageUrl] = useState(
    state.schoolProfile.backgroundImageUrl ?? ''
  );
  const [logoError, setLogoError] = useState<string | null>(null);
  const [bgError, setBgError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bgFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setThemePalette(state.schoolProfile.themePalette ?? 'cobalt');
  }, [state.schoolProfile.themePalette]);

  useEffect(() => {
    setBackgroundStyle(state.schoolProfile.backgroundStyle ?? 'slate');
    setBackgroundColor(state.schoolProfile.backgroundColor ?? '#f8fafc');
    setBackgroundImageUrl(state.schoolProfile.backgroundImageUrl ?? '');
  }, [
    state.schoolProfile.backgroundStyle,
    state.schoolProfile.backgroundColor,
    state.schoolProfile.backgroundImageUrl,
  ]);

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoError(null);
    try {
      const dataUrl = await resizeImageToDataUrl(file, 256, 'image/png', 0.9);
      setLogoUrl(dataUrl);
      updateSchoolProfile({ logoUrl: dataUrl });
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Gagal memproses gambar logo.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleUploadBackground = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBgError(null);
    try {
      const dataUrl = await resizeImageToDataUrl(file, 1280, 'image/jpeg', 0.82);
      setBackgroundImageUrl(dataUrl);
      setBackgroundStyle('custom-image');
      updateSchoolProfile({
        backgroundStyle: 'custom-image',
        backgroundImageUrl: dataUrl,
      });
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      setBgError(
        err instanceof Error ? err.message : 'Gagal memproses gambar background.'
      );
    } finally {
      if (bgFileInputRef.current) bgFileInputRef.current.value = '';
    }
  };

  const handleSelectPalette = (id: ThemePaletteId) => {
    setThemePalette(id);
    updateSchoolProfile({ themePalette: id });
  };

  const handleSelectBackgroundPreset = (id: BackgroundStyleId) => {
    setBackgroundStyle(id);
    setBgError(null);
    updateSchoolProfile({ backgroundStyle: id });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateSchoolProfile({
      schoolName: schoolName.trim() || 'Sekolah Menengah Atas',
      academicYear: academicYear.trim() || '2026/2027',
      kkm: Math.min(100, Math.max(0, Number(kkm) || 75)),
      adminPassword: adminPassword.trim() || 'admin123',
      logoUrl: logoUrl.trim() || undefined,
      themePalette,
      backgroundStyle,
      backgroundColor: backgroundColor.trim() || '#f8fafc',
      backgroundImageUrl: backgroundImageUrl.trim() || undefined,
    });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">
          Profil Lembaga, Logo, Palet Warna & Background
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Kelola identitas sekolah, logo resmi lembaga, palet warna, serta background tampilan aplikasi yang tersinkron langsung ke Portal Siswa & Proktor.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-6"
      >
        {/* Logo Lembaga Section */}
        <div className="pb-5 border-b border-slate-100 space-y-3">
          <label className="block text-xs font-semibold text-slate-800">
            Logo Sekolah / Madrasah
          </label>
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-20 h-20 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
              {logoUrl.trim() ? (
                <img
                  src={logoUrl.trim()}
                  alt="Logo Sekolah"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain p-1"
                  onError={() => setLogoError('URL logo tidak dapat dimuat.')}
                />
              ) : (
                <Building2 className="w-8 h-8 text-slate-300" />
              )}
            </div>

            <div className="flex-1 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleUploadLogo}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cbt-btn-primary rounded-lg transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Unggah Gambar Logo</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setLogoUrl(SCHOOL_CREST_IMAGE);
                    setLogoError(null);
                    updateSchoolProfile({ logoUrl: SCHOOL_CREST_IMAGE });
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Logo Bawaan</span>
                </button>

                {logoUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setLogoUrl('');
                      setLogoError(null);
                      updateSchoolProfile({ logoUrl: undefined });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>
                )}
              </div>

              <input
                type="text"
                value={logoUrl}
                onChange={(e) => {
                  setLogoUrl(e.target.value);
                  setLogoError(null);
                }}
                placeholder="Atau tempel URL gambar logo (https://...)"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
              />
              {logoError && (
                <div className="text-xs text-rose-600 font-medium">{logoError}</div>
              )}
              <p className="text-xs text-slate-400">
                Gambar yang diunggah otomatis dikompresi (maks. 256×256 px) agar ringan di penyimpanan Local-First.
              </p>
            </div>
          </div>
        </div>

        {/* School Details */}
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Nama Sekolah / Madrasah
            </label>
            <input
              type="text"
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Tahun Ajaran
              </label>
              <input
                type="text"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                placeholder="2026/2027"
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                KKM / Kriteria Kelulusan (0–100)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={kkm}
                onChange={(e) => setKkm(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Password Panel Admin / Proktor
            </label>
            <input
              type="text"
              value={adminPassword}
              onChange={(e) => setAdminPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
              required
            />
          </div>
        </div>

        {/* Color Palette Picker */}
        <div className="pt-5 border-t border-slate-100 space-y-3">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 cbt-text-primary" />
            <span className="text-xs font-semibold text-slate-800">
              Palet Warna Tampilan Aplikasi
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Pilih tema warna utama yang diterapkan pada Portal Siswa, Ruang Ujian, Panel Proktor, dan Kop Laporan PDF.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {THEME_PALETTES.map((palette) => {
              const selected = themePalette === palette.id;
              return (
                <button
                  key={palette.id}
                  type="button"
                  onClick={() => handleSelectPalette(palette.id)}
                  className={`text-left p-3.5 rounded-xl border transition-all ${
                    selected
                      ? 'bg-slate-50 border-slate-900 ring-1 ring-slate-900'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-5 h-5 rounded-md border border-black/10"
                        style={{ backgroundColor: palette.primary }}
                      />
                      <span
                        className="w-5 h-5 rounded-md border border-black/10"
                        style={{ backgroundColor: palette.softBg }}
                      />
                    </div>
                    {selected && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900">
                        <Check className="w-3.5 h-3.5" />
                        Aktif
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-semibold text-slate-900">
                    {palette.name}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                    {palette.description}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Background Tampilan Editor */}
        <div className="pt-5 border-t border-slate-100 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ImageIcon className="w-4 h-4 cbt-text-primary" />
              <span className="text-xs font-semibold text-slate-800">
                Background Tampilan Aplikasi
              </span>
            </div>
            {backgroundStyle !== 'slate' && (
              <button
                type="button"
                onClick={() => handleSelectBackgroundPreset('slate')}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset Default</span>
              </button>
            )}
          </div>
          <p className="text-xs text-slate-500">
            Atur latar belakang Portal Siswa dan Dashboard Proktor (preset gradien, warna solid, atau unggah foto/wallpaper sekolah).
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {BACKGROUND_PRESETS.map((preset) => {
              const selected = backgroundStyle === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectBackgroundPreset(preset.id)}
                  className={`text-left p-2.5 rounded-xl border transition-all ${
                    selected
                      ? 'bg-slate-50 border-slate-900 ring-1 ring-slate-900'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div
                    className="h-12 w-full rounded-lg border border-slate-200 mb-2"
                    style={{
                      background: preset.preview,
                      backgroundSize: preset.id === 'geometric-grid' ? '12px 12px' : undefined,
                    }}
                  />
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-semibold text-slate-800 leading-tight">
                      {preset.name}
                    </span>
                    {selected && <Check className="w-3.5 h-3.5 text-slate-900 shrink-0" />}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            {/* Custom Solid Color */}
            <div
              className={`p-3.5 rounded-xl border transition-all space-y-2.5 ${
                backgroundStyle === 'custom-color'
                  ? 'bg-slate-50 border-slate-900 ring-1 ring-slate-900'
                  : 'bg-white border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-800">
                  Warna Solid Kustom
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setBackgroundStyle('custom-color');
                    updateSchoolProfile({
                      backgroundStyle: 'custom-color',
                      backgroundColor,
                    });
                  }}
                  className="text-[11px] font-semibold cbt-text-primary hover:underline"
                >
                  {backgroundStyle === 'custom-color' ? 'Aktif' : 'Terapkan'}
                </button>
              </div>
              <div className="flex items-center gap-2.5">
                <input
                  type="color"
                  value={backgroundColor}
                  onChange={(e) => {
                    const nextColor = e.target.value;
                    setBackgroundColor(nextColor);
                    setBackgroundStyle('custom-color');
                    updateSchoolProfile({
                      backgroundStyle: 'custom-color',
                      backgroundColor: nextColor,
                    });
                  }}
                  aria-label="Pilih warna background kustom"
                  className="w-9 h-9 rounded-lg border border-slate-300 cursor-pointer p-0.5 bg-white shrink-0"
                />
                <input
                  type="text"
                  value={backgroundColor}
                  onChange={(e) => setBackgroundColor(e.target.value)}
                  onBlur={() => {
                    if (backgroundStyle === 'custom-color') {
                      updateSchoolProfile({
                        backgroundStyle: 'custom-color',
                        backgroundColor: backgroundColor.trim() || '#f8fafc',
                      });
                    }
                  }}
                  placeholder="#f8fafc"
                  className="flex-1 px-3 py-1.5 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                />
              </div>
            </div>

            {/* Custom Background Image */}
            <div
              className={`p-3.5 rounded-xl border transition-all space-y-2.5 ${
                backgroundStyle === 'custom-image'
                  ? 'bg-slate-50 border-slate-900 ring-1 ring-slate-900'
                  : 'bg-white border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-800">
                  Gambar Latar Kustom
                </span>
                {backgroundImageUrl.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      setBackgroundStyle('custom-image');
                      updateSchoolProfile({
                        backgroundStyle: 'custom-image',
                        backgroundImageUrl: backgroundImageUrl.trim(),
                      });
                    }}
                    className="text-[11px] font-semibold cbt-text-primary hover:underline"
                  >
                    {backgroundStyle === 'custom-image' ? 'Aktif' : 'Terapkan'}
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={bgFileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleUploadBackground}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => bgFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cbt-btn-primary rounded-lg transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Unggah Gambar</span>
                </button>

                {backgroundImageUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setBackgroundImageUrl('');
                      setBgError(null);
                      const nextStyle =
                        backgroundStyle === 'custom-image' ? 'slate' : backgroundStyle;
                      setBackgroundStyle(nextStyle);
                      updateSchoolProfile({
                        backgroundStyle: nextStyle,
                        backgroundImageUrl: undefined,
                      });
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>
                )}
              </div>

              <input
                type="text"
                value={backgroundImageUrl}
                onChange={(e) => {
                  setBackgroundImageUrl(e.target.value);
                  setBgError(null);
                }}
                onBlur={() => {
                  if (backgroundImageUrl.trim() && backgroundStyle === 'custom-image') {
                    updateSchoolProfile({
                      backgroundStyle: 'custom-image',
                      backgroundImageUrl: backgroundImageUrl.trim(),
                    });
                  }
                }}
                placeholder="Atau tempel URL gambar background (https://...)"
                className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
              />
              {bgError && <div className="text-xs text-rose-600">{bgError}</div>}
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-4">
          {saved ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <Check className="w-4 h-4" />
              Profil lembaga, logo, palet warna & background tersimpan.
            </span>
          ) : (
            <span className="text-xs text-slate-400">
              Terakhir diperbarui:{' '}
              {new Date(state.schoolProfile.updatedAt).toLocaleString('id-ID')}
            </span>
          )}

          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold cbt-btn-primary rounded-lg transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Simpan Profil Lembaga</span>
          </button>
        </div>
      </form>
    </div>
  );
};
