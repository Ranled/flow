import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Crown,
  Droplets,
  Fish,
  Heart,
  Pencil,
  Plus,
  Sparkles,
  Utensils,
  X,
} from 'lucide-react';
import { webHaptics } from '../../../adapters/web/webHaptics';
import { RARITY_TIERS, resolveAquariumView } from '../../../core/aquarium';
import { CURRENCIES, DEFAULT_SUIT_ID, SUIT_CATALOG } from '../../../core/constants';
import { computeTotalBalance, getScopeLabel } from '../../../core/ledger';
import { formatMoney } from '../../../core/moneyFormat';
import type { TideStatus } from '../../../core/types';
import { useFlowStore } from '../../../state/useFlowStore';
import { MoneyAmount } from '../../components/MoneyAmount';
import { WaterCapsule } from '../../components/WaterCapsule';
import { FlowLiveCharacter, type FlowExpression } from '../../mascot/FlowLiveCharacter';
import { AquariumTank } from './AquariumTank';
import styles from './AquariumRoute.module.css';

interface WealthPreset {
  id: string;
  label: string;
  balanceMinor: number | null;
}

const WEALTH_PRESETS: readonly WealthPreset[] = [
  { id: 'live', label: 'Live balance', balanceMinor: null },
  { id: 'dead', label: '0 Dead', balanceMinor: 0 },
  { id: 'skinny', label: '1.2k Skinny', balanceMinor: 120_000 },
  { id: 'rare', label: '35k Rare (2)', balanceMinor: 3_500_000 },
  { id: 'epic', label: '85k Epic (3)', balanceMinor: 8_500_000 },
  { id: 'legendary', label: '250k Legend (5)', balanceMinor: 25_000_000 },
];

function formatPresetLabel(preset: WealthPreset, symbol: string): string {
  if (preset.balanceMinor === null) return preset.label;
  return `${symbol}${preset.label}`;
}

function getBodyConditionLabel(scaleY: number, alive: boolean): string {
  if (!alive) return 'Perished';
  if (scaleY < 0.74) return 'Very skinny';
  if (scaleY < 0.88) return 'Lean';
  if (scaleY < 1.05) return 'Healthy plump';
  return 'Majestic';
}

function getCapsuleStatus(percent: number, alive: boolean): TideStatus {
  if (!alive || percent < 30) return 'over-brim';
  if (percent < 60) return 'near-brim';
  if (percent < 85) return 'cozy';
  return 'calm';
}

