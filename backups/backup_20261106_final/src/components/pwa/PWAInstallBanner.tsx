import React, { useState, useEffect } from 'react';
import { Download, X, Smartphone, CheckCircle } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export const PWAInstallBanner: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(false);
  const [showIOSModal, setShowIOSModal] = useState<boolean>(false);
  const [dismissed, setDismissed] = useState<boolean>(false);
  const [installSuccess, setInstallSuccess] = useState<boolean>(false);

  useEffect(() => {
    // Check if already in standalone app mode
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

  if (isInstalled || dismissed) {
    if (installSuccess) {
      return (
        <div className="fixed top-4 right-4 z-50 bg-emerald-700 text-white px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2 text-sm font-semibold">
          <CheckCircle className="w-5 h-5 text-amber-300" />
          অ্যাপটি সফলভাবে আপনার মোবাইলে ইনস্টল হয়েছে!
        </div>
      );
    }
    return null;
  }

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
    } else {
      // iOS Safari detection
      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
      if (isIOS) {
        setShowIOSModal(true);
      } else {
        // Fallback info for Android Chrome
        alert('আপনার ব্রাউজারের মেনু (⋮) থেকে "Install app" অথবা "Add to Home screen" নির্বাচন করুন।');
      }
    }
  };

  return (
    <>
      <div className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-emerald-950 border-b border-amber-500/30 text-white px-4 py-2 sm:py-2.5 flex items-center justify-between shadow-md">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-1.5 bg-amber-400 text-slate-950 rounded-lg flex-shrink-0">
            <Smartphone className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="text-xs sm:text-sm font-bold text-amber-300 block truncate">
              CCS College মোবাইল অ্যান্ড্রয়েড অ্যাপ
            </span>
            <span className="text-[11px] text-emerald-200 hidden xs:block truncate">
              সহজ বায়োমেট্রিক হাজিরা ও অফলাইন সুবিধার জন্য মোবাইলে ইনস্টল করুন
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={handleInstallClick}
            className="flex items-center gap-1.5 bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 text-xs font-bold px-3 py-1.5 rounded-lg shadow-sm transition-all cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>অ্যাপ ইনস্টল</span>
          </button>
          <button
            onClick={() => setDismissed(true)}
            className="p-1 text-emerald-300 hover:text-white rounded-md transition-colors"
            title="বাতিল করুন"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {showIOSModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 text-slate-900 shadow-2xl">
            <h3 className="text-lg font-bold text-emerald-900 flex items-center gap-2">
              <Smartphone className="w-5 h-5 text-amber-500" />
              আইফোনে (iOS) ইনস্টল করার নিয়ম
            </h3>
            <div className="mt-3 text-sm text-slate-600 space-y-2">
              <p>১. Safari ব্রাউজারের নিচের <strong>Share (শেয়ার)</strong> বাটনে চাপ দিন।</p>
              <p>২. নিচে স্ক্রোল করে <strong>Add to Home Screen</strong> এ চাপ দিন।</p>
              <p>৩. উপরে ডানে <strong>Add</strong> চাপলেই হোমস্ক্রিনে অ্যাপ আইকন তৈরি হবে।</p>
            </div>
            <button
              onClick={() => setShowIOSModal(false)}
              className="mt-5 w-full bg-emerald-800 text-white font-semibold py-2.5 rounded-xl hover:bg-emerald-900 transition-colors"
            >
              ঠিক আছে
            </button>
          </div>
        </div>
      )}
    </>
  );
};
