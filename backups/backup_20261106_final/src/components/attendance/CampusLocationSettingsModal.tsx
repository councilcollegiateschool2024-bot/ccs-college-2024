import React, { useState } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { calculateDistanceMeters } from '../../utils/dateUtils';
import {
  MapPin,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Compass,
  Save,
  Crosshair,
  RefreshCw,
  Building,
} from 'lucide-react';

interface CampusLocationSettingsModalProps {
  onClose: () => void;
}

export const CampusLocationSettingsModal: React.FC<CampusLocationSettingsModalProps> = ({ onClose }) => {
  const { campusConfig, updateCampusConfig } = useSchool();

  const [latitude, setLatitude] = useState<number>(campusConfig.latitude);
  const [longitude, setLongitude] = useState<number>(campusConfig.longitude);
  const [radiusMeters, setRadiusMeters] = useState<number>(campusConfig.radiusMeters || 100);
  const [campusNameBn, setCampusNameBn] = useState<string>(campusConfig.campusNameBn || 'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ ক্যাম্পাস');
  const [address, setAddress] = useState<string>(campusConfig.address || '১নং ধর্মগড়, কাদিহাট, রানীশংকৈল, ঠাকুরগাঁও');

  const [isCalibrating, setIsCalibrating] = useState(false);
  const [testDistance, setTestDistance] = useState<number | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Calibrate using current GPS
  const handleCalibrateCurrentGPS = () => {
    if (!navigator.geolocation) {
      setMessage({ type: 'error', text: 'আপনার ডিভাইসে জিপিএস লোকেশন সমর্থিত নয়।' });
      return;
    }

    setIsCalibrating(true);
    setMessage(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsCalibrating(false);
        const { latitude: lat, longitude: lng, accuracy } = pos.coords;
        setLatitude(Number(lat.toFixed(6)));
        setLongitude(Number(lng.toFixed(6)));
        setMessage({
          type: 'success',
          text: `ডিভাইসের লাইভ জিপিএস স্থানাঙ্ক গৃহীত হয়েছে (Accuracy: ±${Math.round(accuracy)}m)। সংরক্ষণ করতে "সেভ করুন" বোতামে চাপুন।`,
        });
      },
      (err) => {
        setIsCalibrating(false);
        setMessage({
          type: 'error',
          text: `জিপিএস অবস্থান পেতে সমস্যা হয়েছে: ${err.message}`,
        });
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  // Test distance right now
  const handleTestDistance = () => {
    if (!navigator.geolocation) {
      setMessage({ type: 'error', text: 'জিপিএস সেবা উপলব্ধ নয়।' });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const dist = calculateDistanceMeters(pos.coords.latitude, pos.coords.longitude, latitude, longitude);
        setTestDistance(dist);
      },
      (err) => {
        setMessage({ type: 'error', text: `পরীক্ষা করতে সমস্যা: ${err.message}` });
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setMessage(null);

    const res = await updateCampusConfig({
      latitude: Number(latitude),
      longitude: Number(longitude),
      radiusMeters: Number(radiusMeters),
      campusNameBn,
      address,
    });

    setIsSaving(false);
    if (res.success) {
      setMessage({ type: 'success', text: res.message });
      setTimeout(() => {
        onClose();
      }, 1500);
    } else {
      setMessage({ type: 'error', text: res.message });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200">
        <div className="bg-gradient-to-r from-emerald-800 to-teal-900 text-white p-4 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Compass className="w-6 h-6 text-emerald-300" />
            <div>
              <h3 className="font-bold text-base">ক্যাম্পাস জিপিএস জিওফেন্সিং সেটিংস</h3>
              <p className="text-xs text-emerald-100">অফিসিয়াল অবস্থান ও ০–১০০ মিটার পরিধি কনফিগারেশন</p>
            </div>
          </div>
          <button onClick={onClose} className="text-white/80 hover:text-white p-1">
            <XCircle className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4 text-xs">
          {/* Official Location Description */}
          <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-100 text-slate-700 space-y-1">
            <div className="font-bold text-emerald-900 flex items-center">
              <Building className="w-4 h-4 mr-1 text-emerald-700" />
              কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ ক্যাম্পাস
            </div>
            <p className="text-[11px] text-slate-600">
              অবস্থান: ১নং ধর্মগড়, কাদিহাট, রানীশংকৈল, ঠাকুরগাঁও।
            </p>
            <p className="text-[11px] text-emerald-800 font-semibold">
              হাজিরা শুধুমাত্র ক্যাম্পাসের ০ থেকে ১০০ মিটারের মধ্যে গৃহীত হবে। ১০০ মিটারের বাইরে স্বয়ংক্রিয়ভাবে ব্লক থাকবে।
            </p>
          </div>

          {/* Quick Calibrate Button */}
          <div className="flex items-center justify-between p-3 bg-slate-50 border rounded-xl">
            <div>
              <span className="font-bold text-slate-800 block">বর্তমান অবস্থান দিয়ে ক্যালিব্রেট</span>
              <span className="text-[11px] text-slate-500">আপনার মোবাইল/ডিভাইসের বর্তমান সঠিক GPS কোঅর্ডিনেট নিন</span>
            </div>
            <button
              type="button"
              onClick={handleCalibrateCurrentGPS}
              disabled={isCalibrating}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700 flex items-center space-x-1 shadow-sm"
            >
              {isCalibrating ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>লোড হচ্ছে...</span>
                </>
              ) : (
                <>
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>ক্যালিব্রেট করুন</span>
                </>
              )}
            </button>
          </div>

          {/* Coordinates Inputs */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">অক্ষাংশ (Latitude)</label>
              <input
                type="number"
                step="any"
                value={latitude}
                onChange={(e) => setLatitude(parseFloat(e.target.value))}
                className="w-full p-2 rounded-lg border border-slate-300 font-mono text-xs focus:ring-2 focus:ring-emerald-500"
                required
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">দ্রাঘিমাংশ (Longitude)</label>
              <input
                type="number"
                step="any"
                value={longitude}
                onChange={(e) => setLongitude(parseFloat(e.target.value))}
                className="w-full p-2 rounded-lg border border-slate-300 font-mono text-xs focus:ring-2 focus:ring-emerald-500"
                required
              />
            </div>
          </div>

          {/* Geofence Radius */}
          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="font-bold text-slate-700">অনুমোদিত ক্যাম্পাস পরিধি (Radius)</label>
              <span className="font-bold text-emerald-700">{radiusMeters} মিটার</span>
            </div>
            <input
              type="range"
              min="20"
              max="200"
              step="5"
              value={radiusMeters}
              onChange={(e) => setRadiusMeters(parseInt(e.target.value))}
              className="w-full accent-emerald-600"
            />
            <div className="flex justify-between text-[10px] text-slate-400 mt-0.5">
              <span>২০ মিটার</span>
              <span className="font-bold text-emerald-600">১০০ মিটার (অফিসিয়াল)</span>
              <span>২০০ মিটার</span>
            </div>
          </div>

          {/* Distance Test Tool */}
          <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 flex items-center justify-between">
            <div>
              <span className="font-bold text-slate-700 block">বর্তমান দূরত্ব পরীক্ষা</span>
              {testDistance !== null ? (
                <span className={`text-xs font-bold ${testDistance <= radiusMeters ? 'text-emerald-700' : 'text-red-700'}`}>
                  ক্যাম্পাস থেকে দূরত্ব: {testDistance} মিটার ({testDistance <= radiusMeters ? 'সীমার মধ্যে' : 'সীমার বাইরে'})
                </span>
              ) : (
                <span className="text-[11px] text-slate-500">আপনার ডিভাইস থেকে ক্যাম্পাসের দূরত্ব পরিমাপ করুন</span>
              )}
            </div>
            <button
              type="button"
              onClick={handleTestDistance}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 font-semibold hover:bg-slate-200"
            >
              দূরত্ব টেস্ট
            </button>
          </div>

          {message && (
            <div
              className={`p-3 rounded-xl flex items-start text-xs ${
                message.type === 'success'
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border border-red-200 text-red-800'
              }`}
            >
              {message.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 mr-1.5 text-emerald-600 flex-shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 mr-1.5 text-red-600 flex-shrink-0 mt-0.5" />
              )}
              <span>{message.text}</span>
            </div>
          )}

          <div className="flex justify-end space-x-2 pt-2 border-t">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl font-semibold text-slate-600 hover:bg-slate-200"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 rounded-xl font-bold bg-emerald-600 text-white hover:bg-emerald-700 shadow-md flex items-center space-x-1.5"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? 'সংরক্ষণ হচ্ছে...' : 'ক্যাম্পাস জিপিএস সেভ করুন'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
