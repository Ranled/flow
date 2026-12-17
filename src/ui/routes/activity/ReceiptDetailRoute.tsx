import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Pencil,
  Share2,
  Trash2,
} from 'lucide-react';
import { webHaptics } from '../../../adapters/web/webHaptics';
import { CURRENCIES, DEFAULT_CURRENCY, SWATCH_VARS } from '../../../core/constants';
import {
  formatDayGroupLabel,
  formatShortDate,
  formatShortWeekday,
  formatTimeShort,
} from '../../../core/dateUtils';
import {
  getActiveBusiness,
  getWorkspaceCategories,
  getWorkspaceWallets,
} from '../../../core/ledger';
import { resolveQuickLogReaction } from '../../../core/mascotCopy';
import { resolveActiveSuit } from '../../../core/mascotEngine';
import { parseMajorToMinor } from '../../../core/moneyFormat';
import type { CurrencyCode, Transaction, TransactionType } from '../../../core/types';
import { useFlowStore } from '../../../state/useFlowStore';
import { BottomSheet } from '../../components/BottomSheet';
import { CategoryBadge } from '../../components/CategoryBadge';
import { MoneyAmount } from '../../components/MoneyAmount';
import { TactileCard } from '../../components/TactileCard';
import { FlowPortrait } from '../../mascot/FlowPortrait';
import styles from './ReceiptDetailRoute.module.css';

const TYPE_DESCRIPTIONS: Record<TransactionType, string> = {
  expense: 'Recorded expense',
  income: 'Recorded inflow',
  transfer: 'Wallet transfer',
};

function minorToMajorInput(amountMinor: number, currency: CurrencyCode): string {
  const cfg = CURRENCIES[currency] ?? CURRENCIES[DEFAULT_CURRENCY];
  if (cfg.decimals === 0) {
    return String(Math.round(amountMinor));
  }
  const divisor = 10 ** cfg.decimals;
  return (amountMinor / divisor).toFixed(cfg.decimals);
}

function formatReceiptDateLine(iso: string): {
  primary: string;
  secondary: string;
} {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return { primary: 'Date unavailable', secondary: '' };
  }

  const dayLabel = formatDayGroupLabel(iso);
  const weekday = formatShortWeekday(iso);
  const shortDate = formatShortDate(iso);
  const year = parsed.getFullYear();
  const time = formatTimeShort(iso);

  if (dayLabel === 'Today' || dayLabel === 'Yesterday') {
    return {
      primary: `${dayLabel}, ${time}`,
      secondary: `${weekday}, ${shortDate}, ${year}`,
    };
  }

  return {
    primary: `${weekday}, ${shortDate}, ${year}`,
    secondary: time,
  };
}

function getReceiptFootnote(
  tx: Transaction,
  categoryName: string,
  businessName?: string,
): string {
  if (tx.type === 'income') {
    return tx.workspace === 'business'
      ? `Client inflow recorded cleanly on ${businessName ?? 'the business ledger'}.`
      : 'Inflow settled into your balance with a smooth tide.';
  }
  if (tx.type === 'transfer') {
    return tx.workspace === 'business'
      ? `Internal transfer keeps ${businessName ?? 'business'} operating net unchanged.`
      : 'Moved between wallets while your total balance stays steady.';
  }
  const raw = resolveQuickLogReaction('expense', categoryName, tx.workspace);
  return raw.replace('queued cleanly', 'recorded cleanly');
}