export function AquariumRoute() {
  const snapshot = useFlowStore((s) => s.snapshot);
  const feedAquariumFish = useFlowStore((s) => s.feedAquariumFish);
  const renameAquariumFish = useFlowStore((s) => s.renameAquariumFish);
  const showToast = useFlowStore((s) => s.showToast);

  const activeWorkspace = snapshot.activeWorkspace;
  const activeBusinessId = snapshot.activeBusinessId;
  const currency = snapshot.preferences.currency;
  const currencySymbol = CURRENCIES[currency]?.symbol ?? '₱';
  const scopeLabel = getScopeLabel(snapshot);

  const liveBalanceMinor = useMemo(
    () =>
      computeTotalBalance(
        snapshot.wallets,
        snapshot.transactions,
        activeWorkspace,
        activeBusinessId,
      ),
    [snapshot.wallets, snapshot.transactions, activeWorkspace, activeBusinessId],
  );

  const [presetId, setPresetId] = useState<string>('live');
  const [selectedFishId, setSelectedFishId] = useState<string>('fish-1');
  const [feedSignal, setFeedSignal] = useState<number>(0);
  const [justFed, setJustFed] = useState<boolean>(false);
  const [livePokeSeq, setLivePokeSeq] = useState<number>(0);

  const [editingName, setEditingName] = useState<boolean>(false);
  const [draftName, setDraftName] = useState<string>('');
  const fedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (fedTimerRef.current !== null) {
        window.clearTimeout(fedTimerRef.current);
      }
    };
  }, []);

  const activePreset = WEALTH_PRESETS.find((p) => p.id === presetId) ?? WEALTH_PRESETS[0];
  const effectiveBalanceMinor =
    activePreset.balanceMinor !== null ? activePreset.balanceMinor : liveBalanceMinor;

  const aquariumView = useMemo(
    () => resolveAquariumView(effectiveBalanceMinor, snapshot.aquarium),
    [effectiveBalanceMinor, snapshot.aquarium],
  );

  const selectedFish = useMemo(() => {
    return (
      aquariumView.fish.find((f) => f.id === selectedFishId) ??
      aquariumView.fish[0]
    );
  }, [aquariumView.fish, selectedFishId]);

  const handleSelectFish = useCallback((fishId: string) => {
    setSelectedFishId(fishId);
    setEditingName(false);
    setLivePokeSeq((n) => n + 1);
  }, []);

  const handleFeedButton = useCallback(() => {
    if (!aquariumView.alive) {
      showToast('Add income first to revive your fish');
      return;
    }
    webHaptics.medium();
    setFeedSignal((n) => n + 1);
  }, [aquariumView.alive, showToast]);

  const handlePelletEaten = useCallback(
    (fishId: string) => {
      feedAquariumFish(fishId, aquariumView.fish.length);
      setJustFed(true);
      setLivePokeSeq((n) => n + 1);
      if (fedTimerRef.current !== null) {
        window.clearTimeout(fedTimerRef.current);
      }
      fedTimerRef.current = window.setTimeout(() => {
        setJustFed(false);
      }, 2200);
    },
    [feedAquariumFish, aquariumView.fish.length],
  );

  const startEditingName = () => {
    if (!selectedFish) return;
    setDraftName(selectedFish.name);
    setEditingName(true);
  };

  const handleSaveName = (event: FormEvent) => {
    event.preventDefault();
    if (!selectedFish) return;
    const clean = draftName.trim();
    if (!clean) return;
    webHaptics.light();
    renameAquariumFish(selectedFish.id, clean);
    setEditingName(false);
  };

  const live3dExpression: FlowExpression = useMemo(() => {
    if (!selectedFish || !selectedFish.alive) return 'sad';
    if (justFed) return 'smile';
    if (selectedFish.moodState === 'skinny' || selectedFish.moodState === 'hungry') return 'sad';
    if (selectedFish.moodState === 'thriving') return 'smile';
    return 'curious';
  }, [selectedFish, justFed]);

  const rarityPillClass = !aquariumView.alive
    ? styles.rarityPillDead
    : aquariumView.tier.rarity === 'common'
      ? styles.rarityPillSkinny
      : aquariumView.tier.rarity === 'legendary' || aquariumView.tier.rarity === 'epic'
        ? styles.rarityPillLegendary
        : '';

  const isSimulating = activePreset.balanceMinor !== null;

  return (
    <div className={styles.page}>
      {/* Compact Header */}
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <Link to="/mascot" className={styles.backLink} aria-label="Back to Mascot Studio">
            <ArrowLeft size={16} strokeWidth={1.6} aria-hidden="true" />
          </Link>
          <div className={styles.headerCopy}>
            <h1 className={styles.title}>Flow Aquarium</h1>
            <p className={styles.subtitle}>
              <span>{isSimulating ? 'Preview' : scopeLabel}</span>
              <span aria-hidden="true">&middot;</span>
              <MoneyAmount
                amountMinor={effectiveBalanceMinor}
                size="sm"
                mutedCents={false}
                className={styles.subtitleBalance}
              />
            </p>
          </div>
        </div>

        {aquariumView.alive ? (
          <button type="button" className={styles.feedButton} onClick={handleFeedButton}>
            <Utensils size={14} strokeWidth={1.7} aria-hidden="true" />
            <span>Feed</span>
          </button>
        ) : (
          <Link to="/add?type=income" className={styles.reviveLink}>
            <Plus size={14} strokeWidth={1.8} aria-hidden="true" />
            <span>Revive</span>
          </Link>
        )}
      </header>

      {/* Live 60fps Swimming Tank */}
      <AquariumTank
        view={aquariumView}
        selectedFishId={selectedFish?.id ?? 'fish-1'}
        feedSignal={feedSignal}
        onSelectFish={handleSelectFish}
        onPelletEaten={handlePelletEaten}
      />

      {/* Wealth -> Rarity & Multiplication Progress */}
      <section className={styles.card} aria-label="Wealth rarity and fish evolution">
        <div className={styles.tierTopRow}>
          <div className={styles.tierHeading}>
            <div className={styles.tierBadges}>
              <span className={[styles.rarityPill, rarityPillClass].filter(Boolean).join(' ')}>
                {aquariumView.tier.hasCrown ? (
                  <Crown size={11} strokeWidth={1.8} aria-hidden="true" />
                ) : aquariumView.tier.hasSparkle ? (
                  <Sparkles size={11} strokeWidth={1.8} aria-hidden="true" />
                ) : (
                  <Fish size={11} strokeWidth={1.8} aria-hidden="true" />
                )}
                <span>{aquariumView.tier.label}</span>
              </span>
              <span className={styles.schoolCountBadge}>
                {aquariumView.fish.length} / 6 fish
              </span>
            </div>
            <h2 className={styles.speciesTitle}>{aquariumView.tier.species}</h2>
          </div>
        </div>

        <p className={styles.tierDesc}>{aquariumView.tier.description}</p>

        <div className={styles.progressBlock}>
          <div className={styles.progressMeta}>
            <span>
              {aquariumView.tier.nextLabel
                ? `Next: ${aquariumView.tier.nextLabel}`
                : 'Maximum Legendary Sovereign school unlocked'}
            </span>
            {aquariumView.tier.nextThresholdMinor !== null ? (
              <span className={styles.progressTarget}>
                {formatMoney(aquariumView.tier.nextThresholdMinor, currency)}
              </span>
            ) : (
              <span className={styles.progressTarget}>100%</span>
            )}
          </div>
          <WaterCapsule
            percentage={aquariumView.progressToNextPercent}
            status={getCapsuleStatus(aquariumView.progressToNextPercent, aquariumView.alive)}
            height={8}
            label="Progress to next aquarium rarity tier"
          />
        </div>

        {/* Wealth State Preview Switcher (Defaults to Live Balance) */}
        <div className={styles.simBlock}>
          <div className={styles.simHeader}>
            <span className={styles.simLabel}>Test wealth &amp; fish biology</span>
            {isSimulating ? (
              <span className={styles.simActiveTag}>
                Previewing {formatPresetLabel(activePreset, currencySymbol)}
              </span>
            ) : null}
          </div>
          <div className={styles.simRow} role="group" aria-label="Preview aquarium wealth states">
            {WEALTH_PRESETS.map((preset) => {
              const active = preset.id === presetId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={[styles.simPill, active ? styles.simPillActive : '']
                    .filter(Boolean)
                    .join(' ')}
                  aria-pressed={active}
                  onClick={() => {
                    webHaptics.light();
                    setPresetId(preset.id);
                  }}
                >
                  {formatPresetLabel(preset, currencySymbol)}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Selected Fish Live 3D Inspect & Rename Card */}
      {selectedFish ? (
        <section className={styles.card} aria-label={`Selected fish ${selectedFish.name}`}>
          <div className={styles.inspectLayout}>
            <div
              className={[
                styles.inspectStage,
                !selectedFish.alive ? styles.inspectStageDead : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <FlowLiveCharacter
                expression={live3dExpression}
                size={100}
                interactive
                pokeSignal={livePokeSeq}
                onPoke={() => {
                  webHaptics.light();
                  setLivePokeSeq((n) => n + 1);
                }}
              />
            </div>

            <div className={styles.inspectBody}>
              {editingName ? (
                <form className={styles.renameForm} onSubmit={handleSaveName}>
                  <input
                    type="text"
                    className={styles.renameInput}
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    maxLength={22}
                    placeholder="Fish name"
                    aria-label="Rename fish"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        setEditingName(false);
                      }
                    }}
                  />
                  <button
                    type="submit"
                    className={[styles.renameIconBtn, styles.renameIconBtnSave].join(' ')}
                    aria-label="Save fish name"
                  >
                    <Check size={14} strokeWidth={2} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={styles.renameIconBtn}
                    onClick={() => setEditingName(false)}
                    aria-label="Cancel rename"
                  >
                    <X size={14} strokeWidth={1.8} aria-hidden="true" />
                  </button>
                </form>
              ) : (
                <div className={styles.nameRow}>
                  <h2 className={styles.fishTitle}>{selectedFish.name}</h2>
                  <button
                    type="button"
                    className={styles.renameTrigger}
                    onClick={startEditingName}
                  >
                    <Pencil size={11} strokeWidth={1.7} aria-hidden="true" />
                    <span>Rename</span>
                  </button>
                </div>
              )}

              <span className={styles.inspectMetaLine}>
                {selectedFish.rarityLabel} · {selectedFish.species} ·{' '}
                {getBodyConditionLabel(selectedFish.scaleY, selectedFish.alive)}
              </span>

              <div className={styles.statStack}>
                <div className={styles.statItem}>
                  <div className={styles.statRow}>
                    <span>Fullness</span>
                    <span className={styles.statValue}>
                      {selectedFish.alive ? `${selectedFish.hunger}%` : '0%'}
                    </span>
                  </div>
                  <WaterCapsule
                    percentage={selectedFish.alive ? selectedFish.hunger : 0}
                    status={getCapsuleStatus(selectedFish.hunger, selectedFish.alive)}
                    height={6}
                    label="Fish fullness"
                  />
                </div>

                <div className={styles.statItem}>
                  <div className={styles.statRow}>
                    <span>Vitality</span>
                    <span className={styles.statValue}>{selectedFish.healthPercent}%</span>
                  </div>
                  <WaterCapsule
                    percentage={selectedFish.healthPercent}
                    status={getCapsuleStatus(selectedFish.healthPercent, selectedFish.alive)}
                    height={6}
                    label="Fish vitality"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className={styles.inspectFooterRow}>
            <span>
              Body size:{' '}
              <strong className={styles.inspectFooterStrong}>
                {Math.round(selectedFish.scaleY * 100)}%
              </strong>
            </span>
            <span>
              <Heart
                size={11}
                strokeWidth={1.8}
                style={{ verticalAlign: '-1px', marginRight: '4px' }}
                aria-hidden="true"
              />
              Fed <strong className={styles.inspectFooterStrong}>{selectedFish.feedsCount}</strong>{' '}
              {selectedFish.feedsCount === 1 ? 'time' : 'times'}
            </span>
          </div>
        </section>
      ) : null}

      {/* School Roster (All Fish in Tank + Rename Selection) */}
      <section className={styles.card} aria-label="Fish in your aquarium">
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Your fish school</h2>
          <span className={styles.sectionHint}>Tap any fish to inspect or rename</span>
        </div>

        <div className={styles.schoolGrid}>
          {aquariumView.fish.map((fish) => {
            const suit = SUIT_CATALOG[fish.suitId] ?? SUIT_CATALOG[DEFAULT_SUIT_ID];
            const isSelected = fish.id === selectedFish?.id;
            return (
              <button
                key={fish.id}
                type="button"
                className={[styles.fishTile, isSelected ? styles.fishTileActive : '']
                  .filter(Boolean)
                  .join(' ')}
                aria-pressed={isSelected}
                onClick={() => handleSelectFish(fish.id)}
              >
                <span className={styles.fishTileAvatar}>
                  <img
                    src={suit.imageUrl}
                    alt=""
                    className={[
                      styles.fishTileImg,
                      !fish.alive ? styles.fishTileImgDead : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  />
                </span>
                <span className={styles.fishTileInfo}>
                  <span className={styles.fishTileName}>{fish.name}</span>
                  <span className={styles.fishTileMeta}>
                    {fish.alive ? `${fish.rarityLabel} · ${fish.hunger}% full` : 'Perished'}
                  </span>
                </span>
              </button>
            );
          })}

          {aquariumView.fish.length < 6 && aquariumView.tier.nextThresholdMinor !== null ? (
            <div className={styles.lockedTile} aria-label="Next companion unlock requirement">
              <span className={styles.lockedIcon} aria-hidden="true">
                <Droplets size={15} strokeWidth={1.5} />
              </span>
              <span className={styles.lockedText}>
                <span className={styles.lockedTitle}>Multiply school</span>
                <span className={styles.lockedSub}>
                  At {formatMoney(aquariumView.tier.nextThresholdMinor, currency)}
                </span>
              </span>
            </div>
          ) : null}
        </div>
      </section>

      {/* Wealth-to-Rarity Guide */}
      <section className={styles.card} aria-label="Rarity tiers">
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Wealth rarity tiers</h2>
          <span className={styles.sectionHint}>Balance shapes your tank</span>
        </div>

        <div className={styles.tierList}>
          {RARITY_TIERS.map((tier) => {
            const isCurrent = tier.rarity === aquariumView.tier.rarity;
            const rangeText =
              tier.rarity === 'starved'
                ? formatMoney(0, currency)
                : `${formatMoney(tier.minMinor, currency)}+`;
            return (
              <div
                key={tier.rarity}
                className={[styles.tierRowItem, isCurrent ? styles.tierRowItemCurrent : '']
                  .filter(Boolean)
                  .join(' ')}
              >
                <div className={styles.tierRowLeft}>
                  <span className={styles.tierRowName}>{tier.label}</span>
                  <span className={styles.tierRowSpecies}>{tier.species}</span>
                </div>
                <span className={styles.tierRowRight}>
                  {rangeText} · {tier.targetFishCount}x
                </span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
