import { Activity, BookOpen, ChartNoAxesColumn, type LucideIcon, Scale, Settings } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

export const TODAY: NavItem = { to: '/', label: 'Hoje', icon: Activity };
export const DIARY: NavItem = { to: '/diary', label: 'Diário', icon: BookOpen };
export const WEIGHT: NavItem = { to: '/weight', label: 'Peso', icon: Scale };
export const ANALYTICS: NavItem = { to: '/analytics', label: 'Analytics', icon: ChartNoAxesColumn };
export const SETTINGS: NavItem = { to: '/settings', label: 'Configurações', icon: Settings };