export function ReceiptDetailRoute() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const snapshot = useFlowStore((s) => s.snapshot);
  const updateTransaction = useFlowStore((s) => s.updateTransaction);
  const deleteTransaction = useFlowStore((s) => s.deleteTransaction);

  const currency = snapshot.preferences.currency;
  const currencyConfig = CURRENCIES[currency] ?? CURRENCIES[DEFAULT_CURRENCY];

  const tx = useMemo(
    () => snapshot.transactions.find((item) => item.id === id),
    [snapshot.transactions, id],
  );

  const txWorkspace = tx?.workspace ?? snapshot.activeWorkspace;
  const txBusinessId =
    txWorkspace === 'business'
      ? (tx?.businessId ?? snapshot.activeBusinessId)
      : undefined;

  const txBusiness = useMemo(() => {
    if (txWorkspace !== 'business') return null;
    return (
      snapshot.businesses.find((biz) => biz.id === txBusinessId) ??
      getActiveBusiness(snapshot)
    );
  }, [txWorkspace, snapshot, txBusinessId]);

  const wsCategories = useMemo(
    () =>
      getWorkspaceCategories(
        snapshot.categories,
        txWorkspace,
        undefined,
        txBusinessId,
      ),
    [snapshot.categories, txWorkspace, txBusinessId],
  );

  const wsWallets = useMemo(
    () => getWorkspaceWallets(snapshot.wallets, txWorkspace, true, txBusinessId),
    [snapshot.wallets, txWorkspace, txBusinessId],
  );

  const activeWallets = useMemo(
    () => getWorkspaceWallets(snapshot.wallets, txWorkspace, false, txBusinessId),
    [snapshot.wallets, txWorkspace, txBusinessId],
  );

  const [editOpen, setEditOpen] = useState(false);
  const [amountInput, setAmountInput] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [walletId, setWalletId] = useState('');
  const [toWalletId, setToWalletId] = useState('');
  const [merchant, setMerchant] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!editOpen || !tx) return;
    setAmountInput(minorToMajorInput(tx.amountMinor, currency));
    setCategoryId(tx.categoryId);
    setWalletId(tx.walletId);
    setToWalletId(tx.toWalletId ?? '');
    setMerchant(tx.merchant);
    setNote(tx.note);
    setFormError(null);
  }, [editOpen, tx, currency]);

  if (!tx) {
    const fallbackSuit = resolveActiveSuit(snapshot.mascotPrefs, {
      route: '/activity',
      workspace: snapshot.activeWorkspace,
    });

    return (
      <div className={styles.page}>
        <div className={styles.topBar}>
          <Link to="/activity" className={[styles.backLink, 'pressable'].join(' ')}>
            <ArrowLeft size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>Activity</span>
          </Link>
        </div>

        <TactileCard padding="none" className={styles.notFound}>
          <FlowPortrait suitId={fallbackSuit} size="lg" shape="rounded" bordered={false} />
          <h1 className={styles.notFoundTitle}>Receipt not found</h1>
          <p className={styles.notFoundDesc}>
            This entry may have been removed or replaced by a restored backup
          </p>
          <button
            type="button"
            className={[styles.primaryBtn, 'pressable'].join(' ')}
            onClick={() => navigate('/activity')}
          >
            Back to activity
          </button>
        </TactileCard>
      </div>
    );
  }

  const category = wsCategories.find((c) => c.id === tx.categoryId);
  const fromWallet = wsWallets.find((w) => w.id === tx.walletId);
  const toWallet = tx.toWalletId
    ? wsWallets.find((w) => w.id === tx.toWalletId)
    : undefined;
  const linkedGoal = tx.goalId
    ? snapshot.goals.find((g) => g.id === tx.goalId)
    : undefined;
  const transferDestination = toWallet?.name ?? linkedGoal?.name;

  const categoryName = category?.name ?? 'Uncategorized';
  const categorySwatch = category?.swatch ?? 'stone';
  const categoryIcon = category?.icon ?? 'tag';
  const workspaceStamp =
    tx.workspace === 'business'
      ? (txBusiness?.name ?? getActiveBusiness(snapshot).name)
      : 'Personal ledger';
  const dateDisplay = formatReceiptDateLine(tx.timestamp);
  const receiptSuit = resolveActiveSuit(snapshot.mascotPrefs, {
    route: '/activity',
    workspace: tx.workspace,
    txType: tx.type,
  });
  const footnote = getReceiptFootnote(tx, categoryName, txBusiness?.name);

  const orderedEditCategories = [
    ...wsCategories.filter((c) => c.kind === tx.type),
    ...wsCategories.filter((c) => c.kind !== tx.type),
  ];

  const editableWallets = activeWallets.some((w) => w.id === tx.walletId)
    ? activeWallets
    : wsWallets;

  const handleOpenEdit = () => {
    webHaptics.light();
    setEditOpen(true);
  };

  const handleSaveEdit = (event: React.FormEvent) => {
    event.preventDefault();
    const parsedMinor = parseMajorToMinor(amountInput, currency);
    if (parsedMinor <= 0) {
      setFormError('Enter an amount above zero');
      return;
    }

    if (tx.type === 'transfer' && toWalletId && toWalletId === walletId) {
      setFormError('Choose two different wallets for a transfer');
      return;
    }

    webHaptics.medium();
    updateTransaction(tx.id, {
      amountMinor: parsedMinor,
      categoryId: categoryId || tx.categoryId,
      walletId: walletId || tx.walletId,
      ...(tx.type === 'transfer'
        ? { toWalletId: toWalletId || undefined }
        : {}),
      merchant: merchant.trim(),
      note: note.trim(),
    });
    setEditOpen(false);
  };

  const handleDelete = () => {
    webHaptics.medium();
    deleteTransaction(tx.id);
    navigate('/activity', { replace: true });
  };

  return (
    <div className={styles.page}>
      <nav className={styles.topBar} aria-label="Receipt navigation and actions">
        <Link to="/activity" className={[styles.backLink, 'pressable'].join(' ')}>
          <ArrowLeft size={15} strokeWidth={1.5} aria-hidden="true" />
          <span>Activity</span>
        </Link>

        <div className={styles.actionGroup}>
          <button
            type="button"
            className={[styles.actionBtn, 'pressable'].join(' ')}
            onClick={() => {
              webHaptics.light();
              navigate(`/share?template=receipt&flow=${encodeURIComponent(tx.id)}`);
            }}
          >
            <Share2 size={14} strokeWidth={1.5} aria-hidden="true" />
            <span>Share</span>
          </button>

          <button
            type="button"
            className={[
              styles.actionBtn,
              styles.actionBtnCompact,
              'pressable',
            ].join(' ')}
            onClick={handleOpenEdit}
            aria-label="Edit entry"
            title="Edit"
          >
            <Pencil size={14} strokeWidth={1.5} aria-hidden="true" />
            <span className={styles.actionLabelResponsive}>Edit</span>
          </button>

          <button
            type="button"
            className={[
              styles.actionBtn,
              styles.actionBtnCompact,
              styles.actionBtnDanger,
              'pressable',
            ].join(' ')}
            onClick={handleDelete}
            aria-label="Delete entry"
            title="Delete"
          >
            <Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />
            <span className={styles.actionLabelResponsive}>Delete</span>
          </button>
        </div>
      </nav>

      <div className={styles.receiptWrap}>
        <TactileCard as="article" padding="none" className={styles.receiptCard}>
          {tx.workspace === 'business' ? (
            <div className={styles.businessRail} aria-hidden="true" />
          ) : null}

          <header className={styles.receiptTop}>
            <div className={styles.receiptTopLeft}>
              <CategoryBadge
                icon={categoryIcon}
                swatch={categorySwatch}
                size="md"
              />
              <div className={styles.stampStack}>
                <span className={styles.workspaceStamp}>
                  <span
                    className={styles.scopeDot}
                    style={
                      txBusiness
                        ? {
                            backgroundColor:
                              SWATCH_VARS[txBusiness.swatch] ?? 'var(--business-rail)',
                          }
                        : undefined
                    }
                    aria-hidden="true"
                  />
                  <span className={styles.workspaceStampText}>{workspaceStamp}</span>
                </span>
                <span className={styles.typeCaption}>
                  {TYPE_DESCRIPTIONS[tx.type]}
                </span>
              </div>
            </div>

            <span className={styles.serialCode}>{tx.serialCode}</span>
          </header>

          <section className={styles.amountBlock} aria-label="Amount">
            <MoneyAmount
              amountMinor={tx.amountMinor}
              size="hero"
              signed={tx.type}
            />
            <h1 className={styles.heroTitle}>
              {tx.merchant || tx.note || categoryName}
            </h1>
          </section>

          <dl className={styles.ledgerRows}>
            <div className={styles.kvRow}>
              <dt className={styles.kvKey}>Where</dt>
              <dd className={styles.kvValue}>
                {tx.merchant ? (
                  <span className={styles.kvPrimaryLine}>{tx.merchant}</span>
                ) : null}
                <span className={styles.kvSecondaryLine}>
                  <span
                    className={styles.swatchDot}
                    style={{
                      backgroundColor:
                        SWATCH_VARS[categorySwatch] ?? SWATCH_VARS.stone,
                    }}
                    aria-hidden="true"
                  />
                  <span>{categoryName}</span>
                </span>
              </dd>
            </div>

            <div className={styles.kvRow}>
              <dt className={styles.kvKey}>When</dt>
              <dd className={styles.kvValue}>
                <span className={[styles.kvPrimaryLine, styles.kvTabular].join(' ')}>
                  {dateDisplay.primary}
                </span>
                {dateDisplay.secondary ? (
                  <span className={[styles.kvSecondaryLine, styles.kvTabular].join(' ')}>
                    {dateDisplay.secondary}
                  </span>
                ) : null}
              </dd>
            </div>

            <div className={styles.kvRow}>
              <dt className={styles.kvKey}>How</dt>
              <dd className={styles.kvValue}>
                {tx.type === 'transfer' && transferDestination ? (
                  <span className={styles.transferFlow}>
                    <span>{fromWallet?.name ?? 'Wallet'}</span>
                    <span className={styles.transferArrow} aria-hidden="true">
                      <ArrowRight size={14} strokeWidth={1.5} />
                    </span>
                    <span>{transferDestination}</span>
                  </span>
                ) : (
                  <>
                    <span className={styles.kvPrimaryLine}>
                      {fromWallet?.name ?? 'Wallet'}
                    </span>
                    {fromWallet?.lastFour ? (
                      <span className={styles.walletLastFour}>
                        Ending in {fromWallet.lastFour}
                      </span>
                    ) : null}
                  </>
                )}
              </dd>
            </div>

            <div className={styles.kvRow}>
              <dt className={styles.kvKey}>What</dt>
              <dd className={styles.kvValue}>
                {tx.note ? (
                  <span className={styles.kvPrimaryLine}>{tx.note}</span>
                ) : (
                  <span className={styles.kvMutedText}>No note recorded</span>
                )}
                {tx.tags && tx.tags.length > 0 ? (
                  <div className={styles.tagsRow} aria-label="Tags">
                    {tx.tags.map((tag) => (
                      <span key={tag} className={styles.tagItem}>
                        #{tag}
                      </span>
                    ))}
                  </div>
                ) : null}
              </dd>
            </div>
          </dl>

          <footer className={styles.receiptFooter}>
            <FlowPortrait suitId={receiptSuit} size="sm" shape="rounded" bordered={false} />
            <p className={styles.footnoteText}>{footnote}</p>
          </footer>
        </TactileCard>
      </div>

      <BottomSheet
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit entry"
        subtitle={`${tx.serialCode} · ${workspaceStamp}`}
        footer={
          <div className={styles.sheetFooterRow}>
            <button
              type="button"
              className={[styles.secondaryBtn, 'pressable'].join(' ')}
              onClick={() => setEditOpen(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="receipt-edit-form"
              className={[styles.primaryBtn, 'pressable'].join(' ')}
            >
              Save changes
            </button>
          </div>
        }
      >
        <form id="receipt-edit-form" className={styles.form} onSubmit={handleSaveEdit}>
          <div className={styles.field}>
            <label htmlFor="edit-amount" className={styles.fieldLabel}>
              Amount ({currencyConfig.code})
            </label>
            <div className={styles.amountInputWrap}>
              <span className={styles.currencyPrefix} aria-hidden="true">
                {currencyConfig.symbol}
              </span>
              <input
                id="edit-amount"
                type="text"
                inputMode="decimal"
                value={amountInput}
                onChange={(event) => {
                  setAmountInput(event.target.value);
                  if (formError) setFormError(null);
                }}
                className={styles.amountInput}
                autoComplete="off"
              />
            </div>
          </div>

          <div className={styles.field}>
            <span className={styles.fieldLabel}>Category</span>
            <div className={styles.catGrid} role="radiogroup" aria-label="Category">
              {orderedEditCategories.map((item) => {
                const selected = categoryId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={[
                      styles.catOption,
                      selected ? styles.catOptionSelected : '',
                      'pressable',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => setCategoryId(item.id)}
                  >
                    <span
                      className={styles.swatchDot}
                      style={{
                        backgroundColor:
                          SWATCH_VARS[item.swatch] ?? SWATCH_VARS.stone,
                      }}
                      aria-hidden="true"
                    />
                    <span className={styles.catOptionName}>{item.name}</span>
                    {selected ? (
                      <span className={styles.catCheck} aria-hidden="true">
                        <Check size={14} strokeWidth={1.5} />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          <div className={styles.field}>
            <label htmlFor="edit-merchant" className={styles.fieldLabel}>
              Merchant
            </label>
            <input
              id="edit-merchant"
              type="text"
              value={merchant}
              onChange={(event) => setMerchant(event.target.value)}
              placeholder="Merchant or recipient"
              className={styles.textInput}
            />
          </div>

          <div
            className={[
              styles.walletGrid,
              tx.type === 'transfer' ? styles.walletGridTwo : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <div className={styles.field}>
              <label htmlFor="edit-wallet" className={styles.fieldLabel}>
                {tx.type === 'transfer' ? 'From wallet' : 'Wallet'}
              </label>
              <div className={styles.selectWrap}>
                <select
                  id="edit-wallet"
                  value={walletId}
                  onChange={(event) => {
                    setWalletId(event.target.value);
                    if (formError) setFormError(null);
                  }}
                  className={styles.selectInput}
                >
                  {editableWallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
                <span className={styles.selectChevron} aria-hidden="true">
                  <ChevronDown size={15} strokeWidth={1.5} />
                </span>
              </div>
            </div>

            {tx.type === 'transfer' ? (
              <div className={styles.field}>
                <label htmlFor="edit-to-wallet" className={styles.fieldLabel}>
                  To wallet
                </label>
                <div className={styles.selectWrap}>
                  <select
                    id="edit-to-wallet"
                    value={toWalletId}
                    onChange={(event) => {
                      setToWalletId(event.target.value);
                      if (formError) setFormError(null);
                    }}
                    className={styles.selectInput}
                  >
                    <option value="">External or pot</option>
                    {editableWallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                  <span className={styles.selectChevron} aria-hidden="true">
                    <ChevronDown size={15} strokeWidth={1.5} />
                  </span>
                </div>
              </div>
            ) : null}
          </div>

          <div className={styles.field}>
            <label htmlFor="edit-note" className={styles.fieldLabel}>
              Note
            </label>
            <textarea
              id="edit-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Short note"
              className={styles.textareaInput}
            />
          </div>

          {formError ? (
            <p className={styles.errorNote} role="alert">
              {formError}
            </p>
          ) : null}
        </form>
      </BottomSheet>
    </div>
  );
}
