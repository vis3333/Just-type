import React from 'react';
import { Download, Smartphone, X } from 'lucide-react';

interface InstallModalProps {
  open: boolean;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  onInstall: () => Promise<boolean>;
  onClose: () => void;
}

export const InstallModal: React.FC<InstallModalProps> = ({
  open,
  isInstallable,
  isInstalled,
  isIOS,
  onInstall,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">
              Install Just Type
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Offline-ready app · Zero ads · Made in India
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isInstalled ? (
          <p className="text-sm text-slate-700 dark:text-slate-300">
            Just Type is already installed and cached for offline use on this device.
          </p>
        ) : isInstallable ? (
          <div className="space-y-3">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Install Just Type directly to your home screen or desktop for instant launch and full offline access.
            </p>
            <button
              type="button"
              onClick={async () => {
                await onInstall();
                onClose();
              }}
              className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              Install Now
            </button>
          </div>
        ) : isIOS ? (
          <div className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
            <p>1. Tap the <strong>Share</strong> icon in Safari.</p>
            <p>2. Scroll down and choose <strong>Add to Home Screen</strong>.</p>
            <p>3. Launch <strong>Just Type</strong> offline anytime.</p>
          </div>
        ) : (
          <div className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
            <p className="flex items-center gap-2 font-medium text-slate-900 dark:text-slate-100">
              <Smartphone className="w-4 h-4 text-blue-600" />
              Browser Install & Android APK
            </p>
            <p className="text-xs leading-relaxed">
              In Chrome, Edge, or Android browser, open the browser menu and select <strong>Install app</strong> / <strong>Add to Home screen</strong>.
            </p>
            <p className="text-xs leading-relaxed">
              To compile a signed Android <strong>.apk</strong> locally, open the <strong>Settings</strong> tab to copy the Capacitor build commands and download <code className="font-mono">capacitor.config.json</code>.
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
        >
          Close
        </button>
      </div>
    </div>
  );
};
