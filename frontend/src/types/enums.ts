// ===== Frontend Enums =====

export type LoanStatus = 'ACTIVE' | 'PAID' | 'CLOSED';

export type PaymentMode = 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE';

export type TransactionType = 'ADD_CAPITAL' | 'REMOVE_CAPITAL' | 'LOAN_DISBURSEMENT' | 'PARTIAL_PAYMENT' | 'FULL_PAYMENT';

export type UserRole = 'ADMIN' | 'EMPLOYEE';

export type ReportType = 'customer' | 'loan' | 'collection' | 'outstanding' | 'interest' | 'capital' | 'rokad_mel';

export type NotificationType = 'LOAN_DUE' | 'OVERDUE' | 'COLLECTION_REMINDER' | 'SYSTEM';

export type ExportFormat = 'pdf' | 'excel';
