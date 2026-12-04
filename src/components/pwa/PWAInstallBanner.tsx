import React, { useState, useEffect } from 'react';
import { Download, Smartphone, CheckCircle, Info } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

function usePWAInstallState() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(false);
  const [showIOSModal, setShowIOSModal] = useState<boolean>(false);
  const [showFallbackModal, setShowFallbackModal] = useState<boolean>(false);
  const [installSuccess, setInstallSuccess] = useState<boolean>(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setInstallSuccess(true);
      setDeferredPrompt(null);
      setTimeout(() => setInstallSuccess(false), 4000);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
    } else {
      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
      if (isIOS) {
        setShowIOSModal(true);
      } else {
        setShowFallbackModal(true);
      }
    }
  };

  return {
    isInstalled,
    installSuccess,
    showIOSModal,
    setShowIOSModal,
    showFallbackModal,
    setShowFallbackModal,
    handleInstallClick,
  };
}

const InstallHelpModals: React.FC<{
  showIOSModal: boolean;
  setShowIOSModal: (v: boolean) => void;
  showFallbackModal: boolean;
  setShowFallbackModal: (v: boolean) => void;
}> = ({ showIOSModal, setShowIOSModal, showFallbackModal, setShowFallbackModal }) => {
  const { t } = useSchool();
  return (
    <>
      {showIOSModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 text-slate-900 shadow-2xl">
            <h3 className="text-lg font-bold text-emerald-900 flex items-center gap-2">
              <Smartphone className="w-5 h-5 text-amber-500" />
              {t('pwaIosTitle')}
            </h3>
            <div className="mt-3 text-sm text-slate-600 space-y-2">
              <p>{t('pwaIosStep1')}</p>
              <p>{t('pwaIosStep2')}</p>
              <p>{t('pwaIosStep3')}</p>
            </div>
            <button
              type="button"
              onClick={() => setShowIOSModal(false)}
              className="mt-5 w-full bg-emerald-800 text-white font-semibold py-2.5 rounded-xl hover:bg-emerald-900 transition-colors cursor-pointer"
            >
              {t('okBtn')}
            </button>
          </div>
        </div>
      )}

      {showFallbackModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 text-slate-900 shadow-2xl">
            <h3 className="text-base font-bold text-emerald-900 flex items-center gap-2">
              <Info className="w-5 h-5 text-emerald-700" />
              {t('pwaInstallBtn')}
            </h3>
            <p className="mt-3 text-sm text-slate-600">{t('pwaChromeFallback')}</p>
            <button
              type="button"
              onClick={() => setShowFallbackModal(false)}
              className="mt-5 w-full bg-emerald-800 text-white font-semibold py-2.5 rounded-xl hover:bg-emerald-900 transition-colors cursor-pointer"
            >
              {t('okBtn')}
            </button>
          </div>
        </div>
      )}
    </>
  );
};

/**
 * Floating bottom install banner permanently removed per application configuration.
 */
export const PWAInstallBanner: React.FC = () => {
  return null;
};

/**
 * Dedicated Settings card so users can also install the app cleanly inside Settings → General Settings.
 */
export const PWAInstallCard: React.FC = () => {
  const { t, pickLang } = useSchool();
  const {
    isInstalled,
    showIOSModal,
    setShowIOSModal,
    showFallbackModal,
    setShowFallbackModal,
    handleInstallClick,
  } = usePWAInstallState();

  return (
    <>
      <div className="bg-gradient-to-r from-emerald-50 to-teal-50/70 border border-emerald-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          <div className="p-2.5 bg-emerald-800 text-amber-300 rounded-xl flex-shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">{t('pwaBannerTitle')}</h3>
            <p className="text-xs text-slate-600 mt-0.5">{t('pwaBannerDesc')}</p>
          </div>
        </div>

        {isInstalled ? (
          <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-bold flex-shrink-0">
            <CheckCircle className="w-4 h-4 text-emerald-700" />
            <span>{pickLang('অ্যাপ ইনস্টল করা আছে', 'App Installed')}</span>
          </span>
        ) : (
          <button
            type="button"
            onClick={handleInstallClick}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer flex-shrink-0"
          >
            <Download className="w-4 h-4 text-amber-300" />
            <span>{t('pwaInstallBtn')}</span>
          </button>
        )}
      </div>

      <InstallHelpModals
        showIOSModal={showIOSModal}
        setShowIOSModal={setShowIOSModal}
        showFallbackModal={showFallbackModal}
        setShowFallbackModal={setShowFallbackModal}
      />
    </>
  );
};
