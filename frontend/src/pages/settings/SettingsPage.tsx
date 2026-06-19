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
  Moon,
  Sun,
  Laptop,
  Info
} from 'lucide-react';

export function SettingsPage() {
  const { t } = useTranslation();
  const { language, changeLanguage } = useLanguage();
  const { user } = useAuth();
  
  const [activeTab, setActiveTab] = useState<'general' | 'security' | 'about'>('general');
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('light');
  
  // Settings values from backend
  const [companyName, setCompanyName] = useState('Harsiddha Finance');
  const [financialYearPrefix, setFinancialYearPrefix] = useState('HF');
  const [defaultInterestRate, setDefaultInterestRate] = useState('15');
  const [settingsLanguage, setSettingsLanguage] = useState('EN');
  const [isLoading, setIsLoading] = useState(true);

  // Password state
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  useEffect(() => {
    const fetchSettingsData = async () => {
      setIsLoading(true);
      try {
        const data = await getSettings();
        setCompanyName(data.COMPANY_NAME || 'Harsiddha Finance');
        setFinancialYearPrefix(data.FY_PREFIX || 'HF');
        setDefaultInterestRate(data.DEFAULT_INTEREST_RATE || '15');
        setSettingsLanguage(data.LANGUAGE || 'EN');
      } catch (err) {
        console.error('Failed to fetch settings', err);
        toast.error('Failed to load settings');
      } finally {
        setIsLoading(false);
      }
    };
    fetchSettingsData();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateSettings({
        COMPANY_NAME: companyName,
        FY_PREFIX: financialYearPrefix,
        DEFAULT_INTEREST_RATE: defaultInterestRate,
        LANGUAGE: settingsLanguage
      });
      toast.success(t("settings.savedSuccessfully"));
      
      // Reload latest values from backend
      const data = await getSettings();
      setCompanyName(data.COMPANY_NAME || 'Harsiddha Finance');
      setFinancialYearPrefix(data.FY_PREFIX || 'HF');
      setDefaultInterestRate(data.DEFAULT_INTEREST_RATE || '15');
      setSettingsLanguage(data.LANGUAGE || 'EN');
    } catch (err: any) {
      toast.error(err.message || 'Failed to save settings');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmNewPassword) {
      toast.error("New passwords do not match");
      return;
    }
    
    setIsChangingPassword(true);
    try {
      await changePassword({
        old_password: oldPassword,
        new_password: newPassword
      });
      toast.success("Password changed successfully");
      setOldPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Failed to change password");
    } finally {
      setIsChangingPassword(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-4xl mx-auto">
      <div className="flex items-center">
        <Settings className="w-6 h-6 mr-3 text-primary" />
        <h1 className="text-2xl font-bold text-foreground">{t('nav.settings')}</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Sidebar Nav for Settings */}
        <div className="col-span-1 space-y-2">
          <button 
            onClick={() => setActiveTab('general')}
            className={`w-full flex items-center px-4 py-3 font-medium rounded-lg transition-colors ${
              activeTab === 'general' ? 'bg-muted text-foreground' : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
            }`}
          >
            <Globe className="w-5 h-5 mr-3" />
            {t('settings.general')}
          </button>
          <button 
            onClick={() => setActiveTab('security')}
            className={`w-full flex items-center px-4 py-3 font-medium rounded-lg transition-colors ${
              activeTab === 'security' ? 'bg-muted text-foreground' : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
            }`}
          >
            <Shield className="w-5 h-5 mr-3" />
            {t('settings.security')}
          </button>
          <button 
            onClick={() => setActiveTab('about')}
            className={`w-full flex items-center px-4 py-3 font-medium rounded-lg transition-colors ${
              activeTab === 'about' ? 'bg-muted text-foreground' : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
            }`}
          >
            <Info className="w-5 h-5 mr-3" />
            About System
          </button>
        </div>

        {/* Settings Content */}
        <div className="col-span-1 md:col-span-2">
          {activeTab === 'general' && (
            <div className="bg-card rounded-xl border border-border shadow-sm p-6 animate-fade-in">
              <h2 className="text-lg font-bold border-b border-border pb-2 mb-6">{t('settings.generalSettings')}</h2>
              
              {isLoading ? (
                <div className="flex justify-center py-12">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
                    <span className="text-muted-foreground">{t('common.loading')}</span>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSave} className="space-y-6">
                  {/* Language Selection */}
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-3">
                      {t('settings.systemLanguage')}
                    </label>
                    <div className="grid grid-cols-2 gap-4">
                      <button
                        type="button"
                        onClick={() => {
                          changeLanguage('en');
                          setSettingsLanguage('EN');
                        }}
                        className={`flex items-center justify-center px-4 py-3 border rounded-lg transition-colors ${
                          settingsLanguage.toUpperCase() === 'EN' 
                            ? 'border-primary bg-primary/5 text-primary font-medium' 
                            : 'border-border bg-transparent text-muted-foreground hover:bg-muted'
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
                        className={`flex items-center justify-center px-4 py-3 border rounded-lg transition-colors ${
                          settingsLanguage.toUpperCase() === 'GU' 
                            ? 'border-primary bg-primary/5 text-primary font-medium' 
                            : 'border-border bg-transparent text-muted-foreground hover:bg-muted'
                        }`}
                      >
                        {t('settings.gujarati')}
                      </button>
                    </div>
                  </div>

                  {/* Theme Selection */}
                  <div className="pt-4 border-t border-border">
                    <label className="block text-sm font-medium text-foreground mb-3">
                      {t('settings.appearance')}
                    </label>
                    <div className="grid grid-cols-3 gap-4">
                      <button
                        type="button"
                        onClick={() => setTheme('light')}
                        className={`flex flex-col items-center justify-center p-4 border rounded-lg transition-colors ${
                          theme === 'light' 
                            ? 'border-primary bg-primary/5 text-primary font-medium' 
                            : 'border-border bg-transparent text-muted-foreground hover:bg-muted'
                        }`}
                      >
                        <Sun className="w-6 h-6 mb-2" />
                        {t('settings.light')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setTheme('dark')}
                        className={`flex flex-col items-center justify-center p-4 border rounded-lg transition-colors ${
                          theme === 'dark' 
                            ? 'border-primary bg-primary/5 text-primary font-medium' 
                            : 'border-border bg-transparent text-muted-foreground hover:bg-muted'
                        }`}
                      >
                        <Moon className="w-6 h-6 mb-2" />
                        {t('settings.dark')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setTheme('system')}
                        className={`flex flex-col items-center justify-center p-4 border rounded-lg transition-colors ${
                          theme === 'system' 
                            ? 'border-primary bg-primary/5 text-primary font-medium' 
                            : 'border-border bg-transparent text-muted-foreground hover:bg-muted'
                        }`}
                      >
                        <Laptop className="w-6 h-6 mb-2" />
                        {t('settings.system')}
                      </button>
                    </div>
                  </div>

                  {/* Company Info */}
                  <div className="pt-4 border-t border-border">
                    <h3 className="text-sm font-medium text-foreground mb-3">{t('settings.companyInfo')}</h3>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-xs text-muted-foreground mb-1">{t('settings.companyName')}</label>
                        <input 
                          type="text" 
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                          disabled={user?.role !== 'ADMIN'}
                          className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background disabled:opacity-50 disabled:bg-muted" 
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-muted-foreground mb-1">{t('settings.financialYearPrefix')}</label>
                        <input 
                          type="text" 
                          value={financialYearPrefix}
                          onChange={(e) => setFinancialYearPrefix(e.target.value)}
                          disabled={user?.role !== 'ADMIN'}
                          className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background disabled:opacity-50 disabled:bg-muted" 
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-muted-foreground mb-1">Default Interest Rate (%)</label>
                        <input 
                          type="number" 
                          step="0.01"
                          min="0"
                          max="100"
                          value={defaultInterestRate}
                          onChange={(e) => setDefaultInterestRate(e.target.value)}
                          disabled={user?.role !== 'ADMIN'}
                          className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background disabled:opacity-50 disabled:bg-muted" 
                        />
                      </div>
                    </div>
                  </div>

                  <div className="pt-6 border-t border-border flex justify-end">
                    <button
                      type="submit"
                      className="px-6 py-2 bg-primary text-primary-foreground font-medium rounded-md shadow-sm hover:bg-primary/90 transition-colors"
                    >
                      {t('common.saveChanges')}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {activeTab === 'security' && (
            <div className="bg-card rounded-xl border border-border shadow-sm p-6 animate-fade-in">
              <h2 className="text-lg font-bold border-b border-border pb-2 mb-6">Security Settings</h2>
              
              <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
                <h3 className="text-sm font-medium text-foreground mb-4">Change Password</h3>
                
                <div>
                  <label className="block text-sm font-medium mb-1">Old Password</label>
                  <input
                    type="password"
                    required
                    value={oldPassword}
                    onChange={(e) => setOldPassword(e.target.value)}
                    className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">New Password</label>
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Confirm New Password</label>
                  <input
                    type="password"
                    required
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background"
                  />
                </div>

                <div className="pt-4 border-t border-border flex justify-end">
                  <button
                    type="submit"
                    disabled={isChangingPassword}
                    className="px-6 py-2 bg-primary text-primary-foreground font-medium rounded-md shadow-sm hover:bg-primary/90 transition-colors disabled:opacity-50"
                  >
                    {isChangingPassword ? 'Changing...' : 'Update Password'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {activeTab === 'about' && (
            <div className="bg-card rounded-xl border border-border shadow-sm p-6 animate-fade-in">
              <h2 className="text-lg font-bold border-b border-border pb-2 mb-6">About System</h2>
              
              <div className="space-y-4 max-w-md">
                <div className="flex justify-between py-2 border-b border-border/50">
                  <span className="text-sm font-medium text-muted-foreground">System Name</span>
                  <span className="text-sm font-semibold text-foreground">Harsiddha Finance</span>
                </div>
                <div className="flex justify-between py-2 border-b border-border/50">
                  <span className="text-sm font-medium text-muted-foreground">Version</span>
                  <span className="text-sm font-semibold text-foreground">06-26-1.0.0</span>
                </div>
                <div className="flex justify-between py-2 border-b border-border/50">
                  <span className="text-sm font-medium text-muted-foreground">Build</span>
                  <span className="text-sm font-semibold text-foreground">Production</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-sm font-medium text-muted-foreground">Environment</span>
                  <span className="text-sm font-semibold text-foreground">Local</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
