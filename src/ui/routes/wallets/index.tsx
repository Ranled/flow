import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  Building2,
  Check,
  CreditCard,
  Landmark,
  Pencil,
  Plus,
  Shield,
  Star,
  Wallet as WalletIcon,
  Wifi,
} from 'lucide-react';
import { webHaptics } from '../../../adapters/web/webHaptics';
import { CURRENCIES } from '../../../core/constants';
import {
  computeTotalBalance,
  computeWalletBalance,
  getActiveBusiness,
  getWorkspaceTransactions,
  getWorkspaceWallets,
} from '../../../core/ledger';
import { getCurrencySymbol, parseMajorToMinor } from '../../../core/moneyFormat';
import type { CurrencyCode, Wallet, WalletFinish, WalletType } from '../../../core/types';
import { useFlowStore } from '../../../state/useFlowStore';
import { BottomSheet } from '../../components/BottomSheet';
import { BusinessAvatar } from '../../components/BusinessAvatar';
import { MoneyAmount } from '../../components/MoneyAmount';
import styles from './WalletsRoute.module.css';

function formatMinorForInput(amountMinor: number, currency: CurrencyCode): string {
  const decimals = CURRENCIES[currency]?.decimals ?? 2;
  const safe = Number.isFinite(amountMinor) ? Math.round(amountMinor) : 0;
  if (decimals === 0) return String(safe);
  const value = safe / 10 ** decimals;
  return Number.isInteger(value) ? String(value) : value.toFixed(decimals);
}

const WALLET_TYPE_LABELS: Record<WalletType, string> = {
  bank: 'Bank account',
  ewallet: 'E-wallet',
  cash: 'Cash envelope',
  credit: 'Credit card',
  'business-operating': 'Operating account',
  'savings-vault': 'Reserve vault',
};

const WALLET_TYPE_OPTIONS: Array<{ value: WalletType; label: string }> = [
  { value: 'bank', label: 'Bank' },
  { value: 'ewallet', label: 'E-wallet' },
  { value: 'cash', label: 'Cash' },
  { value: 'credit', label: 'Credit' },
  { value: 'business-operating', label: 'Operating' },
  { value: 'savings-vault', label: 'Vault' },
];

const FINISH_OPTIONS: Array<{
  value: WalletFinish;
  label: string;
  swatchClass: string;
}> = [
  { value: 'slate', label: 'Slate', swatchClass: styles.swatchSlate },
  { value: 'linen', label: 'Linen', swatchClass: styles.swatchLinen },
  { value: 'charcoal', label: 'Charcoal', swatchClass: styles.swatchCharcoal },
  { value: 'camel', label: 'Camel', swatchClass: styles.swatchCamel },
];

const CARD_PREFIXES = ['5337 8622 4901', '4512 9044 1820', '5218 3309 7416', '4916 7420 6183'];

function formatMaskedCardNumber(wallet: Wallet, index: number): string {
  const prefix = CARD_PREFIXES[index % CARD_PREFIXES.length];
  if (wallet.lastFour) {
    const firstTwoGroups = prefix.split(' ').slice(0, 2).join(' ');
    return `${firstTwoGroups} \u2022\u2022\u2022\u2022 ${wallet.lastFour}`;
  }
  return `${prefix} \u2022\u2022\u2022\u2022`;
}

function WalletTypeGlyph({ type, size = 16 }: { type: WalletType; size?: number }) {
  switch (type) {
    case 'bank':
      return <Landmark size={size} strokeWidth={1.5} aria-hidden="true" />;
    case 'ewallet':
      return <WalletIcon size={size} strokeWidth={1.5} aria-hidden="true" />;
    case 'cash':
      return <Banknote size={size} strokeWidth={1.5} aria-hidden="true" />;
    case 'credit':
      return <CreditCard size={size} strokeWidth={1.5} aria-hidden="true" />;
    case 'business-operating':
      return <Building2 size={size} strokeWidth={1.5} aria-hidden="true" />;
    case 'savings-vault':
      return <Shield size={size} strokeWidth={1.5} aria-hidden="true" />;
  }
}

