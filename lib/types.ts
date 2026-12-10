// Shared domain types for the dashboard. These mirror what the backend returns.

export type Category = 'productive' | 'neutral' | 'unproductive' | 'idle';
export type ActiveCategory = 'productive' | 'neutral' | 'unproductive';
export type LabelSource = 'model' | 'manual' | 'rule';

/** The raw per-category seconds every chart reads (`data.productiveSec`, …). */
export type CatData = Record<`${Category}Sec`, number>;

export interface Seconds {
  activeSec: number;
  idleSec: number;
  productiveSec: number;
  neutralSec: number;
  unproductiveSec: number;
}

export interface Totals extends Seconds {
  trackedSec: number;
  productivePct: number;
  score: number;
}

export interface DateRange {
  preset: string;
  from: string;
  to: string;
  /** Local YYYY-MM-DD the range was last stored on, used to expire stale custom ranges. */
  savedOn?: string;
}

export interface EmployeeRow extends Totals {
  employeeId: string;
  name: string;
  hostname: string;
  username?: string;
  online: boolean;
  lastSeenEver: string | null;
  daysActive: number;
  firstSeen: string | null;
  lastSeen: string | null;
}

export interface AppTotal extends Seconds {
  app: string;
  seconds: number;
  people: number;
}

export interface Distraction {
  app: string;
  title: string;
  seconds: number;
  people: string[];
}

export interface DailyTotal extends Totals {
  date: string;
  people: number;
}

export interface HourlyTotal extends Seconds {
  hour: number;
}

export interface OverviewResponse {
  from: string;
  to: string;
  days: number;
  counts: { employees: number; online: number; active: number };
  team: Totals;
  avgScore: number;
  daily: DailyTotal[];
  hourly: HourlyTotal[];
  ranking: EmployeeRow[];
  topApps: AppTotal[];
  topDistractions: Distraction[];
}

export interface SummaryResponse {
  from: string;
  to: string;
  team: Totals;
  employees: EmployeeRow[];
}

export interface AppRow extends Seconds {
  app: string;
  seconds: number;
  people?: number;
}

export interface WindowRow {
  employeeId?: string;
  app: string;
  title: string;
  seconds: number;
  label: Category;
  source?: LabelSource;
  confidence?: number;
}

export interface TimelineBlock {
  label: Category;
  start: string;
  end: string;
  seconds: number;
  app: string;
  title: string;
}

export interface EmployeeInfo {
  _id: string;
  name: string;
  hostname: string;
  username?: string;
  online: boolean;
  lastSeen: string | null;
}

export interface EmployeeDetailResponse {
  date: string;
  employee: EmployeeInfo;
  totals: Totals;
  firstSeen: string | null;
  lastSeen: string | null;
  apps: AppRow[];
  windows: WindowRow[];
  hourly: HourlyTotal[];
  timeline: TimelineBlock[];
}

export interface DailyResponse {
  from: string;
  to: string;
  daily: DailyTotal[];
}

export interface Screenshot {
  _id: string;
  takenAt: string;
  app: string;
  title: string;
  label: Category;
}

export interface ScreenshotStats {
  count: number;
  bytes: number;
  retentionDays: number;
}

export interface ScreenshotConfig {
  screenshots: boolean;
  screenshotIntervalSec: number;
}

export interface StorageCollection {
  name: string;
  docs: number;
  bytes: number;
}

export interface StorageInfo {
  usedBytes: number;
  limitBytes: number;
  pct: number;
  collections: StorageCollection[];
  screenshots: {
    count: number;
    bytes: number;
    avgBytes: number;
    perDay: number;
    oldest: string | null;
    retentionDays: number;
    projectedBytes: number;
  };
}

export type InviteStatus = 'pending' | 'agreed' | 'installed' | 'expired' | 'revoked';

export interface Invite {
  code: string;
  name: string;
  status: InviteStatus;
  createdAt: string;
  expiresAt: string;
  revokedAt?: string;
  employeeId?: string;
  hostname?: string;
}

export interface InvitesResponse {
  invites: Invite[];
  dashboardUrl?: string;
}

export interface CreateInviteResponse {
  invite: Invite;
}

export interface JoinInfo {
  name: string;
  status: InviteStatus;
  command?: string;
  message?: string;
  expiresAt: string;
  monitoring?: {
    windowTitles?: boolean;
    idleMinutes?: number;
    screenshots?: boolean;
    screenshotMinutes?: number;
  };
}

export interface UnlabeledItem {
  app: string;
  title: string;
  seconds: number;
  people: number;
  suggestion: ActiveCategory;
  confidence: number | null;
}

export interface LabelRow {
  _id: string;
  app: string;
  title: string;
  label: Category;
}

export interface ClassMetric {
  label: ActiveCategory;
  /** How many test examples really were this class. */
  support: number;
  /** How many times the model answered with this class. */
  predicted: number;
  precision: number | null;
  recall: number | null;
  f1: number;
}

export interface ModelMetrics {
  accuracy: number | null;
  /** Mean of the per-class recalls — a class the model ignores drags this down. */
  balancedAccuracy?: number | null;
  testSize: number;
  trainSize?: number;
  totalSamples: number;
  userLabels: number;
  seedSamples: number;
  vocabSize: number;
  confusion?: number[][] | null;
  perClass?: ClassMetric[];
}

export interface ModelInfo {
  model: { metrics: ModelMetrics; createdAt: string; trainMs: number } | null;
  labelCount: number;
}

export interface TrainResult {
  metrics?: { accuracy?: number | null };
}

export interface PredictResult {
  label: Category;
  source: LabelSource;
  confidence: number;
}

export interface ReportColumn {
  key: string;
  label: string;
  type?: string;
}

export interface ReportType {
  kind: string;
  title: string;
  columns: ReportColumn[];
  defaultSort: [string, string];
}

export type ReportRow = Record<string, string | number | null>;

export interface ReportData {
  rows: ReportRow[];
  total: number;
  columns: ReportColumn[];
}

export type PrintData = ReportData & {
  title?: string;
  rangeLabel: string;
  scope: string;
};

export interface ApiEmployee {
  _id: string;
  name: string;
  hostname: string;
}

export type HealthStatus = 'online' | 'recent' | 'silent' | 'offline' | 'never';

export interface HealthAgent {
  employeeId: string;
  name: string;
  hostname?: string;
  status: HealthStatus;
  sinceMs: number | null;
  lastSeen: string | null;
}

export interface HealthResponse {
  summary: { total: number; online: number; recent: number; silent: number; offline: number; never: number };
  alerts: HealthAgent[];
  agents: HealthAgent[];
}

/* ---------- Alerts / notifications ---------- */
export type AlertKind = 'agent-offline' | 'idle-afk' | 'distraction';
export type AlertSeverity = 'warning' | 'critical';

export interface MonitorAlert {
  _id: string;
  type: AlertKind;
  employeeId: string;
  name: string;
  hostname?: string | null;
  severity: AlertSeverity;
  message: string;
  value: number;
  date: string;
  acknowledged: boolean;
  acknowledgedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AlertsResponse {
  alerts: MonitorAlert[];
  active: number;
}

export interface AlertSettings {
  idleAfk: boolean;
  idleMinutes: number;
  distraction: boolean;
  distractionHours: number;
  agentOffline: boolean;
}
