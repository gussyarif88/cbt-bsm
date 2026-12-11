import React, { useState } from 'react';
import {
  Activity,
  ArrowDownToLine,
  ArrowUpFromLine,
  Check,
  CheckCircle2,
  Copy,
  Database,
  RefreshCw,
  Save,
  Share2,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useCbt } from '../../context/CbtContext';
import {
  ConnectionTestResult,
  SUPABASE_SCHEMA_SQL,
  explainSupabaseSyncError,
  migrateLocalToCloud,
  pullCloudToLocal,
  testSupabaseConnection,
} from '../../lib/supabaseSync';
import { SyncQueueItem } from '../../types/cbt';
import { NeuToggle } from '../NeuControls';

export const AdminDatabaseTab: React.FC = () => {
  const {
    state,
    isOnline,
    isSyncing,
    syncError,
    triggerSyncNow,
    clearFailedSyncItems,
    removeSyncQueueItem,
    updateSupabaseConfig,
    replaceFullState,
  } = useCbt();

  const [url, setUrl] = useState(state.supabaseConfig.url);
  const [anonKey, setAnonKey] = useState(state.supabaseConfig.anonKey);
  const [autoSync, setAutoSync] = useState(state.supabaseConfig.autoSync);

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<ConnectionTestResult | null>(null);
  const [migrating, setMigrating] = useState(false);
  const [pulling, setPulling] = useState(false);
  const [actionMsg, setActionMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [copiedSql, setCopiedSql] = useState(false);
  const [copiedShareLink, setCopiedShareLink] = useState<'clean' | 'with-keys' | null>(null);
  const [showSql, setShowSql] = useState(false);

  const hasEnvConfig = Boolean(
    (import.meta.env.VITE_SUPABASE_URL ?? '').trim() &&
      (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim()
  );

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    updateSupabaseConfig({
      url: url.trim(),
      anonKey: anonKey.trim(),
      autoSync,
    });
    setActionMsg({
      type: 'ok',
      text: 'Pengaturan koneksi Supabase Cloud berhasil disimpan di penyimpanan lokal.',
    });
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setActionMsg(null);
    const res = await testSupabaseConnection({
      ...state.supabaseConfig,
      url: url.trim(),
      anonKey: anonKey.trim(),
      autoSync,
    });
    setTestResult(res);
    if (res.ok) {
      updateSupabaseConfig({
        url: url.trim(),
        anonKey: anonKey.trim(),
        autoSync,
        lastTestedAt: new Date().toISOString(),
      });
    }
    setTesting(false);
  };

  const handleMigrateToCloud = async () => {
    setMigrating(true);
    setActionMsg(null);
    const nextConfig = {
      ...state.supabaseConfig,
      url: url.trim(),
      anonKey: anonKey.trim(),
      autoSync,
    };
    const res = await migrateLocalToCloud({
      ...state,
      supabaseConfig: nextConfig,
    });
    if (res.ok) {
      replaceFullState({
        ...state,
        supabaseConfig: {
          ...nextConfig,
          lastSyncedAt: new Date().toISOString(),
        },
        syncQueue: [],
      });
      setActionMsg({ type: 'ok', text: res.message });
    } else {
      setActionMsg({ type: 'err', text: res.message });
    }
    setMigrating(false);
  };

  const handlePullFromCloud = async () => {
    setPulling(true);
    setActionMsg(null);
    const res = await pullCloudToLocal({
      ...state,
      supabaseConfig: {
        ...state.supabaseConfig,
        url: url.trim(),
        anonKey: anonKey.trim(),
        autoSync,
      },
    });
    if (res.ok && res.nextState) {
      replaceFullState(res.nextState);
      setActionMsg({ type: 'ok', text: res.message });
    } else {
      setActionMsg({ type: 'err', text: res.message });
    }
    setPulling(false);
  };

  const handleProcessQueueNow = async () => {
    setActionMsg(null);
    const res = await triggerSyncNow();
    if (res.failed === 0 && res.synced > 0) {
      setActionMsg({
        type: 'ok',
        text: `${res.synced} item antrean berhasil dikirim dan disinkronkan ke Supabase Cloud.`,
      });
    } else if (res.failed > 0) {
      setActionMsg({
        type: 'err',
        text: `${res.synced} berhasil, ${res.failed} antrean masih gagal: ${res.firstError ?? 'Periksa detail di bawah.'}`,
      });
    } else if (state.syncQueue.length === 0) {
      setActionMsg({
        type: 'ok',
        text: 'Seluruh antrean sudah kosong dan tersinkron.',
      });
    }
  };

  const describeQueueItem = (item: SyncQueueItem): { entityLabel: string; recordLabel: string } => {
    if (item.entity === 'school_profile') {
      return {
        entityLabel: 'Profil Sekolah',
        recordLabel: state.schoolProfile.schoolName || item.recordId,
      };
    }
    if (item.entity === 'student') {
      const s = state.students.find((x) => x.id === item.recordId);
      return {
        entityLabel: 'Peserta',
        recordLabel: s ? `${s.participantNumber} — ${s.fullName}` : item.recordId,
      };
    }
    if (item.entity === 'subject') {
      const sub = state.subjects.find((x) => x.id === item.recordId);
      return {
        entityLabel: 'Mata Pelajaran',
        recordLabel: sub ? `${sub.code} — ${sub.name}` : item.recordId,
      };
    }
    if (item.entity === 'question') {
      const q = state.questions.find((x) => x.id === item.recordId);
      const sub = q ? state.subjects.find((x) => x.id === q.subjectId) : undefined;
      return {
        entityLabel: 'Bank Soal',
        recordLabel: q
          ? `Soal #${q.orderIndex}${sub ? ` (${sub.code})` : ''}`
          : item.recordId,
      };
    }
    const ses = state.sessions.find((x) => x.id === item.recordId);
    return {
      entityLabel: 'Sesi Ujian',
      recordLabel: ses
        ? `${ses.participantNumber} · ${ses.subjectName}`
        : item.recordId,
    };
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SCHEMA_SQL);
      setCopiedSql(true);
      window.setTimeout(() => setCopiedSql(false), 1800);
    } catch {
      // Ignore
    }
  };

  const handleCopyStudentLink = async (includeKeys: boolean) => {
    const base = window.location.origin;
    const shareUrl =
      includeKeys && url.trim() && anonKey.trim()
        ? `${base}/?sb_url=${encodeURIComponent(url.trim())}&sb_key=${encodeURIComponent(anonKey.trim())}`
        : base;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShareLink(includeKeys ? 'with-keys' : 'clean');
      window.setTimeout(() => setCopiedShareLink(null), 2200);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-800">
          Integrasi Database (Local-First & Supabase Cloud)
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Arsitektur Local-First menyimpan setiap jawaban siswa secara instan ke IndexedDB & localStorage, lalu menyinkronkan secara Realtime ke Supabase Cloud agar perubahan Proktor langsung diterima perangkat siswa.
        </p>
      </div>

      {/* Share Student Exam Link & Environment Status */}
      <div className="neu-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 flex-1 min-w-[240px]">
          <div className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-wider text-slate-700">
            <span className="w-8 h-8 rounded-xl neu-icon-tile inline-flex items-center justify-center shrink-0">
              <Share2 className="w-4 h-4 cbt-text-primary" />
            </span>
            <span>Bagikan Link Ujian ke Siswa</span>
          </div>
          <p className="text-xs text-slate-500">
            {hasEnvConfig
              ? 'Variabel lingkungan Vercel (VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY) aktif. Semua perangkat siswa otomatis tersinkron saat membuka link utama.'
              : 'Jika belum mengisi Environment Variables di Vercel, gunakan tombol "Salin Link + Kunci Sync" agar perangkat siswa langsung terhubung ke Supabase Anda.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleCopyStudentLink(false)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold neu-btn rounded-full"
          >
            {copiedShareLink === 'clean' ? (
              <Check className="w-3.5 h-3.5 text-emerald-700" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>
              {copiedShareLink === 'clean' ? 'Link Utama Tersalin' : 'Salin Link Utama'}
            </span>
          </button>

          {!hasEnvConfig && url.trim() && anonKey.trim() && (
            <button
              type="button"
              onClick={() => handleCopyStudentLink(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold cbt-btn-primary rounded-full"
            >
              {copiedShareLink === 'with-keys' ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Share2 className="w-3.5 h-3.5" />
              )}
              <span>
                {copiedShareLink === 'with-keys'
                  ? 'Link + Sync Tersalin'
                  : 'Salin Link + Kunci Sync'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Local-First Queue Summary */}
      <div className="neu-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-wider text-slate-700">
              <span className="w-8 h-8 rounded-xl neu-icon-tile inline-flex items-center justify-center shrink-0">
                <Database className="w-4 h-4 cbt-text-primary" />
              </span>
              <span>Status Antrean Penyimpanan Lokal (Local-First Queue)</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>Status Jaringan: {isOnline ? 'Koneksi Terhubung' : 'Koneksi Terputus'}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums font-semibold text-slate-700">
                {state.syncQueue.length} item menunggu sinkronisasi Cloud
              </span>
              {state.supabaseConfig.lastSyncedAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    Sinkron terakhir:{' '}
                    {new Date(state.supabaseConfig.lastSyncedAt).toLocaleTimeString('id-ID')}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {syncError && (
              <button
                type="button"
                onClick={clearFailedSyncItems}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold neu-btn text-rose-700 rounded-full"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Bersihkan Antrean Gagal</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleProcessQueueNow}
              disabled={!isOnline || isSyncing || state.syncQueue.length === 0 || !url.trim() || !anonKey.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold neu-btn rounded-full disabled:opacity-45"
            >
              <RefreshCw className={`w-3.5 h-3.5 cbt-text-primary ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Menyinkronkan...' : 'Proses Antrean Sekarang'}</span>
            </button>
          </div>
        </div>

        {syncError && (
          <div className="p-3.5 neu-inset rounded-xl text-xs text-rose-700 space-y-1.5">
            <div className="font-bold">Sinkronisasi otomatis dijeda karena kendala berikut:</div>
            <div className="font-mono text-[11px] break-all">{syncError}</div>
            <div className="text-slate-700 font-medium">
              Solusi: {explainSupabaseSyncError(syncError)}
            </div>
          </div>
        )}

        {state.syncQueue.length > 0 && (
          <div className="overflow-x-auto neu-card-sm">
            <table className="w-full text-left border-collapse text-xs neu-table">
              <thead>
                <tr className="text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                  <th className="py-2.5 px-4">Data</th>
                  <th className="py-2.5 px-3">Aksi</th>
                  <th className="py-2.5 px-3">Status / Kendala</th>
                  <th className="py-2.5 px-3 text-right">Coba</th>
                  <th className="py-2.5 px-4 text-right">Hapus</th>
                </tr>
              </thead>
              <tbody>
                {state.syncQueue.map((item) => {
                  const info = describeQueueItem(item);
                  return (
                    <tr key={item.id}>
                      <td className="py-2.5 px-4">
                        <div className="font-semibold text-slate-800">{info.entityLabel}</div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[240px]">
                          {info.recordLabel}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-slate-600">
                        {item.action === 'delete' ? 'Hapus' : 'Simpan'}
                      </td>
                      <td className="py-2.5 px-3 max-w-[340px]">
                        {item.lastError ? (
                          <span className="text-rose-700 font-mono text-[11px] break-all">
                            {item.lastError}
                          </span>
                        ) : (
                          <span className="text-amber-700 font-medium">
                            Menunggu sinkronisasi
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {item.attempts ?? 0}/3
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => removeSyncQueueItem(item.id)}
                          title="Hapus item ini dari antrean"
                          aria-label={`Hapus antrean ${info.recordLabel}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50/70 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {actionMsg && (
        <div
          className={`p-4 rounded-2xl neu-inset text-xs font-semibold ${
            actionMsg.type === 'ok' ? 'text-emerald-700' : 'text-rose-700'
          }`}
        >
          {actionMsg.text}
        </div>
      )}

      {/* Supabase Credentials Form */}
      <form
        onSubmit={handleSaveConfig}
        className="neu-card p-6 space-y-5"
      >
        <div className="grid grid-cols-1 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Supabase Project URL
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://xyzcompany.supabase.co"
              className="w-full px-4 py-2.5 text-sm font-mono text-slate-800 placeholder:text-slate-400 neu-inset rounded-xl"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Supabase Anon Public Key
            </label>
            <input
              type="password"
              value={anonKey}
              onChange={(e) => setAnonKey(e.target.value)}
              placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
              className="w-full px-4 py-2.5 text-sm font-mono text-slate-800 placeholder:text-slate-400 neu-inset rounded-xl"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs font-medium text-slate-600">
              Aktifkan sinkronisasi Realtime otomatis antara Proktor dan Siswa saat koneksi terhubung
            </span>
            <NeuToggle
              checked={autoSync}
              onChange={() => setAutoSync((v) => !v)}
              ariaLabel="Sinkronisasi Realtime otomatis"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-3 border-t neu-divider">
          <button
            type="button"
            onClick={handleTestConnection}
            disabled={testing}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold neu-btn rounded-full disabled:opacity-50"
          >
            <Activity className="w-3.5 h-3.5 cbt-text-primary" />
            <span>{testing ? 'Menguji Koneksi...' : 'Uji Koneksi'}</span>
          </button>

          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold cbt-btn-primary rounded-full"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Simpan Pengaturan</span>
          </button>
        </div>
      </form>

      {/* Connection Test Output */}
      {testResult && (
        <div className="neu-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-bold text-slate-800">
              Hasil Uji Koneksi Supabase
            </div>
            <div className="text-xs font-mono tabular-nums text-slate-600">
              Latensi: <strong className="text-slate-800">{testResult.latencyMs} ms</strong>
            </div>
          </div>

          <p
            className={`text-xs font-semibold ${
              testResult.ok ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {testResult.message}
          </p>

          {testResult.detectedTables.length > 0 && (
            <div className="overflow-x-auto neu-card-sm">
              <table className="w-full text-left border-collapse text-xs neu-table">
                <thead>
                  <tr className="text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-4">Nama Tabel</th>
                    <th className="py-3 px-4">Status Deteksi</th>
                    <th className="py-3 px-4 text-right">Jumlah Baris Cloud</th>
                  </tr>
                </thead>
                <tbody>
                  {testResult.detectedTables.map((t) => (
                    <tr key={t.table}>
                      <td className="py-3 px-4 font-mono text-slate-800">{t.table}</td>
                      <td className="py-3 px-4">
                        {t.exists ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Terdeteksi
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-rose-700 font-semibold">
                            <XCircle className="w-3.5 h-3.5" />
                            Belum Tersedia
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                        {t.rowCount !== null ? t.rowCount : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Manual Bidirectional Migration Triggers */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="neu-card p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-slate-800">
              Migrasi Data Lokal ke Cloud
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Unggah seluruh profil sekolah, data peserta, jadwal mapel, bank soal, dan hasil ujian dari penyimpanan lokal browser ke tabel Supabase Cloud.
            </p>
          </div>
          <button
            type="button"
            onClick={handleMigrateToCloud}
            disabled={migrating || !url.trim() || !anonKey.trim()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold cbt-btn-primary rounded-full disabled:opacity-45"
          >
            <ArrowUpFromLine className="w-3.5 h-3.5" />
            <span>{migrating ? 'Mengunggah ke Cloud...' : 'Migrasi Data Lokal ke Cloud'}</span>
          </button>
        </div>

        <div className="neu-card p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-slate-800">
              Tarik Data Cloud ke Lokal
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Unduh data terbaru dari Supabase Cloud ke browser lokal (IndexedDB). Berguna saat menyiapkan perangkat siswa atau proktor cadangan.
            </p>
          </div>
          <button
            type="button"
            onClick={handlePullFromCloud}
            disabled={pulling || !url.trim() || !anonKey.trim()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold neu-btn rounded-full disabled:opacity-45"
          >
            <ArrowDownToLine className="w-3.5 h-3.5 cbt-text-primary" />
            <span>{pulling ? 'Menarik dari Cloud...' : 'Tarik Data Cloud ke Lokal'}</span>
          </button>
        </div>
      </div>

      {/* Collapsible SQL Schema Helper */}
      <div className="neu-card overflow-hidden">
        <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-800">
              Skema SQL Tabel & Realtime Supabase
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Salin dan jalankan di Supabase SQL Editor untuk membuat tabel CBT sekaligus mengaktifkan sinkronisasi Realtime.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleCopySql}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold neu-btn rounded-full"
            >
              {copiedSql ? (
                <Check className="w-3.5 h-3.5 text-emerald-700" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedSql ? 'SQL Tersalin' : 'Salin SQL'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowSql((v) => !v)}
              className="px-3.5 py-1.5 text-xs font-semibold neu-btn rounded-full cbt-text-primary"
            >
              {showSql ? 'Sembunyikan' : 'Lihat Skema SQL'}
            </button>
          </div>
        </div>

        {showSql && (
          <pre className="p-5 bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto border-t neu-divider rounded-b-2xl">
            {SUPABASE_SCHEMA_SQL}
          </pre>
        )}
      </div>
    </div>
  );
};
