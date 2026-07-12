import { Menu, Bell } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '@/hooks/useLanguage';
import { useState } from 'react';
import { getFinancialYears } from '@/utils/format';
import { useMatch } from 'react-router-dom';

interface TopNavbarProps {
  onMenuClick: () => void;
}

/**
 * Routes on which the FY selector must be locked.
 * These are "detail/record" pages where the FY is read-only context.
 */
const LOCKED_FY_ROUTES = [
  '/customers/:id',
  '/loans/:id',
  '/payments/:id',
];

export function TopNavbar({ onMenuClick }: TopNavbarProps) {
  const { t } = useTranslation();
  const { language, changeLanguage } = useLanguage();
  const financialYears = getFinancialYears();
  const [selectedFY, setSelectedFY] = useState(() => {
    return localStorage.getItem('hf-financial-year') || 'ALL';
  });

  // Detect if the current route is a detail page where FY should be locked
  const isCustomerDetail   = !!useMatch('/customers/:id');
  const isLoanDetail       = !!useMatch('/loans/:id');
  const isPaymentDetail    = !!useMatch('/payments/:id');
  const isPaymentPage       = !!useMatch('/payments');
  const isRokadMelDetail   = !!useMatch('/rokad-mel/:id');
  const isReportPreview    = !!useMatch('/reports/:id');
  const isAuditLogDetail   = !!useMatch('/audit-logs/:id');
  const isUserDetail       = !!useMatch('/users/:id');
  const isSettingsPage     = !!useMatch('/settings');

  const isFYLocked =
    isCustomerDetail ||
    isLoanDetail     ||
    isPaymentDetail  ||
    isPaymentPage    ||
    isRokadMelDetail ||
    isReportPreview  ||
    isAuditLogDetail ||
    isUserDetail     ||
    isSettingsPage;

  const FY_LOCKED_TOOLTIP =
    'Financial Year cannot be changed while viewing a record. Return to the list page to change the Financial Year.';

  const handleFYChange = (val: string) => {
    if (isFYLocked) return;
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
        <div className="hidden sm:flex items-center ml-2" title={isFYLocked ? FY_LOCKED_TOOLTIP : undefined}>
          <span className={`text-sm font-medium mr-2 ${isFYLocked ? 'text-muted-foreground/60' : 'text-muted-foreground'}`}>
            {t('common.fy')}:
          </span>
          <select 
            value={selectedFY}
            onChange={(e) => handleFYChange(e.target.value)}
            disabled={isFYLocked}
            title={isFYLocked ? FY_LOCKED_TOOLTIP : undefined}
            className={`text-sm border border-input rounded-md px-2 py-1 bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 transition-opacity ${
              isFYLocked
                ? 'opacity-60 cursor-not-allowed pointer-events-none'
                : ''
            }`}
          >
            {financialYears.map(fy => (
              <option key={fy.value} value={fy.value}>{fy.label}</option>
            ))}
          </select>
          {isFYLocked && (
            <span className="ml-1.5 text-xs text-muted-foreground/60 select-none" aria-label={FY_LOCKED_TOOLTIP}>
              🔒
            </span>
          )}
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

