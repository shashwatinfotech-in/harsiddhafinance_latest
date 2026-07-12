export interface CompanySettings {
  company_name?: string;
  company_logo?: string;
  branch_name?: string;
  address?: string;
  contact_number?: string;
  email?: string;
  gst_number?: string;
  pan_number?: string;
  website?: string;
}

export interface FinancialSettings {
  default_interest_rate?: string;
  currency?: string;
  currency_symbol?: string;
  decimal_precision?: string;
  default_fy?: string;
  business_date?: string;
  date_format?: string;
  time_format?: string;
  fy_prefix?: string;
}

export interface LoanSettings {
  default_loan_duration?: string;
  grace_period?: string;
  interest_calculation_method?: string;
  penalty_configuration?: string;
  auto_close_loan?: string;
  tentative_return_defaults?: string;
  default_loan_status?: string;
}

export interface PaymentSettings {
  default_payment_mode?: string;
  receipt_prefix?: string;
  payment_prefix?: string;
  auto_receipt_number?: string;
  payment_reference_format?: string;
}

export interface CapitalSettings {
  capital_prefix?: string;
  transaction_prefix?: string;
  default_capital_account?: string;
  approval_required?: string;
}

export interface RokadMelSettings {
  auto_generate_daily_summary?: string;
  auto_verify?: string;
  business_day_closing_time?: string;
  statement_format?: string;
}

export interface ReportsSettings {
  default_report_format?: string;
  default_paper_size?: string;
  default_export_format?: string;
  print_header?: string;
  print_footer?: string;
  orientation?: string;
  watermark?: string;
}

export interface NotificationsSettings {
  email_notifications?: string;
  sms_notifications?: string;
  in_app_notifications?: string;
  sound_alerts?: string;
}

export interface LocalizationSettings {
  language?: string;
  timezone?: string;
  number_format?: string;
  currency_format?: string;
}

export interface AppearanceSettings {
  theme?: string;
  compact_mode?: string;
  table_density?: string;
  primary_color?: string;
}

export interface SecuritySettings {
  session_timeout?: string;
  login_attempts?: string;
}

export interface SettingsMetadata {
  version: string;
  schema_version: number;
  last_updated_by?: number;
  last_updated_at: string;
}

export interface SettingsResponse {
  company: CompanySettings;
  financial: FinancialSettings;
  loan: LoanSettings;
  payment: PaymentSettings;
  capital: CapitalSettings;
  rokad_mel: RokadMelSettings;
  reports: ReportsSettings;
  notifications: NotificationsSettings;
  localization: LocalizationSettings;
  appearance: AppearanceSettings;
  security: SecuritySettings;
  metadata: SettingsMetadata;
}

export interface SettingsUpdateRequest {
  version: string;
  changes: {
    company?: CompanySettings;
    financial?: FinancialSettings;
    loan?: LoanSettings;
    payment?: PaymentSettings;
    capital?: CapitalSettings;
    rokad_mel?: RokadMelSettings;
    reports?: ReportsSettings;
    notifications?: NotificationsSettings;
    localization?: LocalizationSettings;
    appearance?: AppearanceSettings;
    security?: SecuritySettings;
  };
}
