import type {
  CheckInRecord,
  DateKey,
  DayLog,
  FoodLogEntry,
  MacroTargets,
  TdeeConfidence,
  UserProfile,
  WeightLog,
} from './domain';

export interface AdaptiveEngineInput {
  profile: UserProfile;
  weightLogs: WeightLog[];
  foodLogs: FoodLogEntry[];
  dayLogs: DayLog[];
  checkIns: CheckInRecord[];
  today: DateKey;
}

export interface DailyEnginePoint {
  date: DateKey;
  scaleWeightKg: number | null;
  trendWeightKg: number;
  caloriesConsumed: number;
  proteinConsumed: number;
  carbsConsumed: number;
  fatConsumed: number;
  fiberConsumed: number;
  dayStatus: 'complete' | 'incomplete' | 'fasting' | 'unlogged';
  includedInTdeeCalc: boolean;
  rawTdee: number | null;
  estimatedTdee: number;           // TDEE suavizado e clamped no dia
  energyBalanceKcal: number | null;// Consumo - TDEE estimado (negativo = déficit)
  confidence: TdeeConfidence;
}

export interface AdaptiveEngineOutput {
  timeline: DailyEnginePoint[];
  latestDate: DateKey;
  currentTdee: number;
  tdee7dDelta: number;
  tdee14dDelta: number;
  currentTrendWeightKg: number;
  latestScaleWeightKg: number | null;
  weeklyWeightChangeKg: number;    // Variação da tendência nos últimos 7 dias
  confidence: TdeeConfidence;
  validLoggedDaysLast14: number;
  weighInsLast14: number;
  isCheckInDue: boolean;
}

export interface CheckInProposal {
  date: DateKey;
  periodStart: DateKey;
  periodEnd: DateKey;
  previousTdee: number;
  newTdee: number;
  tdeeDelta: number;
  startTrendWeightKg: number;
  endTrendWeightKg: number;
  avgCaloriesLogged: number;
  loggedDaysCount: number;
  weighInsCount: number;
  confidence: TdeeConfidence;
  previousTargets: MacroTargets;
  proposedTargets: MacroTargets;
  hitCalorieFloor: boolean;
  aggressiveDeficitWarning: boolean;
  explanationPtBr: string;
}
