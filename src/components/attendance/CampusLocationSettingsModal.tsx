import React, { useState } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { calculateDistanceMeters, localizeDigits } from '../../utils/dateUtils';
import { localizeServerMessage } from '../../data/translations';
import {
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
  const {
    campusConfig,
    updateCampusConfig,
    schoolInfo,
    language,
    pickLang,
    formatNumLoc,
  } = useSchool();

  const [latitude, setLatitude] = useState<number>(campusConfig.latitude);
  const [longitude, setLongitude] = useState<number>(campusConfig.longitude);
  const [radiusMeters, setRadiusMeters] = useState<number>(campusConfig.radiusMeters || 1000);
  const [campusNameBn] = useState<string>(
    campusConfig.campusNameBn || 'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ ক্যাম্পাস'
  );
  const [address] = useState<string>(
    campusConfig.address || '১নং ধর্মগড়, কাদিহাট, রানীশংকৈল, ঠাকুরগাঁও'
  );

  const [isCalibrating, setIsCalibrating] = useState(false);
  const [testDistance, setTestDistance] = useState<number | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleCalibrateCurrentGPS = () => {
    if (!navigator.geolocation) {
      setMessage({
        type: 'error',
        text: pickLang(
          'আপনার ডিভাইসে জিপিএস লোকেশন সমর্থিত নয়।',
          'GPS location is not supported on your device.'
        ),
      });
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
        const accStr = formatNumLoc(Math.round(accuracy));
        setMessage({
          type: 'success',
          text: pickLang(
            `ডিভাইসের লাইভ জিপিএস স্থানাঙ্ক গৃহীত হয়েছে (সঠিকতা: ±${accStr} মিটার)। সংরক্ষণ করতে সংরক্ষণ বোতামে চাপুন।`,
            `Live device GPS coordinates captured (Accuracy: ±${accStr}m). Click Save to store settings.`
          ),
        });
      },
      (err) => {
        setIsCalibrating(false);
        const detail =
          err.code === 1
            ? pickLang('ব্রাউজার লোকেশন অনুমতি বন্ধ আছে।', 'Browser location permission was denied.')
            : err.code === 2
            ? pickLang('ডিভাইস লোকেশন পাওয়া যাচ্ছে না।', 'Device location is currently unavailable.')
            : err.code === 3
            ? pickLang('জিপিএস সংগ্রহের সময় শেষ হয়েছে।', 'GPS request timed out.')
            : err.message;
        setMessage({
          type: 'error',
          text: pickLang(`জিপিএস অবস্থান পেতে সমস্যা হয়েছে: ${detail}`, `Failed to acquire GPS location: ${detail}`),
        });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleTestDistance = () => {
    if (!navigator.geolocation) {
      setMessage({
        type: 'error',
        text: pickLang('জিপিএস সেবা উপলব্ধ নয়।', 'GPS service is unavailable.'),
      });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const dist = calculateDistanceMeters(pos.coords.latitude, pos.coords.longitude, latitude, longitude);
        setTestDistance(dist);
      },
      (err) => {
        setMessage({
          type: 'error',
          text: pickLang(`পরীক্ষা করতে সমস্যা: ${err.message}`, `Distance test error: ${err.message}`),
        });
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
      setMessage({ type: 'success', text: localizeServerMessage(res.message, language) });
      setTimeout(() => {
        onClose();
      }, 1500);
    } else {
      setMessage({ type: 'error', text: localizeServerMessage(res.message, language) });
    }
  };

  const instName = pickLang(
    schoolInfo.nameBangla || 'কাউন্সিল কলেজিয়েট স্কুল এন্ড কলেজ',
    schoolInfo.nameEnglish || 'Council Collegiate School and College'
  );
  const instAddr = pickLang(
    schoolInfo.addressBangla || address,
    schoolInfo.addressEnglish || 'Council Bazar, Ranisankail, Thakurgaon, Bangladesh'
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200">
        <div className="bg-gradient-to-r from-emerald-800 to-teal-900 text-white p-4 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Compass className="w-6 h-6 text-emerald-300" />
            <div>
              <h3 className="font-bold text-base">
                {pickLang('ক্যাম্পাস জিপিএস জিওফেন্সিং সেটিংস', 'Campus GPS Geofencing Settings')}
              </h3>
              <p className="text-xs text-emerald-100">
                {pickLang(
                  'অফিসিয়াল অবস্থান ও ১০০০ মিটার পরিধি কনফিগারেশন',
                  'Official campus coordinates and 1000 meter radius configuration'
                )}
              </p>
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
              {instName} {pickLang('ক্যাম্পাস', 'Campus')}
            </div>
            <p className="text-[11px] text-slate-600">
              {pickLang('অবস্থান:', 'Location:')} {instAddr}
            </p>
            <p className="text-[11px] text-emerald-800 font-semibold">
              {pickLang(
                `হাজিরা শুধুমাত্র ক্যাম্পাসের ০ থেকে ${formatNumLoc(radiusMeters)} মিটারের মধ্যে গৃহীত হবে। সীমানার বাইরে স্বয়ংক্রিয়ভাবে ব্লক থাকবে।`,
                `Attendance is accepted only within 0 to ${formatNumLoc(radiusMeters)} meters of campus and blocked automatically outside the radius.`
              )}
            </p>
          </div>

          {/* Quick Calibrate Button */}
          <div className="flex items-center justify-between p-3 bg-slate-50 border rounded-xl gap-2">
            <div>
              <span className="font-bold text-slate-800 block">
                {pickLang('বর্তমান অবস্থান দিয়ে ক্যালিব্রেট', 'Calibrate with Current Position')}
              </span>
              <span className="text-[11px] text-slate-500">
                {pickLang(
                  'আপনার ডিভাইসের বর্তমান সঠিক জিপিএস স্থানাঙ্ক নিন',
                  'Capture your device’s current live GPS coordinates'
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCalibrateCurrentGPS}
              disabled={isCalibrating}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700 flex items-center space-x-1 shadow-sm flex-shrink-0"
            >
              {isCalibrating ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>{pickLang('লোড হচ্ছে...', 'Loading...')}</span>
                </>
              ) : (
                <>
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>{pickLang('ক্যালিব্রেট করুন', 'Calibrate')}</span>
                </>
              )}
            </button>
          </div>

          {/* Coordinates Inputs */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {pickLang('অক্ষাংশ', 'Latitude')}
              </label>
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
              <label className="block font-bold text-slate-700 mb-1">
                {pickLang('দ্রাঘিমাংশ', 'Longitude')}
              </label>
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
              <label className="font-bold text-slate-700">
                {pickLang('অনুমোদিত ক্যাম্পাস পরিধি', 'Authorized Campus Radius')}
              </label>
              <span className="font-bold text-emerald-700">
                {formatNumLoc(radiusMeters)} {pickLang('মিটার', 'meters')}
              </span>
            </div>
            <input
              type="range"
              min="100"
              max="2000"
              step="50"
              value={radiusMeters}
              onChange={(e) => setRadiusMeters(parseInt(e.target.value, 10))}
              className="w-full accent-emerald-600"
            />
            <div className="flex justify-between text-[10px] text-slate-400 mt-0.5">
              <span>{localizeDigits('১০০', language)} {pickLang('মিটার', 'm')}</span>
              <span className="font-bold text-emerald-600">
                {pickLang('১০০০ মিটার — অফিসিয়াল', '1000m — Official')}
              </span>
              <span>{localizeDigits('২০০০', language)} {pickLang('মিটার', 'm')}</span>
            </div>
          </div>

          {/* Distance Test Tool */}
          <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 flex items-center justify-between gap-2">
            <div>
              <span className="font-bold text-slate-700 block">
                {pickLang('বর্তমান দূরত্ব পরীক্ষা', 'Current Distance Test')}
              </span>
              {testDistance !== null ? (
                <span className={`text-xs font-bold ${testDistance <= radiusMeters ? 'text-emerald-700' : 'text-red-700'}`}>
                  {pickLang(
                    `ক্যাম্পাস থেকে দূরত্ব: ${formatNumLoc(testDistance)} মিটার — ${testDistance <= radiusMeters ? 'সীমার মধ্যে' : 'সীমার বাইরে'}`,
                    `Distance from campus: ${formatNumLoc(testDistance)} meters — ${testDistance <= radiusMeters ? 'Inside boundary' : 'Outside boundary'}`
                  )}
                </span>
              ) : (
                <span className="text-[11px] text-slate-500">
                  {pickLang(
                    'আপনার ডিভাইস থেকে ক্যাম্পাসের দূরত্ব পরিমাপ করুন',
                    'Measure current distance from your device to campus'
                  )}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={handleTestDistance}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 font-semibold hover:bg-slate-200 flex-shrink-0"
            >
              {pickLang('দূরত্ব পরীক্ষা', 'Test Distance')}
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
              {pickLang('বাতিল', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 rounded-xl font-bold bg-emerald-600 text-white hover:bg-emerald-700 shadow-md flex items-center space-x-1.5"
            >
              <Save className="w-4 h-4" />
              <span>
                {isSaving
                  ? pickLang('সংরক্ষণ হচ্ছে...', 'Saving...')
                  : pickLang('ক্যাম্পাস জিপিএস সংরক্ষণ করুন', 'Save Campus GPS')}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
