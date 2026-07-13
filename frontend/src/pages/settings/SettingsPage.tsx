import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '@/hooks/useLanguage';
import { useAuth } from '@/hooks/useAuth';
import { changePassword } from '@/services/user.service';
import { getSettings, updateSettings } from '@/services/setting.service';
import { toast } from 'sonner';
import { 
  Settings, 
  Globe, 
  Shield, 
  Info
} from 'lucide-react';

export function SettingsPage() {
  const { t } = useTranslation();
  const { language, changeLanguage } = useLanguage();
  const { user } = useAuth();
  
  const [activeTab, setActiveTab] = useState<'general' | 'security' | 'about'>('general');
  
  // Settings values from backend
  const [companyName, setCompanyName] = useState('Harsiddha Finance');
  const [financialYearPrefix, setFinancialYearPrefix] = useState('HF');
  const [defaultInterestRate, setDefaultInterestRate] = useState('15');
  const [settingsLanguage, setSettingsLanguage] = useState('EN');
  const [isLoading, setIsLoading] = useState(true);

  // Initial data for dirty checking
  const [initialData, setInitialData] = useState({
    companyName: 'Harsiddha Finance',
    financialYearPrefix: 'HF',
    defaultInterestRate: '15',
    settingsLanguage: 'EN',
  });

  // Password state
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  // Modal state for unsaved changes warning
  const [showDiscardModal, setShowDiscardModal] = useState<{ show: boolean, targetTab: 'general' | 'security' | 'about' | null }>({ show: false, targetTab: null });

  useEffect(() => {
    const fetchSettingsData = async () => {
      setIsLoading(true);
      try {
        const data = await getSettings();
        const cName = data.COMPANY_NAME || 'Harsiddha Finance';
        const fyPref = data.FY_PREFIX || 'HF';
        const intRate = data.DEFAULT_INTEREST_RATE || '15';
        const lang = data.LANGUAGE || 'EN';
        
        setCompanyName(cName);
        setFinancialYearPrefix(fyPref);
        setDefaultInterestRate(intRate);
        setSettingsLanguage(lang);
        
        setInitialData({
          companyName: cName,
          financialYearPrefix: fyPref,
          defaultInterestRate: intRate,
          settingsLanguage: lang,
        });
      } catch (err) {
        console.error('Failed to fetch settings', err);
        toast.error('Failed to load settings');
      } finally {
        setIsLoading(false);
      }
    };
    fetchSettingsData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Dirty state checks
  const isGeneralDirty = 
    companyName !== initialData.companyName ||
    financialYearPrefix !== initialData.financialYearPrefix ||
    defaultInterestRate !== initialData.defaultInterestRate ||
    settingsLanguage !== initialData.settingsLanguage;

  const isSecurityDirty = oldPassword !== '' || newPassword !== '' || confirmNewPassword !== '';
  const isDirty = (activeTab === 'general' && isGeneralDirty) || (activeTab === 'security' && isSecurityDirty);

  // Browser refresh/close warning
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = 'You have unsaved changes. Save before leaving?';
        return e.returnValue;
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const saveGeneralSettings = async () => {
    try {
      await updateSettings({
        COMPANY_NAME: companyName,
        FY_PREFIX: financialYearPrefix,
        DEFAULT_INTEREST_RATE: defaultInterestRate,
        LANGUAGE: settingsLanguage
      });
      toast.success(t("settings.savedSuccessfully") || "Settings saved successfully");
      
      setInitialData({
        companyName,
        financialYearPrefix,
        defaultInterestRate,
        settingsLanguage,
      });
      return true;
    } catch (err: any) {
      toast.error(err.message || 'Failed to save settings');
      return false;
    }
  };

  const savePasswordSettings = async () => {
    if (newPassword !== confirmNewPassword) {
      toast.error(t('messages.newPasswordsDoNotMatch') || "New passwords do not match");
      return false;
    }
    
    setIsChangingPassword(true);
    try {
      await changePassword({
        old_password: oldPassword,
        new_password: newPassword
      });
      toast.success(t('messages.passwordChangedSuccessfully') || "Password changed successfully");
      setOldPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      return true;
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Failed to change password");
      return false;
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (activeTab === 'general') {
      await saveGeneralSettings();
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    await savePasswordSettings();
  };

  const handleTabChange = (tab: 'general' | 'security' | 'about') => {
    if (isDirty) {
      setShowDiscardModal({ show: true, targetTab: tab });
    } else {
      setActiveTab(tab);
    }
  };

  const handleModalSave = async () => {
    let success = false;
    if (activeTab === 'general') {
      success = await saveGeneralSettings();
    } else if (activeTab === 'security') {
      success = await savePasswordSettings();
    }
    
    if (success) {
      if (showDiscardModal.targetTab) {
        setActiveTab(showDiscardModal.targetTab);
      }
      setShowDiscardModal({ show: false, targetTab: null });
    }
  };

  const handleModalDiscard = () => {
    if (activeTab === 'general') {
      setCompanyName(initialData.companyName);
      setFinancialYearPrefix(initialData.financialYearPrefix);
      setDefaultInterestRate(initialData.defaultInterestRate);
      setSettingsLanguage(initialData.settingsLanguage);
    } else if (activeTab === 'security') {
      setOldPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
    }
    
    if (showDiscardModal.targetTab) {
      setActiveTab(showDiscardModal.targetTab);
    }
    setShowDiscardModal({ show: false, targetTab: null });
  };

  const handleResetGeneral = () => {
    if (window.confirm("Are you sure? Unsaved changes in this category will be lost.")) {
      setCompanyName(initialData.companyName);
      setFinancialYearPrefix(initialData.financialYearPrefix);
      setDefaultInterestRate(initialData.defaultInterestRate);
      setSettingsLanguage(initialData.settingsLanguage);
    }
  };

  const handleResetSecurity = () => {
    if (window.confirm("Are you sure? Unsaved password fields will be cleared.")) {
      setOldPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
    }
  };

  return (
    <div className="max-w-[1400px] w-full mx-auto px-6 sm:px-8 py-8 animate-fade-in space-y-6">
      
      {/* Header */}
      <div className="border-b border-gray-200 pb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center">
        <div>
          <div className="flex items-center gap-3">
            <Settings className="w-9 h-9 text-teal-600" />
            <h1 className="text-3xl font-bold text-gray-900">Settings</h1>
            <span className="px-2.5 py-0.5 text-xs font-semibold bg-teal-50 text-teal-800 rounded-full border border-teal-200 shadow-sm">
              Version 2.0.0
            </span>
          </div>
          <p className="text-base text-gray-500 mt-1.5">Manage application configuration</p>
        </div>
      </div>

      {/* Sticky Top Horizontal Navigation Tabs */}
      <div className="sticky top-0 bg-white/95 backdrop-blur-sm z-30 border-b border-gray-200 py-3 overflow-x-auto scrollbar-none">
        <div className="flex gap-3 min-w-max px-1">
          <button 
            onClick={() => handleTabChange('general')}
            className={`flex items-center h-11 px-6 text-sm font-semibold rounded-full transition-all duration-200 ${
              activeTab === 'general' 
                ? 'bg-teal-600 text-white shadow-md' 
                : 'text-gray-600 bg-gray-100 hover:bg-gray-200 hover:text-gray-900'
            }`}
          >
            <Globe className="w-4 h-4 mr-2" />
            ⚙ {t('settings.general')}
          </button>
          <button 
            onClick={() => handleTabChange('security')}
            className={`flex items-center h-11 px-6 text-sm font-semibold rounded-full transition-all duration-200 ${
              activeTab === 'security' 
                ? 'bg-teal-600 text-white shadow-md' 
                : 'text-gray-600 bg-gray-100 hover:bg-gray-200 hover:text-gray-900'
            }`}
          >
            <Shield className="w-4 h-4 mr-2" />
            🔒 {t('settings.security')}
          </button>
          <button 
            onClick={() => handleTabChange('about')}
            className={`flex items-center h-11 px-6 text-sm font-semibold rounded-full transition-all duration-200 ${
              activeTab === 'about' 
                ? 'bg-teal-600 text-white shadow-md' 
                : 'text-gray-600 bg-gray-100 hover:bg-gray-200 hover:text-gray-900'
            }`}
          >
            <Info className="w-4 h-4 mr-2" />
            ℹ About System
          </button>
        </div>
      </div>

      {/* Content Area */}
      <div className="w-full">
        {isLoading ? (
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-12 flex justify-center items-center">
            <div className="flex items-center gap-3">
              <div className="w-6 h-6 border-2 border-teal-600 border-t-transparent rounded-full animate-spin"></div>
              <span className="text-gray-500 font-semibold">{t('common.loading')}</span>
            </div>
          </div>
        ) : (
          <>
            {activeTab === 'general' && (
              <form onSubmit={handleSave} className="space-y-6">
                
                {/* Language Settings Card */}
                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-8 space-y-4">
                  <h2 className="text-22px font-bold text-gray-900 border-b border-gray-100 pb-3">
                    Language Settings
                  </h2>
                  <div className="max-w-md">
                    <label className="block text-[14px] font-semibold text-gray-700 mb-2">
                      {t('settings.systemLanguage')}
                    </label>
                    
                    {/* Segmented Control */}
                    <div className="flex bg-gray-100 p-1 rounded-xl w-60 border border-gray-200">
                      <button
                        type="button"
                        onClick={() => {
                          changeLanguage('en');
                          setSettingsLanguage('EN');
                        }}
                        className={`flex-1 flex items-center justify-center h-9 text-[14px] font-semibold rounded-lg transition-all duration-150 ${
                          language === 'en' 
                            ? 'bg-white text-teal-700 shadow-sm' 
                            : 'text-gray-500 hover:text-gray-900'
                        }`}
                      >
                        {t('settings.english')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          changeLanguage('gu');
                          setSettingsLanguage('GU');
                        }}
                        className={`flex-1 flex items-center justify-center h-9 text-[14px] font-semibold rounded-lg transition-all duration-150 ${
                          language === 'gu' 
                            ? 'bg-white text-teal-700 shadow-sm' 
                            : 'text-gray-500 hover:text-gray-900'
                        }`}
                      >
                        {t('settings.gujarati')}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Company Info Card */}
                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-8 space-y-6">
                  <h2 className="text-22px font-bold text-gray-900 border-b border-gray-100 pb-3">
                    Company Information
                  </h2>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-[14px] font-semibold text-gray-700 mb-2">
                        {t('settings.companyName')}
                      </label>
                      <input 
                        type="text" 
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        disabled={user?.role !== 'ADMIN'}
                        className="w-full h-12 px-4 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/50 focus:border-teal-500 bg-white disabled:opacity-50 disabled:bg-gray-50 transition-all text-sm text-gray-900" 
                      />
                    </div>
                    
                    <div>
                      <label className="block text-[14px] font-semibold text-gray-700 mb-2">
                        Branch Name
                      </label>
                      <input 
                        type="text" 
                        value="Main Branch" 
                        disabled 
                        className="w-full h-12 px-4 border border-gray-200 rounded-xl bg-gray-50 text-gray-400 text-sm focus:outline-none"
                      />
                    </div>
                    
                    <div>
                      <label className="block text-[14px] font-semibold text-gray-700 mb-2">
                        GST Number
                      </label>
                      <input 
                        type="text" 
                        value="24AAACH1234H1Z1" 
                        disabled 
                        className="w-full h-12 px-4 border border-gray-200 rounded-xl bg-gray-50 text-gray-400 text-sm focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[14px] font-semibold text-gray-700 mb-2">
                        PAN Number
                      </label>
                      <input 
                        type="text" 
                        value="ABCDE1234F" 
                        disabled 
                        className="w-full h-12 px-4 border border-gray-200 rounded-xl bg-gray-50 text-gray-400 text-sm focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Financial Defaults Card */}
                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-8 space-y-6">
                  <h2 className="text-22px font-bold text-gray-900 border-b border-gray-100 pb-3">
                    Financial Defaults
                  </h2>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-[14px] font-semibold text-gray-700 mb-2">
                        Default Interest Rate (%)
                      </label>
                      <input 
                        type="number" 
                        step="0.01"
                        min="0"
                        max="100"
                        value={defaultInterestRate}
                        onChange={(e) => setDefaultInterestRate(e.target.value)}
                        disabled={user?.role !== 'ADMIN'}
                        className="w-full h-12 px-4 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/50 focus:border-teal-500 bg-white disabled:opacity-50 disabled:bg-gray-50 transition-all text-sm text-gray-900" 
                      />
                    </div>

                    <div>
                      <label className="block text-[14px] font-semibold text-gray-700 mb-2">
                        {t('settings.financialYearPrefix')}
                      </label>
                      <input 
                        type="text" 
                        value={financialYearPrefix}
                        onChange={(e) => setFinancialYearPrefix(e.target.value)}
                        disabled={user?.role !== 'ADMIN'}
                        className="w-full h-12 px-4 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/50 focus:border-teal-500 bg-white disabled:opacity-50 disabled:bg-gray-50 transition-all text-sm text-gray-900" 
                      />
                    </div>

                    <div>
                      <label className="block text-[14px] font-semibold text-gray-700 mb-2">
                        Currency
                      </label>
                      <input 
                        type="text" 
                        value="INR (₹)" 
                        disabled 
                        className="w-full h-12 px-4 border border-gray-200 rounded-xl bg-gray-50 text-gray-400 text-sm focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Sticky Save Area */}
                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 flex justify-end gap-3 sticky bottom-4 z-10">
                  <button
                    type="button"
                    onClick={handleResetGeneral}
                    disabled={user?.role !== 'ADMIN'}
                    className="px-6 py-2.5 border border-gray-300 text-sm font-semibold text-gray-700 rounded-xl hover:bg-gray-50 transition-colors disabled:opacity-50"
                  >
                    Reset
                  </button>
                  <button
                    type="submit"
                    disabled={user?.role !== 'ADMIN'}
                    className="px-6 py-2.5 bg-teal-600 text-white font-semibold rounded-xl shadow-sm hover:bg-teal-700 transition-colors disabled:opacity-50 text-sm"
                  >
                    {t('common.saveChanges')}
                  </button>
                </div>
              </form>
            )}

            {activeTab === 'security' && (
              <form onSubmit={handleChangePassword} className="space-y-6">
                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-8 space-y-6">
                  <h2 className="text-22px font-bold text-gray-900 border-b border-gray-100 pb-3">
                    Security Settings
                  </h2>
                  
                  <div className="space-y-5 max-w-lg">
                    <div>
                      <label className="block text-[14px] font-semibold text-gray-700 mb-2">Old Password</label>
                      <input
                        type="password"
                        required
                        value={oldPassword}
                        onChange={(e) => setOldPassword(e.target.value)}
                        className="w-full h-12 px-4 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/50 focus:border-teal-500 bg-white text-sm text-gray-900"
                      />
                    </div>

                    <div>
                      <label className="block text-[14px] font-semibold text-gray-700 mb-2">New Password</label>
                      <input
                        type="password"
                        required
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full h-12 px-4 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/50 focus:border-teal-500 bg-white text-sm text-gray-900"
                      />
                    </div>

                    <div>
                      <label className="block text-[14px] font-semibold text-gray-700 mb-2">Confirm New Password</label>
                      <input
                        type="password"
                        required
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        className="w-full h-12 px-4 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/50 focus:border-teal-500 bg-white text-sm text-gray-900"
                      />
                    </div>
                  </div>
                </div>

                {/* Sticky Save Area */}
                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 flex justify-end gap-3 sticky bottom-4 z-10">
                  <button
                    type="button"
                    onClick={handleResetSecurity}
                    className="px-6 py-2.5 border border-gray-300 text-sm font-semibold text-gray-700 rounded-xl hover:bg-gray-50 transition-colors"
                  >
                    Reset
                  </button>
                  <button
                    type="submit"
                    disabled={isChangingPassword}
                    className="px-6 py-2.5 bg-teal-600 text-white font-semibold rounded-xl shadow-sm hover:bg-teal-700 transition-colors disabled:opacity-50 text-sm"
                  >
                    {isChangingPassword ? 'Changing...' : 'Update Password'}
                  </button>
                </div>
              </form>
            )}

            {activeTab === 'about' && (
              <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-8 animate-fade-in space-y-8">
                <h2 className="text-22px font-bold text-gray-900 border-b border-gray-100 pb-3">
                  About System
                </h2>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl bg-gray-50 border border-gray-200 rounded-2xl p-6">
                  <div className="flex flex-col border-b md:border-b-0 md:border-r border-gray-200/60 pb-3 md:pb-0 md:pr-6">
                    <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">System Name</span>
                    <span className="text-base font-bold text-gray-900 mt-1">Harsiddha Finance</span>
                  </div>
                  <div className="flex flex-col pb-3 md:pb-0">
                    <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Version</span>
                    <span className="text-base font-bold text-gray-900 mt-1">2.0.0</span>
                  </div>
                  <div className="flex flex-col border-t border-gray-200/60 pt-3 border-b md:border-b-0 md:border-r md:pr-6 pb-3 md:pb-0">
                    <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Build</span>
                    <span className="text-base font-bold text-gray-900 mt-1">Production</span>
                  </div>
                  <div className="flex flex-col border-t border-gray-200/60 pt-3">
                    <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Environment</span>
                    <span className="text-base font-bold text-gray-900 mt-1">Production</span>
                  </div>
                  <div className="flex flex-col border-t border-gray-200/60 pt-3 border-r border-gray-200/60 pr-6 col-span-1">
                    <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Database</span>
                    <span className="text-base font-bold text-emerald-600 mt-1 flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
                      Connected
                    </span>
                  </div>
                </div>

                <div className="mt-8 text-center text-xs text-gray-400">
                  Developed by Shashwat Infotech • © 2026 All Rights Reserved
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Discard Confirmation Modal */}
      {showDiscardModal.show && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 transition-opacity animate-fade-in">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-2xl animate-scale-up">
            <h3 className="text-lg font-bold text-gray-900 mb-2">Unsaved Changes</h3>
            <p className="text-sm text-gray-500 mb-6">
              You have unsaved changes. Do you want to save them before leaving?
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowDiscardModal({ show: false, targetTab: null })}
                className="px-4 py-2 border border-gray-300 text-sm font-medium text-gray-700 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleModalDiscard}
                className="px-4 py-2 bg-red-50 text-red-600 border border-red-200 text-sm font-medium rounded-lg hover:bg-red-100"
              >
                Discard
              </button>
              <button
                onClick={handleModalSave}
                className="px-4 py-2 bg-teal-600 text-white text-sm font-medium rounded-lg hover:bg-teal-700"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
