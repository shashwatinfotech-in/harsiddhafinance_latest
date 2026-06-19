import { Menu, Bell } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '@/hooks/useLanguage';
import { useState } from 'react';
import { getFinancialYears } from '@/utils/format';

interface TopNavbarProps {
  onMenuClick: () => void;
}

export function TopNavbar({ onMenuClick }: TopNavbarProps) {
  const { t } = useTranslation();
  const { language, changeLanguage } = useLanguage();
  const financialYears = getFinancialYears();
  const [selectedFY, setSelectedFY] = useState(() => {
    return localStorage.getItem('hf-financial-year') || 'ALL';
  });

  const handleFYChange = (val: string) => {
    setSelectedFY(val);
    localStorage.setItem('hf-financial-year', val);
    window.dispatchEvent(new Event('financial-year-changed'));
  };

  return (
    <header className="bg-white border-b border-border h-16 flex items-center justify-between px-4 sm:px-6 lg:px-8 shadow-sm z-10 flex-shrink-0">
      <div className="flex items-center">
        <button
          type="button"
          className="md:hidden p-2 -ml-2 mr-2 text-muted-foreground hover:bg-muted rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
          onClick={onMenuClick}
        >
          <span className="sr-only">Open sidebar</span>
          <Menu className="h-6 w-6" aria-hidden="true" />
        </button>
        
        {/* Financial Year Selector */}
        <div className="hidden sm:flex items-center ml-2">
          <span className="text-sm font-medium text-muted-foreground mr-2">{t('common.fy')}:</span>
          <select 
            value={selectedFY}
            onChange={(e) => handleFYChange(e.target.value)}
            className="text-sm border border-input rounded-md px-2 py-1 bg-background focus:outline-none focus:ring-2 focus:ring-primary/50"
          >
            {financialYears.map(fy => (
              <option key={fy.value} value={fy.value}>{fy.label}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex items-center space-x-4">
        {/* Language Toggle */}
        <div className="flex items-center bg-muted rounded-md p-0.5">
          <button
            onClick={() => changeLanguage('en')}
            className={`px-3 py-1 text-xs font-medium rounded-sm transition-colors ${
              language === 'en' 
                ? 'bg-white shadow-sm text-foreground' 
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            EN
          </button>
          <button
            onClick={() => changeLanguage('gu')}
            className={`px-3 py-1 text-xs font-medium rounded-sm transition-colors ${
              language === 'gu' 
                ? 'bg-white shadow-sm text-foreground' 
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            GU
          </button>
        </div>

        {/* Notifications */}
        <button className="relative p-2 text-muted-foreground hover:bg-muted rounded-full focus:outline-none focus:ring-2 focus:ring-primary/50 transition-colors">
          <span className="sr-only">View notifications</span>
          <Bell className="h-5 w-5" />
          <span className="absolute top-1.5 right-1.5 block h-2 w-2 rounded-full bg-destructive ring-2 ring-white" />
        </button>
      </div>
    </header>
  );
}
