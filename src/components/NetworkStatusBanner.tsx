import React from 'react';
import { RefreshCw, Wifi, WifiOff } from 'lucide-react';

interface NetworkStatusBannerProps {
  isOnline: boolean;
  pendingCount: number;
  isSyncing: boolean;
  hasSupabase: boolean;
  onSyncNow: () => void;
  onOpenDatabase?: () => void;
  syncError?: string | null;
  compact?: boolean;
}

export const NetworkStatusBanner: React.FC<NetworkStatusBannerProps> = ({
  isOnline,
  pendingCount,
  isSyncing,
  hasSupabase,
  onSyncNow,
  onOpenDatabase,
  syncError = null,
  compact = false,
}) => {
  return (
    <div className="flex items-center gap-3 text-xs">
      <div
        className={`inline-flex items-center gap-2 font-semibold whitespace-nowrap shrink-0 ${
          isOnline ? 'text-slate-700' : 'text-rose-700'
        }`}
        title={
          isOnline
            ? 'Perangkat terhubung ke jaringan internet'
            : 'Offline — Jawaban tersimpan aman di penyimpanan lokal browser'
        }
      >
        <span className="neu-icon-tile w-8 h-8 rounded-xl inline-flex items-center justify-center shrink-0">
          {isOnline ? (
            <Wifi className="w-3.5 h-3.5 cbt-text-primary" />
          ) : (
            <WifiOff className="w-3.5 h-3.5 text-rose-600" />
          )}
        </span>
        <span>{isOnline ? 'Koneksi Terhubung' : 'Koneksi Terputus'}</span>
      </div>

      {!compact && (
        <>
          <span className="text-slate-400" aria-hidden="true">
            ·
          </span>
          <span
            className={`tabular-nums whitespace-nowrap shrink-0 ${
              syncError && !isSyncing ? 'text-amber-700 font-medium' : 'text-slate-600'
            }`}
            title={syncError ?? undefined}
          >
            {isSyncing ? (
              'Menyinkronkan ke Cloud...'
            ) : pendingCount > 0 ? (
              syncError ? (
                onOpenDatabase ? (
                  <span className="inline-flex items-center gap-1.5">
                    <span>{pendingCount} antrean tertahan</span>
                    <button
                      type="button"
                      onClick={onOpenDatabase}
                      className="underline font-bold text-amber-800 hover:text-amber-950"
                      title={syncError}
                    >
                      Cek Database
                    </button>
                  </span>
                ) : (
                  `${pendingCount} antrean tertahan`
                )
              ) : (
                `${pendingCount} data lokal menunggu sinkronisasi`
              )
            ) : syncError && hasSupabase ? (
              onOpenDatabase ? (
                <span className="inline-flex items-center gap-1.5">
                  <span>Gagal memuat update Cloud</span>
                  <button
                    type="button"
                    onClick={onOpenDatabase}
                    className="underline font-bold text-amber-800 hover:text-amber-950"
                    title={syncError}
                  >
                    Cek Database
                  </button>
                </span>
              ) : (
                'Gagal memuat update Cloud'
              )
            ) : hasSupabase ? (
              'Tersinkron ke Cloud'
            ) : onOpenDatabase ? (
              <button
                type="button"
                onClick={onOpenDatabase}
                className="underline font-semibold text-amber-800 hover:text-amber-950"
                title="Klik untuk menghubungkan perangkat ini ke Supabase Cloud"
              >
                Belum Terhubung Cloud
              </button>
            ) : (
              'Belum Terhubung Cloud'
            )}
          </span>
        </>
      )}

      {hasSupabase && isOnline && (
        <button
          type="button"
          onClick={onSyncNow}
          disabled={isSyncing}
          title={syncError ?? 'Sinkronkan & tarik pembaruan terbaru dari Supabase Cloud'}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold neu-btn rounded-xl disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-3 h-3 cbt-text-primary ${isSyncing ? 'animate-spin' : ''}`} />
          <span>
            {isSyncing
              ? 'Menyinkronkan...'
              : pendingCount > 0 || syncError
                ? syncError
                  ? 'Coba Lagi'
                  : 'Sinkronkan'
                : 'Perbarui'}
          </span>
        </button>
      )}
    </div>
  );
};
