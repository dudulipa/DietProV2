import type {
  ActivityLevel,
  BiologicalSex,
  DayLogStatus,
  DayOfWeek,
  FoodSource,
  GoalType,
  MacroPreference,
  MealSlot,
  TdeeConfidence,
} from '@/types/domain';

export const MEAL_SLOTS: MealSlot[] = ['breakfast', 'lunch', 'snack', 'dinner', 'supper'];
export const MEAL_LABELS: Record<MealSlot, string> = {
  breakfast: 'Café da manhã',
  lunch: 'Almoço',
  snack: 'Lanche',
  dinner: 'Jantar',
  supper: 'Ceia',
};

/** Refeição mais provável para um registro feito agora. */
export function mealSlotForHour(hour: number): MealSlot {
  if (hour >= 4 && hour < 11) return 'breakfast';
  if (hour >= 11 && hour < 15) return 'lunch';
  if (hour >= 15 && hour < 18) return 'snack';
  if (hour >= 18 && hour < 22) return 'dinner';
  return 'supper';
}

export const SEX_LABELS: Record<BiologicalSex, string> = { female: 'Feminino', male: 'Masculino', other: 'Outro' };

export const ACTIVITY_LABELS: Record<ActivityLevel, { title: string; description: string }> = {
  sedentary: { title: 'Sedentário', description: 'Trabalho sentado, pouca caminhada e sem treino' },
  light: { title: 'Leve', description: 'Caminhadas ou treino leve de 1 a 3 vezes por semana' },
  moderate: { title: 'Moderado', description: 'Treino de 3 a 5 vezes por semana' },
  very_active: { title: 'Muito ativo', description: 'Treino intenso quase todo dia ou trabalho em pé' },
  athlete: { title: 'Atleta', description: 'Dois treinos por dia ou trabalho físico pesado' },
};

export const GOAL_LABELS: Record<GoalType, { title: string; description: string }> = {
  lose: { title: 'Perder peso', description: 'Déficit moderado, com proteína alta para preservar músculo' },
  maintain: { title: 'Manter', description: 'Estabilizar o peso e conhecer seu gasto real' },
  gain: { title: 'Ganhar peso', description: 'Superávit controlado para construir massa' },
};

export const MACRO_LABELS: Record<MacroPreference, { title: string; description: string }> = {
  balanced: { title: 'Equilibrado', description: 'Serve para a maioria das rotinas' },
  high_protein: { title: 'Mais proteína', description: 'Para quem treina força ou sente muita fome' },
  low_carb: { title: 'Menos carboidrato', description: 'Carboidrato em até 25% das calorias' },
  low_fat: { title: 'Menos gordura', description: 'Mais espaço para arroz, frutas e massas' },
};

export const WEEKDAY_LABELS: Record<DayOfWeek, string> = {
  0: 'Domingo',
  1: 'Segunda',
  2: 'Terça',
  3: 'Quarta',
  4: 'Quinta',
  5: 'Sexta',
  6: 'Sábado',
};

export const DAY_STATUS_LABELS: Record<DayLogStatus, { title: string; description: string }> = {
  complete: { title: 'Dia completo', description: 'Entra no cálculo do seu gasto' },
  incomplete: { title: 'Dia incompleto', description: 'Fica fora do cálculo, sem distorcer a média' },
  fasting: { title: 'Dia de jejum', description: 'Conta como consumo real, mesmo em zero' },
};

export const CONFIDENCE_LABELS: Record<TdeeConfidence, { title: string; description: string }> = {
  bootstrapping: {
    title: 'Aprendendo',
    description: 'Primeiros 14 dias: o número ainda vem da fórmula de Mifflin-St Jeor, não do seu histórico.',
  },
  low: {
    title: 'Baixa',
    description: 'Faltam registros recentes. O gasto fica congelado até haver ao menos 7 dias de alimentação e 3 pesagens em 14 dias.',
  },
  medium: {
    title: 'Média',
    description: 'Há dados para ajustar, com cautela. Com 10 dias de alimentação e 5 pesagens em 14 dias, a confiança sobe.',
  },
  high: { title: 'Alta', description: 'Registros suficientes: o gasto é calculado a partir do que você comeu e pesou.' },
};

/** Tom do Badge para cada nível de confiança. */
export const CONFIDENCE_TONE = { bootstrapping: 'accent', low: 'neutral', medium: 'warning', high: 'positive' } as const satisfies Record<
  TdeeConfidence,
  string
>;

export const SOURCE_LABELS: Record<FoodSource, string> = {
  taco: 'TACO',
  openfoodfacts: 'Open Food Facts',
  custom: 'Meu alimento',
  recipe: 'Receita',
};
