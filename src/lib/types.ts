export interface CurrencyMeta {
  code: string;
  symbol: string;
  name: string;
  locale: string;
}

export interface RatesPayload {
  base: string;
  rates: Record<string, number>;
  source: string;
  sourceUrl: string | null;
  fetchedAt: string;
  mode: 'live' | 'fallback';
  note: string | null;
  currencies: CurrencyMeta[];
}

export interface Plan {
  id: number;
  name: string;
  code: string;
  tier: string;
  minAmountUsdMinor: number;
  maxAmountUsdMinor: number;
  durationDays: number;
  description: string;
  benefits: string[];
  riskInfo: string;
  status: 'active' | 'inactive';
  sortOrder: number;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerProfile {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  country: string;
  status: 'active' | 'suspended' | 'pending_verification';
  emailVerified: boolean;
  balanceUsdMinor: number;
  displayCurrency: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Investment {
  id: number;
  reference: string;
  customerId: number;
  planId: number;
  planName: string;
  amountUsdMinor: number;
  displayCurrency: string;
  displayAmountMinor: number;
  durationDays: number;
  status: 'pending' | 'active' | 'rejected' | 'completed';
  note?: string | null;
  adminNote?: string | null;
  isDemo: boolean;
  createdAt: string;
  reviewedAt?: string | null;
  reviewedBy?: string | null;
  startAt?: string | null;
  maturityAt?: string | null;
  customerName?: string;
  customerEmail?: string;
}

export interface Transaction {
  id: number;
  reference: string;
  customerId: number;
  type: 'deposit' | 'withdrawal' | 'investment' | 'adjustment';
  amountUsdMinor: number;
  displayCurrency: string;
  displayAmountMinor: number;
  status: 'pending' | 'completed' | 'rejected';
  method: string;
  note: string | null;
  isDemo: boolean;
  createdAt: string;
  processedAt: string | null;
  processedBy: string | null;
  customerName?: string;
  customerEmail?: string;
}

export interface DepositRequest {
  id: number;
  reference: string;
  customerId: number;
  amountUsdMinor: number;
  displayCurrency: string;
  displayAmountMinor: number;
  method: string;
  externalReference: string | null;
  note: string | null;
  status: 'pending' | 'approved' | 'rejected';
  adminNote: string | null;
  isDemo: boolean;
  createdAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  customerName?: string;
  customerEmail?: string;
  customerBalanceUsdMinor?: number;
}

export interface WithdrawalRequest {
  id: number;
  reference: string;
  customerId: number;
  amountUsdMinor: number;
  displayCurrency: string;
  displayAmountMinor: number;
  method: string;
  destination: string;
  note: string | null;
  status: 'pending' | 'approved' | 'rejected';
  adminNote: string | null;
  isDemo: boolean;
  createdAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  customerName?: string;
  customerEmail?: string;
  customerBalanceUsdMinor?: number;
}

export interface Notification {
  id: number;
  customerId: number;
  title: string;
  body: string;
  category: string;
  isRead: boolean;
  createdBy: string | null;
  createdAt: string;
  customerName?: string;
  customerEmail?: string;
}

export interface Activity {
  id: number;
  customerId: number;
  actorRole: 'customer' | 'admin' | 'system';
  action: string;
  detail: string | null;
  createdAt: string;
  customerName?: string;
  customerEmail?: string;
}

export interface SupportMessage {
  id: number;
  ticketId: number;
  senderRole: 'customer' | 'admin' | 'guest';
  senderName: string;
  body: string;
  createdAt: string;
}

export interface Ticket {
  id: number;
  reference: string;
  customerId: number | null;
  name: string;
  email: string;
  subject: string;
  category: string;
  status: 'open' | 'answered' | 'closed';
  createdAt: string;
  updatedAt: string;
  messages: SupportMessage[];
  customerName?: string | null;
}

export interface AuthUser {
  id: number;
  role: 'customer' | 'admin';
  fullName: string;
  email: string;
  adminRole?: string;
  status?: string;
  displayCurrency?: string;
  balanceUsdMinor?: number;
  phone?: string;
  country?: string;
  unreadNotifications?: number;
}
