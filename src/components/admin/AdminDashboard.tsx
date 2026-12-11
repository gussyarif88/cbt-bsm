import React, { useEffect, useState } from 'react';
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

interface AdminDashboardProps {
  databaseRequestKey?: number;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  databaseRequestKey = 0,
}) => {
  const { state, syncError, updateSchoolProfile } = useCbt();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>(
    databaseRequestKey > 0 ? 'database' : 'overview'
  );

  useEffect(() => {
    if (databaseRequestKey > 0) {
      setActiveTab('database');
    }
  }, [databaseRequestKey]);

  const activePaletteId = state.schoolProfile.themePalette ?? 'amber';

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
          className="neu-card p-6 sm:p-8 space-y-5"
        >
          <div className="flex items-center gap-3.5 pb-4 border-b neu-divider">
            {state.schoolProfile.logoUrl ? (
              <div className="neu-icon-tile w-12 h-12 rounded-2xl p-1 flex items-center justify-center shrink-0 overflow-hidden">
                <img
                  src={state.schoolProfile.logoUrl}
                  alt={`Logo ${state.schoolProfile.schoolName}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain rounded-xl"
                />
              </div>
            ) : (
              <div className="neu-icon-tile w-11 h-11 rounded-2xl cbt-text-primary flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-base font-bold text-slate-800">
                LOGIN PANEL PROKTOR
              </h1>
              <p className="text-xs text-slate-500 truncate">
                {state.schoolProfile.schoolName}
              </p>
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="block text-xs font-semibold text-slate-600 mb-2"
            >
              Password Proktor
            </label>
            <div className="flex items-center gap-3">
              <div className="neu-icon-tile w-11 h-11 rounded-xl flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4 cbt-text-primary" />
              </div>
              <input
                id="admin-password"
                type="password"
                value={passwordInput}
                onChange={(e) => {
                  setPasswordInput(e.target.value);
                  setLoginError(null);
                }}
                placeholder="PASSWORD..."
                className="flex-1 px-4 py-2.5 text-sm neu-inset rounded-xl text-slate-800 placeholder:text-slate-400"
                autoFocus
              />
            </div>
            <p className="text-xs text-slate-500 mt-2">
              Password default bawaan: <code className="font-mono font-semibold text-slate-700">admin123</code> (dapat diubah di Profil Lembaga).
            </p>
          </div>

          {loginError && (
            <div className="p-3 neu-card-sm border border-rose-200 text-xs font-medium text-rose-700">
              {loginError}
            </div>
          )}

          <button
            type="submit"
            className="w-full py-2.5 px-5 text-xs font-bold tracking-wide cbt-btn-primary rounded-full"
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
        {/* Sidebar Navigation (Tactile Soft-UI Menu Card) */}
        <aside className="lg:col-span-3 neu-card p-3.5 space-y-3 lg:sticky lg:top-20">
          <div className="px-2.5 py-2.5 border-b neu-divider flex items-center gap-3">
            {state.schoolProfile.logoUrl ? (
              <div className="neu-icon-tile w-10 h-10 rounded-xl p-0.5 flex items-center justify-center shrink-0 overflow-hidden">
                <img
                  src={state.schoolProfile.logoUrl}
                  alt="Logo Sekolah"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain rounded-lg"
                />
              </div>
            ) : (
              <div className="neu-icon-tile w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                <Building2 className="w-4 h-4 cbt-text-primary" />
              </div>
            )}
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-800 truncate">
                Panel Proktor CBT
              </div>
              <div className="text-xs text-slate-500 truncate">
                {state.schoolProfile.schoolName}
              </div>
            </div>
          </div>

          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const showQueueBadge =
                item.id === 'database' && state.syncQueue.length > 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 text-left ${
                    isActive
                      ? 'cbt-sidebar-active'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/40'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {showQueueBadge && (
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-mono font-bold rounded-md tabular-nums ${
                        syncError
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {state.syncQueue.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Quick Color Palette Switcher in Sidebar */}
          <div className="pt-3 mt-1 border-t neu-divider px-2 space-y-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
              <Palette className="w-3.5 h-3.5 cbt-text-primary" />
              <span>Palet Warna Tampilan</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {THEME_PALETTES.map((p) => {
                const selected = activePaletteId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => updateSchoolProfile({ themePalette: p.id })}
                    title={p.name}
                    aria-label={`Pilih palet ${p.name}`}
                    className={`w-6 h-6 rounded-full transition-transform border border-white/70 ${
                      selected
                        ? 'ring-2 ring-slate-700 ring-offset-2 ring-offset-[#EBEEF2] scale-110'
                        : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{
                      background: `linear-gradient(135deg, ${p.primary}, ${p.primaryEnd})`,
                      boxShadow: '2px 2px 5px rgba(148,163,184,0.45)',
                    }}
                  />
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t neu-divider">
            <button
              type="button"
              onClick={() => setIsAuthenticated(false)}
              className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold neu-btn text-rose-700"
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
