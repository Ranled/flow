import type {
  AquariumFishRecord,
  AquariumState,
  FishRarity,
  SuitId,
} from './types';

export const DEFAULT_FISH_NAMES: readonly string[] = [
  'Flow',
  'Mochi',
  'Boba',
  'Sora',
  'Yuzu',
  'Taro',
  'Pebble',
  'Nori',
];

const SCHOOL_SUITS: readonly SuitId[] = [
  '3d-coach',
  '3d-happy',
  '3d-focused',
  '3d-peeking',
  '3d-coach',
  '3d-happy',
];

export interface RarityTierInfo {
  rarity: FishRarity;
  label: string;
  species: string;
  minMinor: number;
  nextThresholdMinor: number | null;
  nextLabel: string | null;
  targetFishCount: number;
  baseScaleX: number;
  baseScaleY: number;
  hasCrown: boolean;
  hasSparkle: boolean;
  description: string;
}

export const RARITY_TIERS: readonly RarityTierInfo[] = [
  {
    rarity: 'starved',
    label: 'Perished',
    species: 'Ghostly Flow',
    minMinor: Number.NEGATIVE_INFINITY,
    nextThresholdMinor: 100,
    nextLabel: 'Common Minnow',
    targetFishCount: 1,
    baseScaleX: 0.72,
    baseScaleY: 0.60,
    hasCrown: false,
    hasSparkle: false,
    description: 'Balance reached zero. Add income to revive your fish.',
  },
  {
    rarity: 'common',
    label: 'Common',
    species: 'Skinny Minnow',
    minMinor: 1,
    nextThresholdMinor: 300_000,
    nextLabel: 'Uncommon Koi',
    targetFishCount: 1,
    baseScaleX: 0.80,
    baseScaleY: 0.70,
    hasCrown: false,
    hasSparkle: false,
    description: 'Low funds make Flow smaller and skinnier. Keep saving.',
  },
  {
    rarity: 'uncommon',
    label: 'Uncommon',
    species: 'River Koi',
    minMinor: 300_000,
    nextThresholdMinor: 1_500_000,
    nextLabel: 'Rare Sunburst (2 fish)',
    targetFishCount: 1,
    baseScaleX: 0.94,
    baseScaleY: 0.92,
    hasCrown: false,
    hasSparkle: false,
    description: 'Healthy steady balance. Flow is plump and swimming calmly.',
  },
  {
    rarity: 'rare',
    label: 'Rare',
    species: 'Sunburst Goldfish',
    minMinor: 1_500_000,
    nextThresholdMinor: 5_000_000,
    nextLabel: 'Epic Royal Koi (3 fish)',
    targetFishCount: 2,
    baseScaleX: 1.04,
    baseScaleY: 1.04,
    hasCrown: false,
    hasSparkle: true,
    description: 'Strong savings unlocked a companion fish and sunburst shimmer.',
  },
  {
    rarity: 'epic',
    label: 'Epic',
    species: 'Royal Suit Koi',
    minMinor: 5_000_000,
    nextThresholdMinor: 15_000_000,
    nextLabel: 'Legendary Sovereign (5 fish)',
    targetFishCount: 3,
    baseScaleX: 1.12,
    baseScaleY: 1.10,
    hasCrown: true,
    hasSparkle: true,
    description: 'Thriving wealth multiplied your school and earned a royal crest.',
  },
  {
    rarity: 'legendary',
    label: 'Legendary',
    species: 'Sovereign Flow',
    minMinor: 15_000_000,
    nextThresholdMinor: 30_000_000,
    nextLabel: '6-Fish Sovereign School',
    targetFishCount: 5,
    baseScaleX: 1.18,
    baseScaleY: 1.16,
    hasCrown: true,
    hasSparkle: true,
    description: 'Abundant balance. Your legendary school swims with golden radiance.',
  },
];

export function createDefaultAquariumState(): AquariumState {
  const now = new Date().toISOString();
  return {
    fish: [
      {
        id: 'fish-1',
        name: 'Flow',
        suitId: '3d-coach',
        hunger: 78,
        happiness: 84,
        feedsCount: 0,
        spawnedAt: now,
      },
    ],
    totalFeeds: 0,
  };
}

export function resolveRarityForBalance(balanceMinor: number): RarityTierInfo {
  if (balanceMinor <= 0) {
    return RARITY_TIERS[0];
  }
  if (balanceMinor < 300_000) {
    return RARITY_TIERS[1];
  }
  if (balanceMinor < 1_500_000) {
    return RARITY_TIERS[2];
  }
  if (balanceMinor < 5_000_000) {
    return RARITY_TIERS[3];
  }
  if (balanceMinor < 15_000_000) {
    return RARITY_TIERS[4];
  }
  const legendary = RARITY_TIERS[5];
  if (balanceMinor >= 30_000_000) {
    return {
      ...legendary,
      targetFishCount: 6,
      nextThresholdMinor: null,
      nextLabel: null,
      baseScaleX: 1.22,
      baseScaleY: 1.20,
    };
  }
  return legendary;
}

