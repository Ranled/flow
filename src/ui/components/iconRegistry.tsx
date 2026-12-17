import type { ComponentType } from 'react';
import {
  Banknote,
  Briefcase,
  Building2,
  Bus,
  Car,
  Coffee,
  CreditCard,
  Fuel,
  Gift,
  HardHat,
  Heart,
  Home,
  Landmark,
  Laptop,
  Layers,
  Package,
  PiggyBank,
  Plane,
  Receipt,
  Route,
  Shield,
  ShoppingBag,
  Sparkles,
  Tag,
  Truck,
  Utensils,
  Wallet,
  Wrench,
  Zap,
  type LucideProps,
} from 'lucide-react';

export const CATEGORY_ICON_MAP: Record<string, ComponentType<LucideProps>> = {
  utensils: Utensils,
  bus: Bus,
  fuel: Fuel,
  coffee: Coffee,
  home: Home,
  'piggy-bank': PiggyBank,
  wallet: Wallet,
  'hard-hat': HardHat,
  package: Package,
  truck: Truck,
  route: Route,
  briefcase: Briefcase,
  'shopping-bag': ShoppingBag,
  heart: Heart,
  sparkles: Sparkles,
  tag: Tag,
  'credit-card': CreditCard,
  landmark: Landmark,
  banknote: Banknote,
  'building-2': Building2,
  car: Car,
  plane: Plane,
  zap: Zap,
  wrench: Wrench,
  laptop: Laptop,
  receipt: Receipt,
  shield: Shield,
  gift: Gift,
  layers: Layers,
};

export const CATEGORY_ICON_KEYS = [
  'utensils',
  'bus',
  'fuel',
  'coffee',
  'home',
  'piggy-bank',
  'wallet',
  'hard-hat',
  'package',
  'truck',
  'route',
  'briefcase',
  'shopping-bag',
  'heart',
  'tag',
  'credit-card',
  'landmark',
  'banknote',
  'building-2',
] as const;

export interface CategoryIconProps {
  name: string;
  size?: number;
  className?: string;
}

export function CategoryIcon({ name, size = 16, className }: CategoryIconProps) {
  const Icon = CATEGORY_ICON_MAP[name] ?? Tag;
  return <Icon size={size} strokeWidth={1.5} className={className} aria-hidden="true" />;
}
