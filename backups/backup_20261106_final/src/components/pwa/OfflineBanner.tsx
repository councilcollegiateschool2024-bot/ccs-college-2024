import React, { useState, useEffect } from 'react';
import { WifiOff, RefreshCw } from 'lucide-react';

export const OfflineBanner: React.FC = () => {
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [dismissed, setDismissed] = useState<boolean>(false);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setDismissed(false);
    };
    const handleOffline = () => {
      setIsOnline(false);
      setDismissed(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline || dismissed) {
    return null;
  }

  return (
    <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:w-96 z-50 bg-amber-900 border border-amber-600 text-white rounded-xl shadow-2xl p-3.5 flex items-start gap-3 backdrop-blur-md animate-in fade-in slide-in-from-bottom-3 duration-200">
      <div className="p-2 bg-amber-800 rounded-lg text-amber-200 flex-shrink-0">
        <WifiOff className="w-5 h-5 animate-pulse" />
      </div>
      <div className="flex-1 min-w-0">
        <h4 className="text-sm font-bold text-amber-100 leading-tight">
          ইন্টারনেট সংযোগ বিচ্ছিন্ন (Offline Mode)
        </h4>
        <p className="text-xs text-amber-200/90 mt-1 leading-snug">
          অ্যাপটি বর্তমানে স্থানীয় ক্যাশ থেকে কাজ করছে। ইন্টারনেট ফিরলে তথ্য স্বয়ংক্রিয়ভাবে সিঙ্ক হবে।
        </p>
        <div className="flex items-center gap-2 mt-2.5">
          <button
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold bg-amber-700 hover:bg-amber-600 rounded-md transition-colors shadow-sm"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            পুনরায় চেষ্টা করুন
          </button>
          <button
            onClick={() => setDismissed(true)}
            className="px-2 py-1 text-xs text-amber-300 hover:text-white transition-colors"
          >
            লুকিয়ে রাখুন
          </button>
        </div>
      </div>
    </div>
  );
};