export interface ComputedTankFish extends AquariumFishRecord {
  alive: boolean;
  rarity: FishRarity;
  rarityLabel: string;
  species: string;
  scaleX: number;
  scaleY: number;
  hasCrown: boolean;
  hasSparkle: boolean;
  healthPercent: number;
  moodState: 'dead' | 'hungry' | 'skinny' | 'happy' | 'thriving';
  isLead: boolean;
}

export interface ResolvedAquariumView {
  balanceMinor: number;
  alive: boolean;
  tier: RarityTierInfo;
  fish: ComputedTankFish[];
  progressToNextPercent: number;
  totalFeeds: number;
  waterClarity: 'murky' | 'calm' | 'radiant';
}

export function buildFishRecord(index: number): AquariumFishRecord {
  const name = DEFAULT_FISH_NAMES[index] ?? `Flow ${index + 1}`;
  const suitId = SCHOOL_SUITS[index % SCHOOL_SUITS.length] ?? '3d-coach';
  return {
    id: `fish-${index + 1}`,
    name,
    suitId,
    hunger: 74,
    happiness: 80,
    feedsCount: 0,
    spawnedAt: new Date().toISOString(),
  };
}

export function resolveAquariumView(
  balanceMinor: number,
  stored?: AquariumState,
): ResolvedAquariumView {
  const base = stored && stored.fish.length > 0 ? stored : createDefaultAquariumState();
  const tier = resolveRarityForBalance(balanceMinor);
  const alive = balanceMinor > 0;
  const activeCount = Math.max(1, tier.targetFishCount);

  // Build visible school preserving every custom renamed fish record cleanly
  const visibleRecords: AquariumFishRecord[] = [];
  for (let i = 0; i < activeCount; i += 1) {
    visibleRecords.push(base.fish[i] ?? buildFishRecord(i));
  }

  const fish: ComputedTankFish[] = visibleRecords.map((rec, idx) => {
    const isLead = idx === 0;
    // Slight natural size variety across companions (lead fish is hero size; babies slightly smaller)
    const sizeVariety = isLead ? 1.0 : Math.max(0.76, 0.92 - idx * 0.035);
    // Low hunger makes the fish skinnier vertically!
    const hungerFactor = alive ? 0.82 + (rec.hunger / 100) * 0.22 : 0.72;
    const scaleX = Number((tier.baseScaleX * sizeVariety).toFixed(3));
    const scaleY = Number((tier.baseScaleY * sizeVariety * hungerFactor).toFixed(3));

    const healthPercent = !alive
      ? 0
      : Math.round(
          Math.min(
            100,
            Math.max(12, rec.hunger * 0.55 + rec.happiness * 0.30 + (tier.rarity === 'common' ? 5 : 15)),
          ),
        );

    let moodState: ComputedTankFish['moodState'] = 'happy';
    if (!alive) {
      moodState = 'dead';
    } else if (tier.rarity === 'common') {
      moodState = 'skinny';
    } else if (rec.hunger < 40) {
      moodState = 'hungry';
    } else if (tier.rarity === 'epic' || tier.rarity === 'legendary') {
      moodState = 'thriving';
    }

    // Lead fish holds full wealth rarity; companions step up cleanly alongside it
    const rarityLabel = isLead ? tier.label : tier.rarity === 'legendary' ? 'Epic' : tier.label;

    return {
      ...rec,
      alive,
      rarity: tier.rarity,
      rarityLabel,
      species: isLead ? tier.species : `${tier.species} Fry`,
      scaleX,
      scaleY,
      hasCrown: alive && isLead && tier.hasCrown,
      hasSparkle: alive && tier.hasSparkle,
      healthPercent,
      moodState,
      isLead,
    };
  });

  let progressToNextPercent = 100;
  if (tier.nextThresholdMinor !== null) {
    const floor = tier.minMinor === Number.NEGATIVE_INFINITY ? 0 : tier.minMinor;
    const span = Math.max(1, tier.nextThresholdMinor - floor);
    progressToNextPercent = Math.max(
      0,
      Math.min(100, Math.round(((Math.max(0, balanceMinor) - floor) / span) * 100)),
    );
  }

  const waterClarity: ResolvedAquariumView['waterClarity'] = !alive
    ? 'murky'
    : tier.rarity === 'epic' || tier.rarity === 'legendary'
      ? 'radiant'
      : 'calm';

  return {
    balanceMinor,
    alive,
    tier,
    fish,
    progressToNextPercent,
    totalFeeds: base.totalFeeds,
    waterClarity,
  };
}
