import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  Building2,
  CalendarClock,
  Database,
  LayoutDashboard,
  Lock,
  LogOut,
  Palette,
  Users,
} from 'lucide-react';
import { useCbt } from '../../context/CbtContext';
import { THEME_PALETTES } from '../../lib/themePalettes';
import { AdminDatabaseTab } from './AdminDatabaseTab';
import { AdminOverviewTab } from './AdminOverviewTab';
import { AdminProfileTab } from './AdminProfileTab';
import { AdminQuestionBankTab } from './AdminQuestionBankTab';
import { AdminRecapTab } from './AdminRecapTab';
import { AdminStudentsTab } from './AdminStudentsTab';
import { AdminSubjectsTab } from './AdminSubjectsTab';

type AdminTab =
  | 'overview'
  | 'students'
  | 'subjects'
  | 'questions'
  | 'recap'
  | 'profile'
  | 'database';

const NAV_ITEMS: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard },
  { id: 'students', label: 'Manajemen Peserta', icon: Users },
  { id: 'subjects', label: 'Jadwal & Durasi Ujian', icon: CalendarClock },
  { id: 'questions', label: 'Bank Soal & Impor', icon: BookOpen },
  { id: 'recap', label: 'Rekap Nilai & Reset', icon: Award },
  { id: 'profile', label: 'Profil, Logo & Tampilan', icon: Building2 },
  { id: 'database', label: 'Integrasi Database', icon: Database },
];

export const AdminDashboard: React.FC = () => {
  const { state, updateSchoolProfile } = useCbt();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');

  const activePaletteId = state.schoolProfile.themePalette ?? 'cobalt';

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordInput === state.schoolProfile.adminPassword) {
      setIsAuthenticated(true);
      setLoginError(null);
      setPasswordInput('');
    } else {
      setLoginError('Password Proktor tidak sesuai.');
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="max-w-md mx-auto px-4 py-14">
        <form
          onSubmit={handleLogin}
          className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5"
        >
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            {state.schoolProfile.logoUrl ? (
              <img
                src={state.schoolProfile.logoUrl}
                alt={`Logo ${state.schoolProfile.schoolName}`}
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-lg object-contain border border-slate-200 bg-slate-50 p-0.5 shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-base font-bold text-slate-900">
                Masuk Panel Admin / Proktor
              </h1>
              <p className="text-xs text-slate-500 truncate">
                {state.schoolProfile.schoolName}
              </p>
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Password Proktor
            </label>
            <input
              id="admin-password"
              type="password"
              value={passwordInput}
              onChange={(e) => {
                setPasswordInput(e.target.value);
                setLoginError(null);
              }}
              placeholder="Masukkan password admin..."
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
              autoFocus
            />
            <p className="text-xs text-slate-400 mt-1.5">
              Password default bawaan: <code className="font-mono text-slate-600">admin123</code> (dapat diubah di Profil Lembaga).
            </p>
          </div>

          {loginError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs font-medium text-rose-700">
              {loginError}
            </div>
          )}

          <button
            type="submit"
            className="w-full py-2.5 px-4 text-xs font-semibold cbt-btn-primary rounded-lg transition-colors"
          >
            Buka Dashboard Proktor
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar Navigation */}
        <aside className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-3 space-y-2 lg:sticky lg:top-20">
          <div className="px-2.5 py-2.5 border-b border-slate-100 flex items-center gap-3">
            {state.schoolProfile.logoUrl ? (
              <img
                src={state.schoolProfile.logoUrl}
                alt="Logo Sekolah"
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-lg object-contain border border-slate-200 bg-slate-50 p-0.5 shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                <Building2 className="w-4 h-4 text-slate-400" />
              </div>
            )}
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 truncate">
                Panel Proktor CBT
              </div>
              <div className="text-xs text-slate-500 truncate">
                {state.schoolProfile.schoolName}
              </div>
            </div>
          </div>

          <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 text-left ${
                    isActive
                      ? 'cbt-sidebar-active'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Quick Color Palette Switcher in Sidebar */}
          <div className="pt-2.5 mt-2 border-t border-slate-100 px-2 space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
              <Palette className="w-3.5 h-3.5" />
              <span>Palet Warna Tampilan</span>
            </div>
            <div className="flex items-center gap-2">
              {THEME_PALETTES.map((p) => {
                const selected = activePaletteId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => updateSchoolProfile({ themePalette: p.id })}
                    title={p.name}
                    aria-label={`Pilih palet ${p.name}`}
                    className={`w-6 h-6 rounded-md transition-transform ${
                      selected
                        ? 'ring-2 ring-slate-900 ring-offset-2 scale-105'
                        : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: p.primary }}
                  />
                );
              })}
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsAuthenticated(false)}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-rose-700 hover:bg-rose-50 transition-colors"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>Kunci Panel Admin</span>
            </button>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <section className="lg:col-span-9 min-w-0">
          {activeTab === 'overview' && (
            <AdminOverviewTab onNavigateTab={(tab) => setActiveTab(tab)} />
          )}
          {activeTab === 'students' && <AdminStudentsTab />}
          {activeTab === 'subjects' && <AdminSubjectsTab />}
          {activeTab === 'questions' && <AdminQuestionBankTab />}
          {activeTab === 'recap' && <AdminRecapTab />}
          {activeTab === 'profile' && <AdminProfileTab />}
          {activeTab === 'database' && <AdminDatabaseTab />}
        </section>
      </div>
    </div>
  );
};
