import React from 'react';
import { RefreshCw, Wifi, WifiOff } from 'lucide-react';

interface NetworkStatusBannerProps {
  isOnline: boolean;
  pendingCount: number;
  isSyncing: boolean;
  hasSupabase: boolean;
  onSyncNow: () => void;
  compact?: boolean;
}

export const NetworkStatusBanner: React.FC<NetworkStatusBannerProps> = ({
  isOnline,
  pendingCount,
  isSyncing,
  hasSupabase,
  onSyncNow,
  compact = false,
}) => {
  return (
    <div className="flex items-center gap-3 text-xs">
      <div
        className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap shrink-0 ${
          isOnline ? 'text-emerald-700' : 'text-rose-700'
        }`}
        title={
          isOnline
            ? 'Perangkat terhubung ke jaringan internet'
            : 'Offline — Jawaban tersimpan aman di penyimpanan lokal browser'
        }
      >
        {isOnline ? (
          <Wifi className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>{isOnline ? 'Koneksi Terhubung' : 'Koneksi Terputus'}</span>
      </div>

      {!compact && (
        <>
          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          <span className="text-slate-600 tabular-nums whitespace-nowrap shrink-0">
            {pendingCount > 0
              ? `${pendingCount} data lokal menunggu sinkronisasi`
              : hasSupabase
                ? 'Tersinkron ke Cloud'
                : 'Mode Local-First Aktif'}
          </span>
        </>
      )}

      {hasSupabase && isOnline && pendingCount > 0 && (
        <button
          type="button"
          onClick={onSyncNow}
          disabled={isSyncing}
          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
          <span>{isSyncing ? 'Menyinkronkan...' : 'Sinkronkan'}</span>
        </button>
      )}
    </div>
  );
};
