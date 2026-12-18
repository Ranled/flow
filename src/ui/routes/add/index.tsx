import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowLeftRight,
  Delete,
  Lock,
  Plus,
  X,
} from 'lucide-react';
import { webHaptics } from '../../../adapters/web/webHaptics';
import { CURRENCIES, DEFAULT_CURRENCY } from '../../../core/constants';
import {
  computeWalletBalance,
  getActiveBusiness,
  getScopeLabel,
  getWorkspaceCategories,
  getWorkspaceGoals,
  getWorkspaceWallets,
} from '../../../core/ledger';
import { resolveQuickLogReaction } from '../../../core/mascotCopy';
import {
  formatMoney,
  getCurrencySymbol,
  parseMajorToMinor,
} from '../../../core/moneyFormat';
import type { Category, CurrencyCode, TransactionType } from '../../../core/types';
import { useFlowStore } from '../../../state/useFlowStore';
import { BusinessAvatar } from '../../components/BusinessAvatar';
import { CategoryBadge } from '../../components/CategoryBadge';
import { MoneyAmount } from '../../components/MoneyAmount';
import { TactileCard } from '../../components/TactileCard';
import { FlowPeekingMascot, type PeekingMood } from '../../mascot/FlowPeekingMascot';
import { NewCategorySheet } from './NewCategorySheet';
import styles from './AddFlowRoute.module.css';

