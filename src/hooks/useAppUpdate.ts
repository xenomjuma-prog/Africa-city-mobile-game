import { useEffect, useState, useCallback } from 'react';
import React from 'react';
import { RefreshCw, Download, CheckCircle2, ShieldCheck, AlertCircle, Zap } from 'lucide-react';
import { AppUpdateService, type AppUpdateSnapshot } from '../services/AppUpdateService';

export interface PwaUpdateStatus {
  needRefresh: boolean;
  offlineReady: boolean;
  updateAvailable: boolean;
  isUpdating: boolean;
  updateSuccess: boolean;
  error: string | null;
  versionInfo: {
    appVersion: string;
    buildTimestamp: string;
    swStatus: string;
    lastChecked: string;
  };
}

export function useAppUpdate() {
  const [snap, setSnap] = useState<AppUpdateSnapshot>(() => AppUpdateService.getSnapshot());

  const appVersion = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.2.1-anr1.1';
  const buildTimestamp =
    typeof __BUILD_TIMESTAMP__ !== 'undefined' ? __BUILD_TIMESTAMP__ : '2026-12-16 03:35 UTC';

  useEffect(() => {
    AppUpdateService.init();
    const unsub = AppUpdateService.subscribe(setSnap);
    return unsub;
  }, []);

  const checkForUpdates = useCallback(async () => {
    return AppUpdateService.checkForUpdates();
  }, []);

  const updateNow = useCallback(async () => {
    return AppUpdateService.updateNow();
  }, []);

  return {
    needRefresh: snap.needRefresh,
    offlineReady: snap.offlineReady,
    updateAvailable: snap.updateAvailable,
    isUpdating: snap.isUpdating,
    updateSuccess: snap.updateSuccess,
    error: snap.error,
    versionInfo: {
      appVersion,
      buildTimestamp,
      swStatus: snap.swStatus,
      lastChecked: snap.lastChecked,
    },
    checkForUpdates,
    updateNow,
  };
}

export const UpdateBanner: React.FC<{
  updateState: ReturnType<typeof useAppUpdate>;
  blockingGate?: boolean;
}> = ({ updateState, blockingGate = false }) => {
  const { updateAvailable, isUpdating, updateSuccess, error, updateNow } = updateState;

  if (!updateAvailable && !isUpdating && !updateSuccess && !error) return null;

  const title = updateSuccess
    ? 'Update Installed — Launching'
    : isUpdating
    ? 'Updating Fast...'
    : error
    ? 'Update Required'
    : 'New AFRICA CITY Update Ready';

  const subtitle = updateSuccess
    ? 'Reloading Mji Mkuu with the latest build right now...'
    : isUpdating
    ? 'Saving progress safely and activating new assets...'
    : error
    ? error
    : blockingGate
    ? 'An update is ready. Install it now in one tap before entering Mji Mkuu — your saved progress stays protected.'
    : 'A new update is ready. Tap Update Now to save and reload fast.';

  const iconNode = updateSuccess
    ? React.createElement(CheckCircle2, { className: 'h-5 w-5 text-emerald-400' })
    : isUpdating
    ? React.createElement(RefreshCw, { className: 'h-5 w-5 animate-spin text-[#f3b444]' })
    : error
    ? React.createElement(AlertCircle, { className: 'h-5 w-5 text-rose-400' })
    : React.createElement(Download, { className: 'h-5 w-5 text-[#f3b444]' });

  // Blocking pre-game gate before the player proceeds into gameplay
  if (blockingGate) {
    return React.createElement(
      'div',
      {
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': 'Required Game Update',
        className:
          'pointer-events-auto fixed inset-0 z-[90] flex items-center justify-center bg-[#0d1117]/90 p-4 backdrop-blur-md select-none',
      },
      React.createElement(
        'div',
        {
          className:
            'w-full max-w-md rounded-2xl border border-[#f3b444]/60 bg-[#111620] p-6 text-white shadow-2xl',
        },
        React.createElement(
          'div',
          { className: 'flex items-center gap-3' },
          React.createElement(
            'div',
            {
              className:
                'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f3b444]/15 text-[#f3b444]',
            },
            iconNode
          ),
          React.createElement(
            'div',
            { className: 'min-w-0 flex-1' },
            React.createElement(
              'div',
              { className: 'flex flex-wrap items-center gap-2' },
              React.createElement(
                'span',
                {
                  className:
                    'font-display text-sm font-bold uppercase tracking-wider text-[#f3b444]',
                },
                title
              ),
              React.createElement(
                'span',
                {
                  className:
                    'inline-flex items-center gap-1 rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300',
                },
                React.createElement(ShieldCheck, { className: 'h-3 w-3 text-emerald-400' }),
                'Save Protected'
              )
            ),
            React.createElement(
              'p',
              { className: 'mt-1 text-xs leading-relaxed text-white/80' },
              subtitle
            )
          )
        ),
        !isUpdating &&
          !updateSuccess &&
          React.createElement(
            'button',
            {
              type: 'button',
              onClick: () => void updateNow(),
              className:
                'mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#f3b444] px-5 text-sm font-bold text-[#0d1117] shadow-lg transition hover:bg-[#e59a24] active:scale-[0.99] cursor-pointer',
            },
            React.createElement(Zap, { className: 'h-4 w-4 fill-current' }),
            'Update Now & Continue'
          )
      )
    );
  }

  // Persistent non-dismissible top notification during active play / menus
  return React.createElement(
    'aside',
    {
      'aria-label': 'Application Update Notification',
      className:
        'pointer-events-auto fixed top-3 left-1/2 z-[90] -translate-x-1/2 w-[94%] max-w-lg rounded-xl border border-[#f3b444]/60 bg-[#0d1117]/95 p-3 text-white shadow-2xl backdrop-blur-md select-none',
    },
    React.createElement(
      'div',
      { className: 'flex items-center gap-3' },
      React.createElement(
        'div',
        {
          className:
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#f3b444]/15 text-[#f3b444]',
        },
        iconNode
      ),
      React.createElement(
        'div',
        { className: 'flex-1 min-w-0' },
        React.createElement(
          'div',
          { className: 'flex items-center gap-2' },
          React.createElement(
            'span',
            { className: 'font-display text-xs font-bold uppercase tracking-wider text-[#f3b444]' },
            title
          ),
          React.createElement(
            'span',
            {
              className:
                'flex items-center gap-1 rounded bg-white/10 px-1.5 py-0.5 text-[9px] text-white/75',
            },
            React.createElement(ShieldCheck, { className: 'h-2.5 w-2.5 text-emerald-400' }),
            'Save Protected'
          )
        ),
        React.createElement('p', { className: 'mt-0.5 text-[11px] text-white/85 truncate' }, subtitle)
      ),
      !isUpdating &&
        !updateSuccess &&
        React.createElement(
          'button',
          {
            type: 'button',
            onClick: () => void updateNow(),
            className:
              'shrink-0 rounded-lg bg-[#f3b444] px-3.5 py-1.5 text-xs font-bold text-[#0d1117] hover:bg-[#e59a24] cursor-pointer shadow-md whitespace-nowrap',
          },
          'Update Now'
        )
    )
  );
};
