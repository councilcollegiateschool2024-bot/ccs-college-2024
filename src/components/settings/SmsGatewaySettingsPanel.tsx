import React, { useEffect, useState, useCallback } from 'react';
import { useSchool } from '../../context/SchoolContext';
import {
  smsService,
  SmsDispatchLogItem,
  SmsGatewaySettingsResponse,
  SmsTestResponse,
  getStoredAuthToken,
} from '../../utils/apiClient';
import {
  MIRROR_KEYS,
  readMirrorFromIdb,
  readMirrorJson,
  writeMirrorSyncAndIdb,
} from '../../utils/persistentMirror';
import { BangladeshPhoneInput } from '../common/BangladeshPhoneInput';
import {
  MessageSquare,
  KeyRound,
  Send,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Save,
  RefreshCw,
  ShieldCheck,
  Radio,
  Trash2,
  Clock,
} from 'lucide-react';

export const SmsGatewaySettingsPanel: React.FC = () => {
  const { currentUser, language, pickLang, formatNumLoc } = useSchool();
  const token = currentUser?.token || getStoredAuthToken();

  const cachedSmsMeta = readMirrorJson<SmsGatewaySettingsResponse | null>(
    MIRROR_KEYS.smsSettings,
    [],
    null
  );

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  const [settingsMeta, setSettingsMeta] = useState<SmsGatewaySettingsResponse | null>(cachedSmsMeta);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [senderId, setSenderId] = useState(cachedSmsMeta?.senderId || '8809612460627');
  const [automatedSmsEnabled, setAutomatedSmsEnabled] = useState(cachedSmsMeta?.automatedSmsEnabled ?? true);
  const [autoAbsentSmsEnabled, setAutoAbsentSmsEnabled] = useState(cachedSmsMeta?.autoAbsentSmsEnabled ?? true);
  const [autoFeeSmsEnabled, setAutoFeeSmsEnabled] = useState(cachedSmsMeta?.autoFeeSmsEnabled ?? true);

  const [saveFeedback, setSaveFeedback] = useState<{ text: string; isError?: boolean } | null>(null);

  // Test SMS state
  const [testPhone, setTestPhone] = useState('');
  const [testMessage, setTestMessage] = useState(
    'Test SMS from Council Collegiate School and College (SMSGat Gateway).'
  );
  const [testResult, setTestResult] = useState<SmsTestResponse | null>(null);
  const [testError, setTestError] = useState<string | null>(null);

  const mirrorSafeSmsSettings = useCallback((data: SmsGatewaySettingsResponse) => {
    const safeSnapshot: Partial<SmsGatewaySettingsResponse> = {
      success: true,
      configured: Boolean(data.configured),
      source: data.source,
      hasApiKey: Boolean(data.hasApiKey),
      maskedApiKey: data.maskedApiKey || '',
      senderId: data.senderId || '8809612460627',
      automatedSmsEnabled: data.automatedSmsEnabled ?? true,
      autoAbsentSmsEnabled: data.autoAbsentSmsEnabled ?? true,
      autoFeeSmsEnabled: data.autoFeeSmsEnabled ?? true,
      updatedAt: data.updatedAt || null,
      updatedBy: data.updatedBy || null,
    };
    writeMirrorSyncAndIdb(MIRROR_KEYS.smsSettings, safeSnapshot);
  }, []);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const idbFallback = await readMirrorFromIdb<SmsGatewaySettingsResponse>(MIRROR_KEYS.smsSettings);
      const data = await smsService.getSettings(token, language);
      setSettingsMeta(data);
      const effectiveSender =
        data.senderId && !data.senderId.startsWith('sms_sandbox_test_')
          ? data.senderId
          : idbFallback?.senderId || '8809612460627';
      setSenderId(effectiveSender);
      setAutomatedSmsEnabled(data.automatedSmsEnabled ?? idbFallback?.automatedSmsEnabled ?? true);
      setAutoAbsentSmsEnabled(data.autoAbsentSmsEnabled ?? idbFallback?.autoAbsentSmsEnabled ?? true);
      setAutoFeeSmsEnabled(data.autoFeeSmsEnabled ?? idbFallback?.autoFeeSmsEnabled ?? true);
      setApiKeyInput('');
      mirrorSafeSmsSettings({ ...data, senderId: effectiveSender });
    } catch (err: any) {
      const idbFallback = await readMirrorFromIdb<SmsGatewaySettingsResponse>(MIRROR_KEYS.smsSettings);
      if (idbFallback) {
        setSettingsMeta((prev) => prev || idbFallback);
        setSenderId(idbFallback.senderId || '8809612460627');
        setAutomatedSmsEnabled(idbFallback.automatedSmsEnabled ?? true);
        setAutoAbsentSmsEnabled(idbFallback.autoAbsentSmsEnabled ?? true);
        setAutoFeeSmsEnabled(idbFallback.autoFeeSmsEnabled ?? true);
      } else {
        setSaveFeedback({
          text:
            err?.message ||
            pickLang('এসএমএস গেটওয়ে সেটিংস লোড করা যায়নি।', 'Failed to load SMS gateway settings.'),
          isError: true,
        });
      }
    } finally {
      setLoading(false);
    }
  }, [token, language, pickLang, mirrorSafeSmsSettings]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveFeedback(null);
    try {
      const res = await smsService.saveSettings(
        {
          ...(apiKeyInput.trim() ? { apiKey: apiKeyInput.trim() } : {}),
          senderId: senderId.trim() || '8809612460627',
          automatedSmsEnabled,
          autoAbsentSmsEnabled,
          autoFeeSmsEnabled,
        },
        token,
        language
      );
      setSettingsMeta(res);
      setSenderId(res.senderId || '8809612460627');
      setApiKeyInput('');
      mirrorSafeSmsSettings(res);
      setSaveFeedback({
        text:
          res.message ||
          pickLang('SMSGat গেটওয়ে সেটিংস সফলভাবে সংরক্ষিত হয়েছে।', 'SMSGat gateway settings saved successfully.'),
      });
    } catch (err: any) {
      setSaveFeedback({
        text:
          err?.message ||
          pickLang('সেটিংস সংরক্ষণ করতে সমস্যা হয়েছে।', 'Failed to save SMS gateway settings.'),
        isError: true,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleClearApiKey = async () => {
    setSaving(true);
    setSaveFeedback(null);
    try {
      const res = await smsService.saveSettings({ clearApiKey: true }, token, language);
      setSettingsMeta(res);
      setApiKeyInput('');
      mirrorSafeSmsSettings(res);
      setSaveFeedback({
        text: pickLang('সংরক্ষিত API Key মুছে ফেলা হয়েছে।', 'Saved API key cleared.'),
      });
    } catch (err: any) {
      setSaveFeedback({
        text: err?.message || pickLang('API Key মুছে ফেলা যায়নি।', 'Failed to clear API key.'),
        isError: true,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSendTestSms = async (e: React.FormEvent) => {
    e.preventDefault();
    setTesting(true);
    setTestResult(null);
    setTestError(null);
    try {
      const res = await smsService.sendTestSms(
        {
          phone: testPhone.trim(),
          message: testMessage.trim(),
          ...(apiKeyInput.trim() ? { apiKeyOverride: apiKeyInput.trim() } : {}),
          ...(senderId.trim() ? { senderIdOverride: senderId.trim() } : {}),
        },
        token,
        language
      );
      setTestResult(res);
      if (res.recentLogs) {
        setSettingsMeta((prev) => (prev ? { ...prev, recentLogs: res.recentLogs! } : prev));
      }
    } catch (err: any) {
      setTestError(
        err?.message ||
          pickLang('টেস্ট এসএমএস পাঠানো যায়নি।', 'Failed to send test SMS.')
      );
    } finally {
      setTesting(false);
    }
  };

  const getTriggerBadge = (type: SmsDispatchLogItem['triggerType']) => {
    switch (type) {
      case 'test':
        return { label: pickLang('টেস্ট', 'Test'), cls: 'bg-sky-100 text-sky-900 border-sky-200' };
      case 'auto_absent':
        return { label: pickLang('অটো অনুপস্থিত', 'Auto Absent'), cls: 'bg-amber-100 text-amber-900 border-amber-200' };
      case 'auto_fee':
        return { label: pickLang('অটো ফি রসিদ', 'Auto Fee'), cls: 'bg-emerald-100 text-emerald-900 border-emerald-200' };
      case 'notice':
        return { label: pickLang('নোটিশ', 'Notice'), cls: 'bg-indigo-100 text-indigo-900 border-indigo-200' };
      case 'otp':
        return { label: 'OTP', cls: 'bg-purple-100 text-purple-900 border-purple-200' };
      default:
        return { label: pickLang('ম্যানুয়াল', 'Manual'), cls: 'bg-slate-100 text-slate-800 border-slate-200' };
    }
  };

  return (
    <div className="space-y-5" data-testid="sms-gateway-settings-panel">
      {/* Header Status Summary */}
      <div className="bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-900 text-white rounded-2xl p-5 border border-emerald-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 bg-emerald-800/80 border border-emerald-600/60 rounded-xl text-amber-300 flex-shrink-0">
            <MessageSquare className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold flex items-center gap-2 flex-wrap">
              <span>{pickLang('SMS Gateway Settings (SMSGat REST API)', 'SMS Gateway Settings (SMSGat REST API)')}</span>
              <span
                data-testid="sms-gateway-status-badge"
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                  settingsMeta?.configured
                    ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50'
                    : 'bg-amber-500/20 text-amber-200 border-amber-400/50'
                }`}
              >
                {settingsMeta?.configured
                  ? pickLang('সক্রিয় (API Key সেট করা আছে)', 'Configured & Active')
                  : pickLang('কনফিগার করা নেই', 'Not Configured')}
              </span>
            </h2>
            <p className="text-xs text-emerald-200 mt-1">
              {pickLang(
                'SMSGat প্রোডাকশন API Key, Sender ID এবং স্বয়ংক্রিয় অনুপস্থিতি ও ফি পরিশোধ এসএমএস কনফিগার করুন।',
                'Configure your SMSGat Production API Secret Key, Sender ID, and automated Absent/Fee SMS notifications.'
              )}
            </p>
            <div className="flex flex-wrap items-center gap-3 mt-2 text-[11px] text-emerald-100 font-mono">
              <span>Endpoint: https://api.smsgat.com/api/v1/sms/send</span>
              <span>•</span>
              <span>Sender ID: {senderId || '8809612460627'}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={loadSettings}
          disabled={loading}
          className="px-3.5 py-2 bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer self-start sm:self-center"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{pickLang('রিফ্রেশ', 'Refresh')}</span>
        </button>
      </div>

      {saveFeedback && (
        <div
          role="status"
          className={`p-3.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 ${
            saveFeedback.isError
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <span className="flex items-center gap-2">
            {saveFeedback.isError ? (
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 flex-shrink-0" />
            )}
            <span>{saveFeedback.text}</span>
          </span>
          <button type="button" onClick={() => setSaveFeedback(null)} className="cursor-pointer px-1">
            ✕
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Left Card: SMSGat Configuration Form */}
        <form
          onSubmit={handleSaveSettings}
          className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xs"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-emerald-700" />
              <h3 className="text-sm font-extrabold text-slate-900">
                {pickLang('SMSGat এপিআই ও অটোমেশন কনফিগারেশন', 'SMSGat API & Automation Settings')}
              </h3>
            </div>
            {settingsMeta?.hasApiKey && (
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                {settingsMeta.maskedApiKey}
              </span>
            )}
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {pickLang('SMSGat প্রোডাকশন API Secret Key', 'SMSGat Production API Secret Key')}
              </label>
              <div className="relative flex items-center">
                <input
                  type={showApiKey ? 'text' : 'password'}
                  data-testid="smsgat-api-key-input"
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  placeholder={
                    settingsMeta?.hasApiKey
                      ? pickLang(
                          `সংরক্ষিত কী (${settingsMeta.maskedApiKey}) — পরিবর্তন করতে নতুন কী লিখুন`,
                          `Saved key (${settingsMeta.maskedApiKey}) — enter new key to replace`
                        )
                      : pickLang('আপনার SMSGat Bearer API Secret Key লিখুন...', 'Enter your SMSGat Bearer API Secret Key...')
                  }
                  autoComplete="off"
                  className="w-full pr-20 pl-3 py-2.5 border border-slate-300 rounded-xl font-mono text-xs focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowApiKey((v) => !v)}
                  className="absolute right-2 px-2 py-1 text-slate-500 hover:text-slate-800 cursor-pointer flex items-center gap-1 text-[11px] font-semibold"
                  aria-label={showApiKey ? 'Hide API Key' : 'Show API Key'}
                >
                  {showApiKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                {pickLang(
                  'নিরাপত্তার স্বার্থে সংরক্ষিত API Key সার্ভারের বাইরে ব্রাউজারে পুনরায় প্রদর্শিত হয় না।',
                  'For security, saved secret keys remain server-side and are only shown masked.'
                )}
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1 flex-wrap">
                <label className="block font-bold text-slate-700">
                  {pickLang('অনুমোদিত Sender ID', 'Assigned Sender ID')}
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSenderId('CCS&C')}
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border cursor-pointer ${
                      senderId === 'CCS&C'
                        ? 'bg-emerald-800 text-white border-emerald-900'
                        : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    CCS&amp;C
                  </button>
                  <button
                    type="button"
                    onClick={() => setSenderId('8809612460627')}
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border cursor-pointer ${
                      senderId === '8809612460627'
                        ? 'bg-emerald-800 text-white border-emerald-900'
                        : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    8809612460627
                  </button>
                </div>
              </div>
              <input
                type="text"
                data-testid="smsgat-sender-id-input"
                value={senderId}
                onChange={(e) => setSenderId(e.target.value)}
                placeholder="CCS&C"
                required
                className="w-full px-3 py-2.5 border border-slate-300 rounded-xl font-mono text-xs font-bold focus:ring-2 focus:ring-emerald-600 focus:outline-none"
              />
            </div>

            {/* Automated SMS Master Toggle */}
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="font-extrabold text-slate-900 flex items-center gap-1.5">
                    <Radio className="w-4 h-4 text-emerald-700" />
                    <span>{pickLang('স্বয়ংক্রিয় এসএমএস (Automated SMS)', 'Automated SMS Notifications')}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {pickLang(
                      'চালু থাকলে শিক্ষার্থী অনুপস্থিতি এবং ফি পরিশোধের সাথে সাথে স্বয়ংক্রিয় SMS যাবে।',
                      'When ON, SMS notifications send automatically on student absence & fee payments.'
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="smsgat-automated-toggle"
                  onClick={() => setAutomatedSmsEnabled((v) => !v)}
                  className={`px-3.5 py-1.5 rounded-xl font-extrabold text-xs border transition-colors cursor-pointer flex-shrink-0 ${
                    automatedSmsEnabled
                      ? 'bg-emerald-800 text-white border-emerald-900'
                      : 'bg-white text-slate-600 border-slate-300'
                  }`}
                >
                  {automatedSmsEnabled ? pickLang('চালু (ON) ✓', 'ON ✓') : pickLang('বন্ধ (OFF)', 'OFF')}
                </button>
              </div>

              {automatedSmsEnabled && (
                <div className="pt-2 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label className="flex items-center justify-between gap-2 p-2 bg-white rounded-lg border border-slate-200 cursor-pointer">
                    <span className="font-semibold text-slate-700">
                      {pickLang('অনুপস্থিতি অ্যালার্ট SMS', 'Absence Alert SMS')}
                    </span>
                    <input
                      type="checkbox"
                      checked={autoAbsentSmsEnabled}
                      onChange={(e) => setAutoAbsentSmsEnabled(e.target.checked)}
                      className="rounded text-emerald-700 focus:ring-emerald-600"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 p-2 bg-white rounded-lg border border-slate-200 cursor-pointer">
                    <span className="font-semibold text-slate-700">
                      {pickLang('ফি পরিশোধ রসিদ SMS', 'Fee Payment SMS')}
                    </span>
                    <input
                      type="checkbox"
                      checked={autoFeeSmsEnabled}
                      onChange={(e) => setAutoFeeSmsEnabled(e.target.checked)}
                      className="rounded text-emerald-700 focus:ring-emerald-600"
                    />
                  </label>
                </div>
              )}
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
            {settingsMeta?.source === 'admin_settings' ? (
              <button
                type="button"
                onClick={handleClearApiKey}
                disabled={saving}
                className="px-3 py-2 text-rose-700 hover:bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{pickLang('সংরক্ষিত কী মুছুন', 'Clear Saved Key')}</span>
              </button>
            ) : (
              <span className="text-[11px] text-slate-500 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                <span>{pickLang('সার্ভার-সাইড এনক্রিপ্টেড স্টোরেজ', 'Server-side secure storage')}</span>
              </span>
            )}

            <button
              type="submit"
              disabled={saving}
              data-testid="smsgat-save-btn"
              className="px-5 py-2.5 bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Save className="w-4 h-4 text-amber-300" />
              <span>{saving ? pickLang('সংরক্ষণ হচ্ছে...', 'Saving...') : pickLang('সেটিংস সংরক্ষণ করুন', 'Save Settings')}</span>
            </button>
          </div>
        </form>

        {/* Right Card: Send Test SMS & API Response Viewer */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xs">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Send className="w-5 h-5 text-sky-700" />
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {pickLang('টেস্ট এসএমএস পাঠান (Send Test SMS)', 'Send Test SMS')}
              </h3>
              <p className="text-[11px] text-slate-500">
                {pickLang(
                  'একটি নম্বরে তাৎক্ষণিক টেস্ট বার্তা পাঠিয়ে SMSGat API রেসপন্স যাচাই করুন',
                  'Send a live test SMS to a single phone number and inspect the exact API response'
                )}
              </p>
            </div>
          </div>

          <form onSubmit={handleSendTestSms} className="space-y-3 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {pickLang('প্রাপক মোবাইল নম্বর (বাংলাদেশ) *', 'Recipient Phone Number (BD) *')}
              </label>
              <BangladeshPhoneInput
                id="smsgat-test-phone-input"
                required
                value={testPhone}
                onChange={(val) => setTestPhone(val)}
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {pickLang('টেস্ট বার্তা', 'Test Message')}
              </label>
              <textarea
                rows={3}
                data-testid="smsgat-test-message-input"
                value={testMessage}
                onChange={(e) => setTestMessage(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-sky-600 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={testing}
              data-testid="smsgat-send-test-btn"
              className="w-full py-2.5 px-4 bg-sky-700 hover:bg-sky-800 disabled:opacity-60 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>
                {testing
                  ? pickLang('SMSGat-এ পাঠানো হচ্ছে...', 'Sending via SMSGat...')
                  : pickLang('টেস্ট এসএমএস পাঠান (Send Test SMS)', 'Send Test SMS')}
              </span>
            </button>
          </form>

          {testError && (
            <div
              data-testid="smsgat-test-error"
              className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{testError}</span>
            </div>
          )}

          {testResult && (
            <div
              data-testid="smsgat-test-response-box"
              className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                testResult.success
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  : 'bg-amber-50 border-amber-300 text-amber-950'
              }`}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-extrabold flex items-center gap-1.5">
                  {testResult.success ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-amber-700" />
                  )}
                  <span>{testResult.message}</span>
                </span>
                <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-white border border-slate-200">
                  HTTP {testResult.upstreamStatus}
                </span>
              </div>
              <div className="text-[11px] font-mono text-slate-600">
                Recipient: {testResult.recipient} · Sender ID: {testResult.sender_id}
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500 mb-1">
                  {pickLang('SMSGat API রেসপন্স:', 'SMSGat API Response:')}
                </div>
                <pre className="p-2.5 bg-slate-900 text-emerald-300 rounded-lg text-[11px] font-mono overflow-x-auto max-h-44 whitespace-pre-wrap break-all">
                  {JSON.stringify(testResult.apiResponse ?? {}, null, 2)}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Recent SMS Dispatch Logs */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-emerald-700" />
            <h3 className="text-sm font-extrabold text-slate-900">
              {pickLang('সাম্প্রতিক এসএমএস ডেলিভারি লগ', 'Recent SMS Delivery Logs')}
            </h3>
          </div>
          <span className="text-[11px] font-bold text-slate-500">
            {pickLang(
              `মোট ${formatNumLoc(settingsMeta?.recentLogs?.length || 0)}টি রেকর্ড`,
              `${settingsMeta?.recentLogs?.length || 0} entries`
            )}
          </span>
        </div>

        {!settingsMeta?.recentLogs || settingsMeta.recentLogs.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            {pickLang('এখনো কোনো এসএমএস পাঠানো হয়নি।', 'No SMS dispatches recorded yet.')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-4 font-bold">{pickLang('সময়', 'Time')}</th>
                  <th className="py-2.5 px-4 font-bold">{pickLang('প্রাপক', 'Recipient')}</th>
                  <th className="py-2.5 px-4 font-bold">{pickLang('ধরন', 'Type')}</th>
                  <th className="py-2.5 px-4 font-bold">{pickLang('বার্তা', 'Message')}</th>
                  <th className="py-2.5 px-4 font-bold">{pickLang('অবস্থা', 'Status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {settingsMeta.recentLogs.slice(0, 20).map((log) => {
                  const badge = getTriggerBadge(log.triggerType);
                  return (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                        {new Date(log.timestamp).toLocaleString(language === 'bn' ? 'bn-BD' : 'en-US')}
                      </td>
                      <td className="py-2.5 px-4 font-mono font-bold text-slate-800 whitespace-nowrap">
                        {log.recipient}
                        {log.recipientName && (
                          <div className="text-[10px] font-sans font-normal text-slate-500">{log.recipientName}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-slate-700 max-w-xs truncate" title={log.messagePreview}>
                        {log.messagePreview}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span
                          className={`text-[10px] font-extrabold px-2 py-0.5 rounded border ${
                            log.status === 'sent'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-rose-50 text-rose-800 border-rose-200'
                          }`}
                        >
                          {log.status === 'sent' ? 'Sent ✓' : `Failed (${log.httpStatus || 'Err'})`}
                        </span>
                        {log.errorMessage && (
                          <div className="text-[10px] text-rose-600 max-w-[180px] truncate" title={log.errorMessage}>
                            {log.errorMessage}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