function toLocalDateInputValue(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function toLocalTimeInputValue(date: Date): string {
  const h = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${min}`;
}

function sanitizeAmountInput(raw: string, decimals: number): string {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  if (!cleaned) return '';

  if (decimals === 0) {
    return cleaned.replace(/\./g, '').slice(0, 9);
  }

  const firstDot = cleaned.indexOf('.');
  if (firstDot === -1) {
    return cleaned.slice(0, 9);
  }

  const intPart = cleaned.slice(0, firstDot).slice(0, 9);
  const fracPart = cleaned
    .slice(firstDot + 1)
    .replace(/\./g, '')
    .slice(0, decimals);

  return `${intPart || '0'}.${fracPart}`;
}

function minorToEditableString(minor: number, decimals: number): string {
  if (minor <= 0) return '';
  if (decimals === 0) return String(Math.round(minor));
  const divisor = 10 ** decimals;
  const major = minor / divisor;
  return Number.isInteger(major) ? String(major) : major.toFixed(decimals);
}

function getQuickChips(currency: CurrencyCode): number[] {
  if (currency === 'PHP' || currency === 'JPY') {
    return [100, 300, 500, 1000];
  }
  return [10, 25, 50, 100];
}

function parseTransactionTypeParam(raw: string | null): TransactionType | null {
  if (raw === 'expense' || raw === 'income' || raw === 'transfer') {
    return raw;
  }
  return null;
}

export function AddFlowRoute() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const snapshot = useFlowStore((s) => s.snapshot);
  const addTransaction = useFlowStore((s) => s.addTransaction);
  const boopMascot = useFlowStore((s) => s.boopMascot);
  const showToast = useFlowStore((s) => s.showToast);

  const activeWorkspace = snapshot.activeWorkspace;
  const activeBusinessId = snapshot.activeBusinessId;
  const activeBusiness = getActiveBusiness(snapshot);
  const scopeLabel = getScopeLabel(snapshot);

  const currency = snapshot.preferences.currency ?? DEFAULT_CURRENCY;
  const currencyCfg = CURRENCIES[currency] ?? CURRENCIES[DEFAULT_CURRENCY];
  const currencySymbol = getCurrencySymbol(currency);

  const returnTo =
    (location.state as { from?: string } | null)?.from || '/';

  const wsWallets = useMemo(
    () => getWorkspaceWallets(snapshot.wallets, activeWorkspace, false, activeBusinessId),
    [snapshot.wallets, activeWorkspace, activeBusinessId],
  );

  const wsAllCategories = useMemo(
    () =>
      getWorkspaceCategories(
        snapshot.categories,
        activeWorkspace,
        undefined,
        activeBusinessId,
      ),
    [snapshot.categories, activeWorkspace, activeBusinessId],
  );

  const wsGoals = useMemo(
    () => getWorkspaceGoals(snapshot.goals, activeWorkspace, activeBusinessId),
    [snapshot.goals, activeWorkspace, activeBusinessId],
  );

  const walletBalances = useMemo(() => {
    const map = new Map<string, number>();
    for (const wallet of wsWallets) {
      map.set(wallet.id, computeWalletBalance(wallet, snapshot.transactions));
    }
    return map;
  }, [wsWallets, snapshot.transactions]);

  const initialQuery = useMemo(() => {
    const typeParam = parseTransactionTypeParam(searchParams.get('type'));
    const walletParam = searchParams.get('wallet');
    const categoryParam = searchParams.get('category');
    const goalParam = searchParams.get('goal');

    const matchedCategory = categoryParam
      ? wsAllCategories.find((c) => c.id === categoryParam)
      : undefined;

    const resolvedType: TransactionType =
      typeParam ?? matchedCategory?.kind ?? 'expense';

    const matchedWallet = walletParam
      ? wsWallets.find((w) => w.id === walletParam)
      : undefined;
    const defaultWallet =
      matchedWallet ?? wsWallets.find((w) => w.isDefault) ?? wsWallets[0];

    const fallbackToWallet = wsWallets.find((w) => w.id !== defaultWallet?.id);

    const matchedGoal = goalParam
      ? wsGoals.find((g) => g.id === goalParam)
      : undefined;

    return {
      type: resolvedType,
      walletId: defaultWallet?.id ?? '',
      toWalletId: fallbackToWallet?.id ?? '',
      categoryId: matchedCategory?.id ?? '',
      goalId: matchedGoal?.id,
    };
  }, [searchParams, wsAllCategories, wsWallets, wsGoals]);

  const [type, setType] = useState<TransactionType>(initialQuery.type);
  const [amountRaw, setAmountRaw] = useState('');
  const [walletId, setWalletId] = useState(initialQuery.walletId);
  const [toWalletId, setToWalletId] = useState(initialQuery.toWalletId);
  const [categoryId, setCategoryId] = useState(initialQuery.categoryId);
  const [linkedGoalId, setLinkedGoalId] = useState<string | undefined>(
    initialQuery.goalId,
  );
  const [merchant, setMerchant] = useState('');
  const [note, setNote] = useState('');

  const [dateValue, setDateValue] = useState(() => toLocalDateInputValue(new Date()));
  const [timeValue, setTimeValue] = useState(() => toLocalTimeInputValue(new Date()));

  const [amountError, setAmountError] = useState('');
  const [newCategoryOpen, setNewCategoryOpen] = useState(false);

  const categoriesForType = useMemo(() => {
    if (type === 'transfer') return [];
    return getWorkspaceCategories(
      snapshot.categories,
      activeWorkspace,
      type,
      activeBusinessId,
    );
  }, [snapshot.categories, activeWorkspace, type, activeBusinessId]);

  // Keep selections locked to active workspace and active business
  useEffect(() => {
    const validFrom = wsWallets.some((w) => w.id === walletId);
    let nextFrom = walletId;
    if (!validFrom) {
      const def = wsWallets.find((w) => w.isDefault) ?? wsWallets[0];
      nextFrom = def?.id ?? '';
      setWalletId(nextFrom);
    }

    const validTo =
      wsWallets.some((w) => w.id === toWalletId) && toWalletId !== nextFrom;
    if (!validTo) {
      const other = wsWallets.find((w) => w.id !== nextFrom);
      setToWalletId(other?.id ?? '');
    }
  }, [wsWallets, walletId, toWalletId]);

  useEffect(() => {
    if (type === 'transfer') return;
    const validCat = categoriesForType.some((c) => c.id === categoryId);
    if (!validCat) {
      setCategoryId(categoriesForType[0]?.id ?? '');
    }
  }, [categoriesForType, categoryId, type]);

  useEffect(() => {
    if (linkedGoalId && !wsGoals.some((g) => g.id === linkedGoalId)) {
      setLinkedGoalId(undefined);
    }
  }, [linkedGoalId, wsGoals]);

  useEffect(() => {
    if (newCategoryOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        event.preventDefault();
        navigate(returnTo);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [newCategoryOpen, navigate, returnTo]);

  const linkedGoal = useMemo(
    () => (linkedGoalId ? wsGoals.find((g) => g.id === linkedGoalId) : undefined),
    [linkedGoalId, wsGoals],
  );

  const selectedCategory = useMemo(
    () => categoriesForType.find((c) => c.id === categoryId),
    [categoriesForType, categoryId],
  );

  const amountMinor = useMemo(
    () => parseMajorToMinor(amountRaw, currency),
    [amountRaw, currency],
  );

  const peekingMood: PeekingMood = useMemo(() => {
    if (type === 'income') return 'happy';
    if (type === 'transfer') return 'coach';
    return amountMinor > 0 ? 'focused' : 'peeking';
  }, [type, amountMinor]);

  const reactionLine = useMemo(
    () =>
      resolveQuickLogReaction(
        type,
        selectedCategory?.name ?? '',
        activeWorkspace,
      ),
    [type, selectedCategory?.name, activeWorkspace],
  );

  const quickChips = useMemo(() => getQuickChips(currency), [currency]);

  const todayKey = useMemo(() => toLocalDateInputValue(new Date()), []);
  const yesterdayKey = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return toLocalDateInputValue(d);
  }, []);

  const handleAddQuickChip = (majorAmount: number) => {
    webHaptics.light();
    const multiplier = currencyCfg.decimals === 0 ? 1 : 10 ** currencyCfg.decimals;
    const nextMinor = amountMinor + majorAmount * multiplier;
    setAmountRaw(minorToEditableString(nextMinor, currencyCfg.decimals));
    if (amountError) setAmountError('');
  };

  const handleKeypadPress = (key: string) => {
    webHaptics.light();
    if (amountError) setAmountError('');

    if (key === 'backspace') {
      setAmountRaw((prev) => prev.slice(0, -1));
      return;
    }

    if (key === '.') {
      if (currencyCfg.decimals === 0) return;
      setAmountRaw((prev) => {
        if (prev.includes('.')) return prev;
        return prev ? `${prev}.` : '0.';
      });
      return;
    }

    setAmountRaw((prev) => sanitizeAmountInput(`${prev}${key}`, currencyCfg.decimals));
  };

  const handleSwapWallets = () => {
    if (!walletId || !toWalletId) return;
    webHaptics.light();
    setWalletId(toWalletId);
    setToWalletId(walletId);
  };

  const handleCreatedCategory = (created: Category) => {
    setCategoryId(created.id);
  };

  const buildIsoTimestamp = (): string => {
    const [yStr, mStr, dStr] = dateValue.split('-');
    const [hStr, minStr] = timeValue.split(':');
    const year = Number.parseInt(yStr, 10);
    const month = Number.parseInt(mStr, 10);
    const day = Number.parseInt(dStr, 10);
    const hours = Number.parseInt(hStr ?? '12', 10);
    const minutes = Number.parseInt(minStr ?? '0', 10);

    if (
      Number.isFinite(year) &&
      Number.isFinite(month) &&
      Number.isFinite(day)
    ) {
      const localDate = new Date(
        year,
        month - 1,
        day,
        Number.isFinite(hours) ? hours : 12,
        Number.isFinite(minutes) ? minutes : 0,
        0,
        0,
      );
      if (!Number.isNaN(localDate.getTime())) {
        return localDate.toISOString();
      }
    }
    return new Date().toISOString();
  };

  const canSubmitTransfer =
    type !== 'transfer' ||
    (Boolean(walletId) && Boolean(toWalletId) && walletId !== toWalletId);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();

    if (amountMinor <= 0) {
      setAmountError('Enter an amount to log');
      return;
    }

    if (!walletId) {
      setAmountError('Choose a wallet first');
      return;
    }

    if (type === 'transfer' && (!toWalletId || toWalletId === walletId)) {
      setAmountError('Choose two different wallets for a transfer');
      return;
    }

    const fallbackTransferCategory =
      wsAllCategories.find((c) => c.kind === 'transfer') ??
      wsAllCategories[0];

    const resolvedCategoryId =
      type === 'transfer'
        ? fallbackTransferCategory?.id ?? 'transfer'
        : categoryId || categoriesForType[0]?.id || wsAllCategories[0]?.id || 'entry';

    const toWalletObj = wsWallets.find((w) => w.id === toWalletId);

    webHaptics.medium();

    addTransaction({
      type,
      amountMinor,
      walletId,
      toWalletId: type === 'transfer' ? toWalletId : undefined,
      categoryId: resolvedCategoryId,
      merchant: merchant.trim(),
      note: note.trim(),
      timestamp: buildIsoTimestamp(),
      goalId: linkedGoal?.id,
    });

    if (type === 'transfer' && toWalletObj) {
      const formatted = formatMoney(amountMinor, currency, { signed: 'transfer' });
      showToast(`Transferred ${formatted} to ${toWalletObj.name}`);
    }

    navigate(returnTo, { replace: true });
  };

  const submitFormatted =
    amountMinor > 0 ? formatMoney(amountMinor, currency) : '';

  const keypadKeys =
    currencyCfg.decimals === 0
      ? ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'backspace']
      : ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'backspace'];

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <button
          type="button"
          className={styles.backBtn}
          onClick={() => navigate(returnTo)}
        >
          <ArrowLeft size={15} strokeWidth={1.5} aria-hidden="true" />
          <span>Back</span>
          <kbd className={styles.escKeycap}>Esc</kbd>
        </button>

        <div
          className={[
            styles.scopeLock,
            activeWorkspace === 'business' ? styles.scopeLockBusiness : '',
          ]
            .filter(Boolean)
            .join(' ')}
          aria-label={`Logging into ${scopeLabel}`}
        >
          {activeWorkspace === 'business' && snapshot.businesses.length > 0 ? (
            <BusinessAvatar business={activeBusiness} size="xs" />
          ) : (
            <Lock size={13} strokeWidth={1.5} aria-hidden="true" />
          )}
          <span className={styles.scopeLockText}>{scopeLabel}</span>
        </div>
      </header>

      <form className={styles.formLayout} onSubmit={handleSubmit} noValidate>
        <div className={styles.column}>
          <div className={styles.peekingWrap}>
            <FlowPeekingMascot
              mood={peekingMood}
              tip={reactionLine}
              size="sm"
              align="left"
              overlapPx={12}
              showBubble
              onBoop={boopMascot}
            />

            <TactileCard padding="compact">
              <div className={styles.amountCardBody}>
                <div
                  className={styles.typeTrack}
                  role="tablist"
                  aria-label="Flow type"
                >
                  {(
                    [
                      { id: 'expense', label: 'Spend' },
                      { id: 'income', label: 'Income' },
                      { id: 'transfer', label: 'Transfer' },
                    ] as const
                  ).map((item) => {
                    const active = type === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        className={[
                          styles.typeSegment,
                          active ? styles.typeSegmentActive : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        onClick={() => {
                          webHaptics.light();
                          setType(item.id);
                          setAmountError('');
                        }}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                <div className={styles.amountInputWrap}>
                  <span className={styles.currencySymbol} aria-hidden="true">
                    {currencySymbol}
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label="Amount"
                    placeholder={currencyCfg.decimals === 0 ? '0' : '0.00'}
                    value={amountRaw}
                    onChange={(event) => {
                      setAmountRaw(
                        sanitizeAmountInput(
                          event.target.value,
                          currencyCfg.decimals,
                        ),
                      );
                      if (amountError) setAmountError('');
                    }}
                    className={[
                      styles.amountInput,
                      type === 'income' ? styles.amountIncome : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    autoComplete="off"
                  />
                  {amountRaw ? (
                    <button
                      type="button"
                      className={styles.clearAmountBtn}
                      onClick={() => {
                        setAmountRaw('');
                        setAmountError('');
                      }}
                    >
                      Clear
                    </button>
                  ) : null}
                </div>

                {amountError ? (
                  <p className={styles.amountError} role="alert">
                    {amountError}
                  </p>
                ) : null}

                <div className={styles.chipRow} aria-label="Quick amounts">
                  {quickChips.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      className={styles.amountChip}
                      onClick={() => handleAddQuickChip(chip)}
                    >
                      +{chip.toLocaleString('en-US')}
                    </button>
                  ))}
                </div>

                <div className={styles.mobileKeypad} aria-label="Number keypad">
                  {keypadKeys.map((key) => (
                    <button
                      key={key}
                      type="button"
                      className={styles.keypadKey}
                      aria-label={key === 'backspace' ? 'Delete digit' : key}
                      onClick={() => handleKeypadPress(key)}
                    >
                      {key === 'backspace' ? (
                        <Delete size={16} strokeWidth={1.5} aria-hidden="true" />
                      ) : (
                        key
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </TactileCard>
          </div>

          {linkedGoal ? (
            <div className={styles.goalBanner}>
              <span>Linked savings pot · {linkedGoal.name}</span>
              <button
                type="button"
                className={styles.goalBannerClear}
                aria-label="Remove savings pot link"
                onClick={() => setLinkedGoalId(undefined)}
              >
                <X size={15} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </div>

        <div className={styles.column}>
          <TactileCard padding="compact">
            <div className={styles.detailsBody}>
              {type !== 'transfer' ? (
                <div className={styles.section}>
                  <div className={styles.sectionHeader}>
                    <span className={styles.sectionLabel}>Where</span>
                    <span className={styles.sectionHeaderRight}>
                      <span className={styles.sectionMeta}>
                        {selectedCategory?.name ?? 'Choose category'}
                      </span>
                      <Link to="/settings#categories" className={styles.manageLink}>
                        Edit
                      </Link>
                    </span>
                  </div>

                  <div
                    className={styles.categoryGrid}
                    role="radiogroup"
                    aria-label="Category"
                  >
                    {categoriesForType.map((cat) => {
                      const active = cat.id === categoryId;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          className={[
                            styles.categoryBtn,
                            active ? styles.categoryBtnActive : '',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                          onClick={() => {
                            webHaptics.light();
                            setCategoryId(cat.id);
                          }}
                        >
                          <CategoryBadge
                            icon={cat.icon}
                            swatch={cat.swatch}
                            size="sm"
                          />
                          <span className={styles.categoryName}>{cat.name}</span>
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      className={styles.newCategoryBtn}
                      onClick={() => setNewCategoryOpen(true)}
                    >
                      <Plus size={15} strokeWidth={1.5} aria-hidden="true" />
                      <span>New category</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className={styles.transferStack}>
                  <div className={styles.section}>
                    <div className={styles.sectionHeader}>
                      <span className={styles.sectionLabel}>From wallet</span>
                    </div>
                    <div className={styles.walletGrid}>
                      {wsWallets.map((wallet) => {
                        const active = wallet.id === walletId;
                        return (
                          <button
                            key={wallet.id}
                            type="button"
                            className={[
                              styles.walletBtn,
                              active ? styles.walletBtnActive : '',
                            ]
                              .filter(Boolean)
                              .join(' ')}
                            onClick={() => {
                              webHaptics.light();
                              setWalletId(wallet.id);
                              if (wallet.id === toWalletId) {
                                const alt = wsWallets.find((w) => w.id !== wallet.id);
                                setToWalletId(alt?.id ?? '');
                              }
                            }}
                          >
                            <span className={styles.walletName}>{wallet.name}</span>
                            <MoneyAmount
                              amountMinor={walletBalances.get(wallet.id) ?? 0}
                              size="sm"
                              tone="muted"
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {wsWallets.length >= 2 ? (
                    <>
                      <div className={styles.transferMidRow}>
                        <span className={styles.transferHairline} />
                        <button
                          type="button"
                          className={styles.swapBtn}
                          onClick={handleSwapWallets}
                        >
                          <ArrowLeftRight
                            size={14}
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                          <span>Swap</span>
                        </button>
                        <span className={styles.transferHairline} />
                      </div>

                      <div className={styles.section}>
                        <div className={styles.sectionHeader}>
                          <span className={styles.sectionLabel}>To wallet</span>
                        </div>
                        <div className={styles.walletGrid}>
                          {wsWallets.map((wallet) => {
                            const active = wallet.id === toWalletId;
                            const sameAsFrom = wallet.id === walletId;
                            return (
                              <button
                                key={wallet.id}
                                type="button"
                                disabled={sameAsFrom}
                                className={[
                                  styles.walletBtn,
                                  active ? styles.walletBtnActive : '',
                                ]
                                  .filter(Boolean)
                                  .join(' ')}
                                onClick={() => {
                                  webHaptics.light();
                                  setToWalletId(wallet.id);
                                }}
                              >
                                <span className={styles.walletName}>
                                  {wallet.name}
                                </span>
                                <MoneyAmount
                                  amountMinor={walletBalances.get(wallet.id) ?? 0}
                                  size="sm"
                                  tone="muted"
                                />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className={styles.transferNotice}>
                      <span>Add a second wallet to transfer</span>
                      <Link to="/wallets" className={styles.transferNoticeLink}>
                        Wallets
                      </Link>
                    </div>
                  )}
                </div>
              )}

              {type !== 'transfer' ? (
                <>
                  <div className={styles.divider} role="separator" />
                  <div className={styles.section}>
                    <div className={styles.sectionHeader}>
                      <span className={styles.sectionLabel}>How</span>
                      <span className={styles.sectionMeta}>Wallet</span>
                    </div>

                    <div
                      className={styles.walletGrid}
                      role="radiogroup"
                      aria-label="Wallet"
                    >
                      {wsWallets.map((wallet) => {
                        const active = wallet.id === walletId;
                        return (
                          <button
                            key={wallet.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            className={[
                              styles.walletBtn,
                              active ? styles.walletBtnActive : '',
                            ]
                              .filter(Boolean)
                              .join(' ')}
                            onClick={() => {
                              webHaptics.light();
                              setWalletId(wallet.id);
                            }}
                          >
                            <span className={styles.walletName}>{wallet.name}</span>
                            <MoneyAmount
                              amountMinor={walletBalances.get(wallet.id) ?? 0}
                              size="sm"
                              tone="muted"
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : null}

              <div className={styles.divider} role="separator" />

              <div className={styles.section}>
                <div className={styles.sectionHeader}>
                  <span className={styles.sectionLabel}>When</span>
                  <div className={styles.whenQuickGroup}>
                    <button
                      type="button"
                      className={[
                        styles.whenChip,
                        dateValue === todayKey ? styles.whenChipActive : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => {
                        const now = new Date();
                        setDateValue(toLocalDateInputValue(now));
                        setTimeValue(toLocalTimeInputValue(now));
                      }}
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      className={[
                        styles.whenChip,
                        dateValue === yesterdayKey ? styles.whenChipActive : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => setDateValue(yesterdayKey)}
                    >
                      Yesterday
                    </button>
                  </div>
                </div>

                <div className={styles.whenRow}>
                  <input
                    type="date"
                    aria-label="Date"
                    value={dateValue}
                    onChange={(event) => setDateValue(event.target.value)}
                    className={styles.textInput}
                  />
                  <input
                    type="time"
                    aria-label="Time"
                    value={timeValue}
                    onChange={(event) => setTimeValue(event.target.value)}
                    className={styles.textInput}
                  />
                </div>
              </div>

              <div className={styles.divider} role="separator" />

              <div className={styles.section}>
                <div className={styles.sectionHeader}>
                  <span className={styles.sectionLabel}>What</span>
                  <span className={styles.sectionMeta}>Optional</span>
                </div>

                <div className={styles.whatStack}>
                  <input
                    type="text"
                    aria-label="Merchant or place"
                    value={merchant}
                    onChange={(event) => setMerchant(event.target.value)}
                    placeholder={
                      type === 'transfer'
                        ? 'Transfer label'
                        : activeWorkspace === 'business'
                          ? 'Merchant or client'
                          : 'Merchant or place'
                    }
                    className={styles.textInput}
                    maxLength={64}
                  />

                  <input
                    type="text"
                    aria-label="Note"
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    placeholder="Add a note"
                    className={styles.textInput}
                    maxLength={140}
                  />
                </div>
              </div>

              <button
                type="submit"
                className={styles.submitBtn}
                disabled={!canSubmitTransfer}
              >
                <span>Log flow</span>
                {submitFormatted ? (
                  <span className={styles.submitAmount}>· {submitFormatted}</span>
                ) : null}
              </button>
            </div>
          </TactileCard>
        </div>
      </form>

      <NewCategorySheet
        open={newCategoryOpen}
        onClose={() => setNewCategoryOpen(false)}
        workspace={activeWorkspace}
        businessName={activeWorkspace === 'business' ? activeBusiness.name : undefined}
        kind={type === 'income' ? 'income' : 'expense'}
        onCreated={handleCreatedCategory}
      />
    </div>
  );
}