export function WalletsRoute() {
  const snapshot = useFlowStore((s) => s.snapshot);
  const addWallet = useFlowStore((s) => s.addWallet);
  const updateWallet = useFlowStore((s) => s.updateWallet);

  const activeWorkspace = snapshot.activeWorkspace;
  const currency = snapshot.preferences.currency;
  const currencySymbol = getCurrencySymbol(currency);
  const activeBusiness = useMemo(() => getActiveBusiness(snapshot), [snapshot]);
  const activeBusinessId = activeWorkspace === 'business' ? activeBusiness.id : undefined;

  const [featuredId, setFeaturedId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingWalletId, setEditingWalletId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [walletType, setWalletType] = useState<WalletType>('bank');
  const [finish, setFinish] = useState<WalletFinish>('slate');
  const [balanceInput, setBalanceInput] = useState('');
  const [creditLimitInput, setCreditLimitInput] = useState('');
  const [lastFour, setLastFour] = useState('');
  const [isDefault, setIsDefault] = useState(false);

  const wsWallets = useMemo(
    () => getWorkspaceWallets(snapshot.wallets, activeWorkspace, false, activeBusinessId),
    [snapshot.wallets, activeWorkspace, activeBusinessId],
  );

  const wsTransactions = useMemo(
    () => getWorkspaceTransactions(snapshot.transactions, activeWorkspace, activeBusinessId),
    [snapshot.transactions, activeWorkspace, activeBusinessId],
  );

  const totalBalanceMinor = useMemo(
    () =>
      computeTotalBalance(
        snapshot.wallets,
        snapshot.transactions,
        activeWorkspace,
        activeBusinessId,
      ),
    [snapshot.wallets, snapshot.transactions, activeWorkspace, activeBusinessId],
  );

  const walletSummaries = useMemo(() => {
    const counts = new Map<string, number>();
    for (const tx of wsTransactions) {
      counts.set(tx.walletId, (counts.get(tx.walletId) ?? 0) + 1);
      if (tx.toWalletId) {
        counts.set(tx.toWalletId, (counts.get(tx.toWalletId) ?? 0) + 1);
      }
    }

    return wsWallets.map((wallet, index) => ({
      wallet,
      index,
      balanceMinor: computeWalletBalance(wallet, wsTransactions),
      txCount: counts.get(wallet.id) ?? 0,
    }));
  }, [wsWallets, wsTransactions]);

  // Reset featured wallet cleanly whenever workspace or active business changes
  useEffect(() => {
    const defaultWallet = wsWallets.find((w) => w.isDefault) ?? wsWallets[0] ?? null;
    setFeaturedId(defaultWallet?.id ?? null);
  }, [activeWorkspace, activeBusinessId, wsWallets.length]);

  const featured = useMemo(() => {
    if (walletSummaries.length === 0) return null;
    return (
      walletSummaries.find((item) => item.wallet.id === featuredId) ??
      walletSummaries.find((item) => item.wallet.isDefault) ??
      walletSummaries[0]
    );
  }, [walletSummaries, featuredId]);

  const openAddSheet = () => {
    setEditingWalletId(null);
    setName('');
    setWalletType(activeWorkspace === 'business' ? 'business-operating' : 'bank');
    setFinish(activeWorkspace === 'business' ? 'slate' : 'charcoal');
    setBalanceInput('');
    setCreditLimitInput('');
    setLastFour('');
    setIsDefault(wsWallets.length === 0);
    setSheetOpen(true);
  };

  const openEditSheet = (wallet: Wallet) => {
    setEditingWalletId(wallet.id);
    setName(wallet.name);
    setWalletType(wallet.type);
    setFinish(wallet.finish);
    setBalanceInput(formatMinorForInput(wallet.initialBalanceMinor, currency));
    setCreditLimitInput(
      wallet.creditLimitMinor !== undefined
        ? formatMinorForInput(wallet.creditLimitMinor, currency)
        : '',
    );
    setLastFour(wallet.lastFour ?? '');
    setIsDefault(Boolean(wallet.isDefault));
    setSheetOpen(true);
    webHaptics.light();
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;

    const initialBalanceMinor = parseMajorToMinor(balanceInput, currency);
    const cleanLastFour = lastFour.replace(/\D/g, '').slice(0, 4);
    const parsedLimit =
      walletType === 'credit' && creditLimitInput.trim()
        ? Math.max(0, parseMajorToMinor(creditLimitInput, currency))
        : undefined;

    if (editingWalletId) {
      updateWallet(editingWalletId, {
        name: cleanName,
        type: walletType,
        finish,
        initialBalanceMinor,
        creditLimitMinor: parsedLimit,
        lastFour: cleanLastFour || undefined,
        isDefault,
      });
      setFeaturedId(editingWalletId);
    } else {
      const created = addWallet({
        name: cleanName,
        type: walletType,
        finish,
        initialBalanceMinor,
        creditLimitMinor: parsedLimit,
        lastFour: cleanLastFour || undefined,
        isDefault,
      });
      setFeaturedId(created.id);
    }

    webHaptics.light();
    setSheetOpen(false);
    setEditingWalletId(null);
  };

  const scopeLabel =
    activeWorkspace === 'business' ? activeBusiness.name : 'Personal ledger';

  const featuredCreditPct =
    featured &&
    featured.wallet.type === 'credit' &&
    featured.wallet.creditLimitMinor &&
    featured.wallet.creditLimitMinor > 0
      ? featured.balanceMinor < 0
        ? Math.min(
            100,
            Math.round((Math.abs(featured.balanceMinor) / featured.wallet.creditLimitMinor) * 100),
          )
        : 0
      : null;

  return (
    <div className={styles.page}>
      {/* Top Bar: Paired [ Wallets | Goals ] + Add Wallet */}
      <header className={styles.topBar}>
        <nav className={styles.pairedSwitcher} aria-label="Wallets and goals">
          <Link
            to="/wallets"
            className={`${styles.switchLink} ${styles.switchLinkActive}`}
            aria-current="page"
          >
            Wallets
          </Link>
          <Link to="/goals" className={styles.switchLink}>
            Goals
          </Link>
        </nav>

        <button type="button" className={styles.addBtn} onClick={openAddSheet}>
          <Plus size={15} strokeWidth={1.5} aria-hidden="true" />
          <span>Add wallet</span>
        </button>
      </header>

      {walletSummaries.length === 0 || !featured ? (
        <section className={styles.emptyCard}>
          <span className={styles.emptyIconBox}>
            <WalletIcon size={20} strokeWidth={1.5} aria-hidden="true" />
          </span>
          <h2 className={styles.emptyTitle}>No wallets in {scopeLabel} yet</h2>
          <p className={styles.emptyText}>
            Add a bank account, e-wallet, or cash envelope to start tracking live balances.
          </p>
          <button type="button" className={styles.addBtn} onClick={openAddSheet}>
            <Plus size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>Add wallet</span>
          </button>
        </section>
      ) : (
        <div className={styles.layoutGrid}>
          <div className={styles.heroColumn}>
            {/* Iconic Matte-Black Hero Digital Wallet Card (Image 1 Screen 1) */}
            <article className={styles.heroCard} aria-label={`${featured.wallet.name} digital card`}>
              <span className={styles.heroCardOrb} aria-hidden="true" />

              <div className={styles.heroCardInner}>
                <div className={styles.heroCardTop}>
                  <div className={styles.heroCardBrand}>
                    <span className={styles.heroCardScopeRow}>
                      {activeWorkspace === 'business' && snapshot.businesses.length > 0 ? (
                        <BusinessAvatar business={activeBusiness} size="xs" />
                      ) : null}
                      <span className={styles.heroCardScope}>{scopeLabel}</span>
                    </span>
                    <span className={styles.heroCardType}>
                      {WALLET_TYPE_LABELS[featured.wallet.type]}
                    </span>
                  </div>

                  <div className={styles.heroCardTopRight}>
                    {featured.wallet.isDefault ? (
                      <span className={styles.heroDefaultPill}>Default</span>
                    ) : null}
                    <span className={styles.contactlessIcon} aria-hidden="true">
                      <Wifi size={17} strokeWidth={1.5} />
                    </span>
                  </div>
                </div>

                <div className={styles.heroCardBalanceBlock}>
                  <div className={styles.heroWalletNameRow}>
                    <span className={styles.heroWalletName}>{featured.wallet.name}</span>
                    <button
                      type="button"
                      className={styles.heroEditBtn}
                      onClick={() => openEditSheet(featured.wallet)}
                      aria-label={`Rename or edit ${featured.wallet.name}`}
                    >
                      <Pencil size={11} strokeWidth={1.7} aria-hidden="true" />
                      <span>Rename</span>
                    </button>
                  </div>
                  <MoneyAmount
                    amountMinor={featured.balanceMinor}
                    size="hero"
                    className={styles.heroCardAmount}
                  />
                  {featured.wallet.type === 'credit' && featured.wallet.creditLimitMinor ? (
                    <span className={styles.heroCreditNote}>
                      <span>Limit</span>
                      <MoneyAmount
                        amountMinor={featured.wallet.creditLimitMinor}
                        size="sm"
                        className={styles.heroCreditAmount}
                      />
                      {featuredCreditPct !== null ? <span>· {featuredCreditPct}% used</span> : null}
                    </span>
                  ) : null}
                </div>

                <div className={styles.heroCardBottom}>
                  <span className={styles.cardNumber}>
                    {formatMaskedCardNumber(featured.wallet, featured.index)}
                  </span>
                  <span className={styles.cardEntriesMeta}>
                    {featured.txCount === 0
                      ? 'New'
                      : `${featured.txCount} ${featured.txCount === 1 ? 'log' : 'logs'}`}
                  </span>
                </div>
              </div>
            </article>

            {/* Wallet Switcher Tabs */}
            {walletSummaries.length > 1 ? (
              <div className={styles.walletTabs} role="tablist" aria-label="Switch featured wallet">
                {walletSummaries.map(({ wallet }) => {
                  const active = wallet.id === featured.wallet.id;
                  return (
                    <button
                      key={wallet.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={`${styles.walletTab} ${active ? styles.walletTabActive : ''}`}
                      onClick={() => {
                        setFeaturedId(wallet.id);
                        webHaptics.light();
                      }}
                    >
                      <WalletTypeGlyph type={wallet.type} size={14} />
                      <span className={styles.walletTabName}>{wallet.name}</span>
                    </button>
                  );
                })}
              </div>
            ) : null}

            {/* Compact Quick Actions for Featured Wallet */}
            <div className={styles.quickActions}>
              <Link
                to={`/add?type=expense&wallet=${featured.wallet.id}`}
                className={styles.quickActionBtn}
              >
                <ArrowUpRight size={15} strokeWidth={1.5} aria-hidden="true" />
                <span>Log spend</span>
              </Link>

              <Link
                to={`/add?type=transfer&wallet=${featured.wallet.id}`}
                className={styles.quickActionBtn}
              >
                <ArrowLeftRight size={15} strokeWidth={1.5} aria-hidden="true" />
                <span>Transfer</span>
              </Link>

              {featured.wallet.isDefault ? (
                <span className={`${styles.quickActionBtn} ${styles.quickActionMuted}`}>
                  <Check size={15} strokeWidth={1.5} aria-hidden="true" />
                  <span>Default</span>
                </span>
              ) : (
                <button
                  type="button"
                  className={styles.quickActionBtn}
                  onClick={() => {
                    updateWallet(featured.wallet.id, { isDefault: true });
                    webHaptics.light();
                  }}
                >
                  <Star size={15} strokeWidth={1.5} aria-hidden="true" />
                  <span>Set default</span>
                </button>
              )}
            </div>
          </div>

          {/* All Workspace Wallets List */}
          <section className={styles.listColumn} aria-label="Workspace wallets">
            <div className={styles.listHeader}>
              <h2 className={styles.listTitle}>
                {activeWorkspace === 'business' ? 'Accounts' : 'All wallets'}
              </h2>
              <div className={styles.totalInline}>
                <span className={styles.totalLabel}>Total</span>
                <MoneyAmount
                  amountMinor={totalBalanceMinor}
                  size="sm"
                  className={styles.totalValue}
                />
              </div>
            </div>

            <ul className={styles.walletList}>
              {walletSummaries.map(({ wallet, balanceMinor, txCount }) => {
                const isSelected = wallet.id === featured.wallet.id;
                return (
                  <li
                    key={wallet.id}
                    className={`${styles.walletListItem} ${isSelected ? styles.walletListItemSelected : ''}`}
                  >
                    <button
                      type="button"
                      className={`${styles.walletRow} ${isSelected ? styles.walletRowSelected : ''}`}
                      onClick={() => {
                        setFeaturedId(wallet.id);
                        webHaptics.light();
                      }}
                    >
                      <span
                        className={`${styles.rowIcon} ${isSelected ? styles.rowIconSelected : ''}`}
                      >
                        <WalletTypeGlyph type={wallet.type} size={16} />
                      </span>

                      <div className={styles.rowMain}>
                        <div className={styles.rowNameLine}>
                          <span className={styles.rowName}>{wallet.name}</span>
                          {wallet.isDefault ? (
                            <span className={styles.rowDefaultDot}>Default</span>
                          ) : null}
                        </div>
                        <span className={styles.rowMeta}>
                          {WALLET_TYPE_LABELS[wallet.type]}
                          {wallet.lastFour ? ` · •••• ${wallet.lastFour}` : ''}
                        </span>
                      </div>

                      <div className={styles.rowRight}>
                        <MoneyAmount
                          amountMinor={balanceMinor}
                          size="sm"
                          className={styles.rowAmount}
                        />
                        <span className={styles.rowTxCount}>
                          {txCount} {txCount === 1 ? 'log' : 'logs'}
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      className={styles.rowEditBtn}
                      onClick={() => openEditSheet(wallet)}
                      aria-label={`Rename or edit ${wallet.name}`}
                      title={`Rename ${wallet.name}`}
                    >
                      <Pencil size={14} strokeWidth={1.5} aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      )}

      {/* Add / Edit Wallet Sheet */}
      <BottomSheet
        open={sheetOpen}
        onClose={() => {
          setSheetOpen(false);
          setEditingWalletId(null);
        }}
        title={editingWalletId ? 'Edit wallet' : 'Add wallet'}
        subtitle={
          editingWalletId
            ? `Rename or update details in ${scopeLabel}`
            : `Added strictly to ${scopeLabel}`
        }
        footer={
          <div className={styles.sheetFooter}>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={() => {
                setSheetOpen(false);
                setEditingWalletId(null);
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="add-wallet-form"
              className={styles.primaryBtn}
              disabled={!name.trim()}
            >
              {editingWalletId ? 'Save changes' : 'Save wallet'}
            </button>
          </div>
        }
      >
        <form id="add-wallet-form" className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.field}>
            <label htmlFor="wallet-name" className={styles.label}>
              Wallet name
            </label>
            <input
              id="wallet-name"
              type="text"
              className={styles.input}
              placeholder={
                activeWorkspace === 'business' ? 'Site Petty Cash' : 'Everyday Savings'
              }
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              required
              autoFocus
            />
          </div>

          <div className={styles.field}>
            <span className={styles.label}>Account type</span>
            <div className={styles.optionGrid} role="radiogroup" aria-label="Account type">
              {WALLET_TYPE_OPTIONS.map((option) => {
                const active = walletType === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`${styles.optionBtn} ${active ? styles.optionBtnActive : ''}`}
                    onClick={() => setWalletType(option.value)}
                  >
                    <WalletTypeGlyph type={option.value} size={15} />
                    <span>{option.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className={styles.field}>
            <span className={styles.label}>Card material</span>
            <div className={styles.finishGrid} role="radiogroup" aria-label="Card material">
              {FINISH_OPTIONS.map((option) => {
                const active = finish === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`${styles.finishBtn} ${active ? styles.finishBtnActive : ''}`}
                    onClick={() => setFinish(option.value)}
                  >
                    <span
                      className={`${styles.finishSwatch} ${option.swatchClass}`}
                      aria-hidden="true"
                    />
                    <span>{option.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className={styles.fieldRow}>
            <div className={styles.field}>
              <label htmlFor="wallet-balance" className={styles.label}>
                Starting balance
              </label>
              <div className={styles.amountWrap}>
                <span className={styles.currencyPrefix} aria-hidden="true">
                  {currencySymbol}
                </span>
                <input
                  id="wallet-balance"
                  type="text"
                  inputMode="decimal"
                  className={`${styles.input} ${styles.monoInput} ${styles.amountInput}`}
                  placeholder="0.00"
                  value={balanceInput}
                  onChange={(e) => setBalanceInput(e.target.value)}
                />
              </div>
            </div>

            <div className={styles.field}>
              <label htmlFor="wallet-last4" className={styles.label}>
                Last 4 digits
              </label>
              <input
                id="wallet-last4"
                type="text"
                inputMode="numeric"
                className={`${styles.input} ${styles.monoInput}`}
                placeholder="Optional"
                value={lastFour}
                onChange={(e) => setLastFour(e.target.value.replace(/\D/g, '').slice(0, 4))}
                maxLength={4}
              />
            </div>
          </div>

          {walletType === 'credit' ? (
            <div className={styles.field}>
              <label htmlFor="wallet-limit" className={styles.label}>
                Credit limit
              </label>
              <div className={styles.amountWrap}>
                <span className={styles.currencyPrefix} aria-hidden="true">
                  {currencySymbol}
                </span>
                <input
                  id="wallet-limit"
                  type="text"
                  inputMode="decimal"
                  className={`${styles.input} ${styles.monoInput} ${styles.amountInput}`}
                  placeholder="30,000.00"
                  value={creditLimitInput}
                  onChange={(e) => setCreditLimitInput(e.target.value)}
                />
              </div>
            </div>
          ) : null}

          <label className={styles.checkboxRow}>
            <input
              type="checkbox"
              className={styles.checkbox}
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
            />
            <span>Set as default wallet for quick logging</span>
          </label>
        </form>
      </BottomSheet>
    </div>
  );
}
