export type DateKey = string; // Formato estrito 'YYYY-MM-DD' no fuso horário local

export type BiologicalSex = 'male' | 'female' | 'other';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'very_active' | 'athlete';
export type GoalType = 'lose' | 'maintain' | 'gain';
export type MacroPreference = 'balanced' | 'high_protein' | 'low_carb' | 'low_fat';
export type WeightUnit = 'kg' | 'lb';
export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Domingo ... 6 = Sábado

export type MealSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner' | 'supper';
export type FoodSource = 'taco' | 'openfoodfacts' | 'custom' | 'recipe';
export type DayLogStatus = 'complete' | 'incomplete' | 'fasting';

export interface MacroTargets {
  calories: number;        // kcal/dia (arredondado para múltiplo de 10)
  proteinGrams: number;    // g/dia
  carbsGrams: number;      // g/dia
  fatGrams: number;        // g/dia
  fiberGrams: number;      // g/dia
  waterMl: number;         // ml/dia
}

export interface UserProfile {
  id: 'default';
  name: string;
  sex: BiologicalSex;
  birthYear: number;               // Ex.: 1994 (evita pedir data completa se não quiser)
  heightCm: number;                // 100..250
  initialWeightKg: number;         // Peso no onboarding
  activityLevel: ActivityLevel;
  goalType: GoalType;
  /**
   * Taxa semanal alvo em % do peso corporal (sinalizada):
   * lose: ex. -0.5 a -1.0 (% / semana)
   * maintain: 0
   * gain: ex. +0.25 a +0.5 (% / semana)
   */
  weeklyRatePercent: number;
  maintenanceAnchorKg?: number;    // Peso de referência para modo manutenção
  macroPreference: MacroPreference;
  customTdeeOverride?: number;     // Opcional: se o usuário já conhece seu TDEE inicial
  bootstrapTdee: number;           // Mifflin-St Jeor * fator (ou override)
  currentTargets: MacroTargets;
  checkInDay: DayOfWeek;           // Default: 1 (Segunda-feira)
  weightUnit: WeightUnit;          // Default: 'kg'
  remindersEnabled: boolean;
  reminderTime?: string;           // 'HH:mm', ex. '20:00'
  onboardingCompleted: boolean;
  createdAt: string;               // ISO timestamp
  updatedAt: string;               // ISO timestamp
}

export interface ServingSize {
  id: string;
  label: string;                   // Ex.: '1 colher de sopa', '1 unidade média', '100g'
  grams: number;                   // Equivalente em gramas (ou ml)
  isDefault?: boolean;
}

export interface NutrientsPer100g {
  calories: number;                // kcal por 100g/ml
  protein: number;                 // g
  carbs: number;                   // g
  fat: number;                     // g
  saturatedFat?: number;           // g
  fiber?: number;                  // g
  sodiumMg?: number;               // mg
}

export interface RecipeIngredient {
  foodId: string;
  foodName: string;
  grams: number;
  nutrientsSnapshot: NutrientsPer100g;
}

export interface FoodItem {
  id: string;                      // Ex.: 'taco_arroz_branco' ou crypto.randomUUID()
  name: string;                    // Ex.: 'Arroz branco cozido'
  brand?: string;                  // Ex.: 'TACO', 'Nestlé', 'Caseiro'
  normalizedName: string;          // Sem acentos, lowercase (para busca instantânea)
  searchTokens: string[];          // MultiEntry index Dexie: palavras normalizadas
  barcode?: string;                // EAN-13 / EAN-8 / UPC
  source: FoodSource;
  unitType: 'g' | 'ml';            // Base de medida
  per100g: NutrientsPer100g;
  servingSizes: ServingSize[];
  isFavorite: boolean;
  useCount: number;
  lastUsedAt?: string;             // ISO timestamp
  // Campos exclusivos quando source === 'recipe'
  recipeIngredients?: RecipeIngredient[];
  recipeServingsCount?: number;    // Rendimento em porções
  recipeFinalWeightGrams?: number; // Peso total final após cocção
  createdAt: string;
  updatedAt: string;
}

export interface FoodLogEntry {
  id: string;
  date: DateKey;
  mealSlot: MealSlot;
  foodId?: string;                 // Ausente quando for Quick Add puro
  isQuickAdd: boolean;
  foodName: string;                // Snapshot imutável
  brand?: string;
  servingLabel: string;            // Ex.: '2 colheres de sopa (50g)' ou 'Quick Add'
  grams: number;                   // 0 se Quick Add
  // Snapshot imutável dos nutrientes efetivamente consumidos nesta entrada
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sodiumMg: number;
  createdAt: string;
}

export interface DayLog {
  date: DateKey;
  status: DayLogStatus;            // Default implícito quando há itens: 'complete'
  waterMl: number;                 // Default: 0
  note?: string;
  updatedAt: string;
}

export interface WeightLog {
  date: DateKey;
  weightKg: number;                // Sempre armazenado em kg
  waistCm?: number;
  bodyFatPercent?: number;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CheckInRecord {
  id: string;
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
  appliedTargets: MacroTargets;    // Igual ao proposed ou customizado pelo usuário
  userAccepted: boolean;
  explanationPtBr: string;         // Texto claro explicando o ajuste
  createdAt: string;
}

export type TdeeConfidence = 'bootstrapping' | 'low' | 'medium' | 'high';
