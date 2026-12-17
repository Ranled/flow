import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Building2,
  Check,
  ChevronRight,
  Compass,
  Download,
  EyeOff,
  FileSpreadsheet,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { webShare } from '../../../adapters/web/webShare';
import {
  CURRENCIES,
  DEFAULT_SUIT_ID,
  SUIT_CATALOG,
  SWATCH_LIST,
  SWATCH_VARS,
} from '../../../core/constants';
import { toLocalDateKey } from '../../../core/dateUtils';
import {
  exportLedgerCsv,
  parseBackupJson,
  serializeBackupJson,
} from '../../../core/exportData';
import {
  getActiveBusiness,
  getScopeLabel,
  getWorkspaceCategories,
  getWorkspaceTransactions,
} from '../../../core/ledger';
import type {
  CategorySwatch,
  CurrencyCode,
  PrivacyStyle,
  ThemeMode,
  TransactionType,
} from '../../../core/types';
import { useFlowStore } from '../../../state/useFlowStore';
import { BottomSheet } from '../../components/BottomSheet';
import { CategoryBadge } from '../../components/CategoryBadge';
import { CategoryIcon } from '../../components/iconRegistry';
import { MoneyAmount } from '../../components/MoneyAmount';
import { FlowPortrait } from '../../mascot/FlowPortrait';
import { triggerFlowIntroReplay } from '../../shell/FlowSplashIntro';
import { triggerFlowTourStart } from '../../shell/AppShell';
import styles from './SettingsRoute.module.css';

const CURRENCY_ORDER: CurrencyCode[] = ['PHP', 'USD', 'EUR', 'JPY', 'SGD'];

const PICKER_ICON_KEYS = [
  'hard-hat',
  'utensils',
  'bus',
  'fuel',
  'coffee',
  'home',
  'zap',
  'wrench',
  'receipt',
  'package',
  'truck',
  'route',
  'briefcase',
  'building-2',
  'shopping-bag',
  'piggy-bank',
  'wallet',
  'credit-card',
  'landmark',
  'banknote',
  'laptop',
  'car',
  'plane',
  'heart',
  'shield',
  'gift',
  'layers',
  'tag',
] as const;

const KIND_LABELS: Record<TransactionType, string> = {
  expense: 'Expense',
  income: 'Income',
  transfer: 'Transfer',
};

const SWATCH_LABELS: Record<CategorySwatch, string> = {
  terracotta: 'Terracotta',
  ochre: 'Ochre',
  sage: 'Sage',
  aqua: 'Aqua',
  slate: 'Slate',
  brick: 'Brick',
  stone: 'Stone',
  indigo: 'Indigo',
};

function slugify(value: string): string {
  const clean = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean || 'ledger';
}

export function SettingsRoute() {
  const navigate = useNavigate();

  const snapshot = useFlowStore((s) => s.snapshot);
  const setWorkspace = useFlowStore((s) => s.setWorkspace);
  const setActiveBusiness = useFlowStore((s) => s.setActiveBusiness);
  const addBusiness = useFlowStore((s) => s.addBusiness);
  const renameBusiness = useFlowStore((s) => s.renameBusiness);
  const setCurrency = useFlowStore((s) => s.setCurrency);
  const setTheme = useFlowStore((s) => s.setTheme);
  const setPrivacyStyle = useFlowStore((s) => s.setPrivacyStyle);
  const addCategory = useFlowStore((s) => s.addCategory);
  const deleteCategory = useFlowStore((s) => s.deleteCategory);
  const importSnapshot = useFlowStore((s) => s.importSnapshot);
  const resetDemo = useFlowStore((s) => s.resetDemo);
  const wipeToScratch = useFlowStore((s) => s.wipeToScratch);
  const showToast = useFlowStore((s) => s.showToast);

  const activeWorkspace = snapshot.activeWorkspace;
  const activeBusinessId = snapshot.activeBusinessId;
  const activeBusiness = getActiveBusiness(snapshot);
  const businesses = snapshot.businesses ?? [];
  const prefs = snapshot.preferences;
  const activeTheme: ThemeMode = prefs.theme === 'monochrome' ? 'monochrome' : 'default';
  const appIconId = snapshot.mascotPrefs.appIconId;
  const appIconSuit = SUIT_CATALOG[appIconId] ?? SUIT_CATALOG[DEFAULT_SUIT_ID];

  const [showAddBiz, setShowAddBiz] = useState(false);
  const [bizName, setBizName] = useState('');
  const [bizSwatch, setBizSwatch] = useState<CategorySwatch>('slate');
  const [bizError, setBizError] = useState('');

  const [editingBizId, setEditingBizId] = useState<string | null>(null);
  const [editingBizName, setEditingBizName] = useState('');

  const [showAddForm, setShowAddForm] = useState(false);
  const [catName, setCatName] = useState('');
  const [catKind, setCatKind] = useState<TransactionType>('expense');
  const [catSwatch, setCatSwatch] = useState<CategorySwatch>('terracotta');
  const [catIcon, setCatIcon] = useState<string>('hard-hat');
  const [catError, setCatError] = useState('');

  const [restoreError, setRestoreError] = useState('');
  const [resetSheetOpen, setResetSheetOpen] = useState(false);
  const [scratchSheetOpen, setScratchSheetOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const scopeLabel = getScopeLabel(snapshot);

  const workspaceCategories = useMemo(
    () =>
      getWorkspaceCategories(
        snapshot.categories,
        activeWorkspace,
        undefined,
        activeBusinessId,
      ),
    [snapshot.categories, activeWorkspace, activeBusinessId],
  );

  const workspaceTransactions = useMemo(
    () => getWorkspaceTransactions(snapshot.transactions, activeWorkspace, activeBusinessId),
    [snapshot.transactions, activeWorkspace, activeBusinessId],
  );

  const businessTxCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const biz of businesses) {
      counts.set(
        biz.id,
        getWorkspaceTransactions(snapshot.transactions, 'business', biz.id).length,
      );
    }
    return counts;
  }, [businesses, snapshot.transactions]);

  const handleSelectTheme = (mode: ThemeMode) => {
    setTheme(mode);
    showToast(mode === 'monochrome' ? 'Switched to Monochrome theme' : 'Switched to Default theme');
  };

  const handleSelectCurrency = (code: CurrencyCode) => {
    setCurrency(code);
    showToast(`Currency set to ${CURRENCIES[code].code} (${CURRENCIES[code].symbol})`);
  };

  const handleSelectPrivacyStyle = (style: PrivacyStyle) => {
    setPrivacyStyle(style);
  };

  const handleOpenBusiness = (businessId: string, businessName: string) => {
    setWorkspace('business');
    setActiveBusiness(businessId);
    showToast(`Opened ${businessName}`);
  };

  const handleStartRenameBusiness = (businessId: string, currentName: string) => {
    setEditingBizId(businessId);
    setEditingBizName(currentName);
  };

  const handleSaveRenameBusiness = (event: FormEvent<HTMLFormElement>, businessId: string) => {
    event.preventDefault();
    const trimmed = editingBizName.trim();
    if (!trimmed) return;
    renameBusiness(businessId, trimmed);
    setEditingBizId(null);
    setEditingBizName('');
  };

  const handleAddBusiness = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = bizName.trim();
    if (!trimmed) {
      setBizError('Enter a business name first.');
      return;
    }
    addBusiness(trimmed, bizSwatch);
    setBizName('');
    setBizSwatch('slate');
    setBizError('');
    setShowAddBiz(false);
  };

  const handleAddCategory = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = catName.trim();
    if (!trimmed) {
      setCatError('Enter a category name first.');
      return;
    }

    const duplicate = workspaceCategories.find(
      (c) => c.kind === catKind && c.name.toLowerCase() === trimmed.toLowerCase(),
    );
    if (duplicate) {
      setCatError(`${duplicate.name} already exists under ${KIND_LABELS[catKind].toLowerCase()}.`);
      return;
    }

    addCategory({
      name: trimmed,
      kind: catKind,
      swatch: catSwatch,
      icon: catIcon,
      isCustom: true,
    });
    setCatName('');
    setCatError('');
    setShowAddForm(false);
  };

  const handleExportCsv = () => {
    const csv = exportLedgerCsv(
      workspaceTransactions,
      snapshot.categories,
      snapshot.wallets,
      prefs.currency,
    );
    const dateStamp = toLocalDateKey(new Date());
    const scopeSlug =
      activeWorkspace === 'business' ? slugify(activeBusiness.name) : 'personal';
    webShare.downloadTextFile(
      csv,
      `flow-${scopeSlug}-ledger-${dateStamp}.csv`,
      'text/csv;charset=utf-8',
    );
    showToast(`Exported ${scopeLabel} CSV`);
  };

  const handleDownloadBackup = () => {
    const json = serializeBackupJson(snapshot);
    const dateStamp = toLocalDateKey(new Date());
    webShare.downloadTextFile(
      json,
      `flow-backup-${dateStamp}.json`,
      'application/json;charset=utf-8',
    );
    showToast('JSON backup downloaded');
  };

  const handleTriggerRestore = () => {
    setRestoreError('');
    fileInputRef.current?.click();
  };

  const handleRestoreFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const raw = await file.text();
      const parsed = parseBackupJson(raw);
      if (!parsed) {
        setRestoreError('This file is not a valid FLOW version 1 backup JSON.');
        showToast('Backup file could not be restored');
        return;
      }
      setRestoreError('');
      importSnapshot(parsed);
    } catch {
      setRestoreError('Could not read the selected file.');
      showToast('Backup file could not be read');
    }
  };

  const handleConfirmResetDemo = () => {
    resetDemo();
    setResetSheetOpen(false);
  };

  const handleConfirmWipeScratch = () => {
    wipeToScratch();
    setScratchSheetOpen(false);
    navigate('/welcome', { replace: true });
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerCopy}>
          <h1 className={styles.title}>Settings</h1>
          <p className={styles.subtitle}>
            Theme palette, business ledgers, currency, and local backups
          </p>
        </div>
        <span className={styles.scopeBadge}>
          <span
            className={styles.scopeDot}
            style={
              activeWorkspace === 'business'
                ? { backgroundColor: SWATCH_VARS[activeBusiness.swatch] ?? 'var(--business-rail)' }
                : undefined
            }
            aria-hidden="true"
          />
          <span className={styles.scopeBadgeText}>{scopeLabel}</span>
        </span>
      </header>

      {/* Section 1: Theme Mode (Default vs Monochrome) */}
      <section className={styles.sectionCard} aria-label="Theme mode">
        <div className={styles.sectionHeader}>
          <div className={styles.sectionHeaderCopy}>
            <h2 className={styles.sectionTitle}>Theme mode</h2>
            <p className={styles.sectionDesc}>
              Choose FLOW&apos;s signature palette or architectural monochrome
            </p>
          </div>
        </div>

        <div className={styles.themeGrid} role="radiogroup" aria-label="Theme mode">
          <button
            type="button"
            role="radio"
            aria-checked={activeTheme === 'default'}
            className={[
              styles.themeCard,
              activeTheme === 'default' ? styles.themeCardActive : '',
            ]
              .filter(Boolean)
              .join(' ')}
            onClick={() => handleSelectTheme('default')}
          >
            <div className={styles.themeCardTop}>
              <span
                className={styles.palettePreview}
                data-theme="default"
                aria-hidden="true"
              >
                <span className={styles.dotYellow} />
                <span className={styles.dotBlue} />
                <span className={styles.dotInk} />
              </span>
              {activeTheme === 'default' ? (
                <span className={styles.activeCheck} aria-hidden="true">
                  <Check size={13} strokeWidth={1.5} />
                </span>
              ) : null}
            </div>
            <div className={styles.themeCopy}>
              <span className={styles.themeTitle}>Default</span>
              <span className={styles.themeSub}>Yellow-white, gray-blue and black</span>
            </div>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={activeTheme === 'monochrome'}
            className={[
              styles.themeCard,
              activeTheme === 'monochrome' ? styles.themeCardActive : '',
            ]
              .filter(Boolean)
              .join(' ')}
            onClick={() => handleSelectTheme('monochrome')}
          >
            <div className={styles.themeCardTop}>
              <span
                className={styles.palettePreview}
                data-theme="monochrome"
                aria-hidden="true"
              >
                <span className={styles.dotWhite} />
                <span className={styles.dotGray} />
                <span className={styles.dotInk} />
              </span>
              {activeTheme === 'monochrome' ? (
                <span className={styles.activeCheck} aria-hidden="true">
                  <Check size={13} strokeWidth={1.5} />
                </span>
              ) : null}
            </div>
            <div className={styles.themeCopy}>
              <span className={styles.themeTitle}>Monochrome</span>
              <span className={styles.themeSub}>Pure black, white and gray</span>
            </div>
          </button>
        </div>
      </section>

      {/* Section 2: Multiple Businesses */}
      <section className={styles.sectionCard} aria-label="Business ledgers">
        <div className={styles.sectionHeader}>
          <div className={styles.sectionHeaderCopy}>
            <h2 className={styles.sectionTitle}>Businesses</h2>
            <p className={styles.sectionDesc}>
              {businesses.length} isolated {businesses.length === 1 ? 'ledger' : 'ledgers'} with
              separate wallets and reports
            </p>
          </div>
          <button
            type="button"
            className={styles.addToggleBtn}
            onClick={() => {
              setShowAddBiz((prev) => !prev);
              setBizError('');
            }}
          >
            <Plus size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>{showAddBiz ? 'Close' : 'Add business'}</span>
          </button>
        </div>

        {showAddBiz ? (
          <form className={styles.inlineForm} onSubmit={handleAddBusiness}>
            <div className={styles.inlineFormHead}>
              <Building2 size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>New business ledger</span>
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="new-business-name" className={styles.fieldLabel}>
                Business name
              </label>
              <input
                id="new-business-name"
                type="text"
                className={styles.textInput}
                value={bizName}
                onChange={(event) => {
                  setBizName(event.target.value);
                  if (bizError) setBizError('');
                }}
                placeholder="e.g. Studio North or Cafe Kiosk"
                maxLength={48}
                autoFocus
              />
            </div>

            <div className={styles.fieldGroup}>
              <span className={styles.fieldLabel}>Ledger swatch</span>
              <div className={styles.swatchRow} role="radiogroup" aria-label="Business swatch">
                {SWATCH_LIST.map((swatch) => {
                  const active = bizSwatch === swatch;
                  return (
                    <button
                      key={swatch}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      aria-label={SWATCH_LABELS[swatch]}
                      title={SWATCH_LABELS[swatch]}
                      className={[styles.swatchBtn, active ? styles.swatchBtnActive : '']
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => setBizSwatch(swatch)}
                    >
                      <span
                        className={styles.swatchCircle}
                        style={{ backgroundColor: SWATCH_VARS[swatch] }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {bizError ? <p className={styles.formError}>{bizError}</p> : null}

            <div className={styles.inlineFormActions}>
              <button
                type="button"
                className={styles.btnSecondary}
                onClick={() => {
                  setShowAddBiz(false);
                  setBizName('');
                  setBizError('');
                }}
              >
                Cancel
              </button>
              <button type="submit" className={styles.btnPrimary}>
                Add business
              </button>
            </div>
          </form>
        ) : null}

        <div className={styles.businessList}>
          {businesses.map((biz) => {
            const isOpenActive =
              activeWorkspace === 'business' && activeBusinessId === biz.id;
            const isEditing = editingBizId === biz.id;
            const txCount = businessTxCounts.get(biz.id) ?? 0;

            return (
              <div
                key={biz.id}
                className={[styles.businessRow, isOpenActive ? styles.businessRowActive : '']
                  .filter(Boolean)
                  .join(' ')}
              >
                {isEditing ? (
                  <form
                    className={styles.renameForm}
                    onSubmit={(event) => handleSaveRenameBusiness(event, biz.id)}
                  >
                    <input
                      type="text"
                      className={styles.renameInput}
                      value={editingBizName}
                      onChange={(event) => setEditingBizName(event.target.value)}
                      aria-label={`Rename ${biz.name}`}
                      maxLength={48}
                      autoFocus
                    />
                    <div className={styles.renameActions}>
                      <button
                        type="submit"
                        className={styles.iconActionBtnPrimary}
                        aria-label="Save name"
                        disabled={!editingBizName.trim()}
                      >
                        <Check size={15} strokeWidth={1.5} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={styles.iconActionBtn}
                        aria-label="Cancel rename"
                        onClick={() => {
                          setEditingBizId(null);
                          setEditingBizName('');
                        }}
                      >
                        <X size={15} strokeWidth={1.5} aria-hidden="true" />
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className={styles.businessLeft}>
                      <span
                        className={styles.businessDotWrap}
                        aria-hidden="true"
                      >
                        <span
                          className={styles.businessDot}
                          style={{
                            backgroundColor:
                              SWATCH_VARS[biz.swatch] ?? 'var(--business-rail)',
                          }}
                        />
                      </span>
                      <div className={styles.businessInfo}>
                        <div className={styles.businessNameRow}>
                          <span className={styles.businessName}>{biz.name}</span>
                          {isOpenActive ? (
                            <span className={styles.activePill}>Active</span>
                          ) : null}
                        </div>
                        <span className={styles.businessMeta}>
                          {txCount} {txCount === 1 ? 'log' : 'logs'}
                        </span>
                      </div>
                    </div>

                    <div className={styles.businessActions}>
                      <button
                        type="button"
                        className={styles.iconActionBtn}
                        onClick={() => handleStartRenameBusiness(biz.id, biz.name)}
                        aria-label={`Rename ${biz.name}`}
                        title="Rename"
                      >
                        <Pencil size={14} strokeWidth={1.5} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={isOpenActive ? styles.openBtnActive : styles.openBtn}
                        onClick={() => handleOpenBusiness(biz.id, biz.name)}
                        disabled={isOpenActive}
                      >
                        <span>{isOpenActive ? 'Opened' : 'Open'}</span>
                        {!isOpenActive ? (
                          <ArrowUpRight size={14} strokeWidth={1.5} aria-hidden="true" />
                        ) : null}
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 3: Currency, Privacy & 3D Mascot Studio */}
      <section className={styles.sectionCard} aria-label="Currency, privacy, and mascot studio">
        <div className={styles.sectionHeader}>
          <div className={styles.sectionHeaderCopy}>
            <h2 className={styles.sectionTitle}>Preferences &amp; studio</h2>
            <p className={styles.sectionDesc}>
              Currency formatting, privacy masking, and 3D Flow companion
            </p>
          </div>
        </div>

        <div className={styles.settingBlock}>
          <div className={styles.settingLabelRow}>
            <span className={styles.settingLabel}>Currency</span>
            <span className={styles.settingHint}>Figures &amp; exports</span>
          </div>
          <div className={styles.currencyGrid} role="radiogroup" aria-label="Currency">
            {CURRENCY_ORDER.map((code) => {
              const cfg = CURRENCIES[code];
              const active = prefs.currency === code;
              return (
                <button
                  key={code}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={[styles.currencyBtn, active ? styles.currencyBtnActive : '']
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => handleSelectCurrency(code)}
                >
                  <span className={styles.currencyCodeRow}>
                    <span className={styles.currencyCode}>{cfg.code}</span>
                    <span className={styles.currencySymbol}>{cfg.symbol}</span>
                  </span>
                  <span className={styles.currencyName}>{cfg.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className={[styles.settingBlock, styles.settingBlockDivided].join(' ')}>
          <div className={styles.settingLabelRow}>
            <span className={styles.settingLabel}>Privacy style</span>
            <span className={styles.settingHint}>When privacy is on</span>
          </div>
          <div className={styles.choiceGrid} role="radiogroup" aria-label="Privacy style">
            <button
              type="button"
              role="radio"
              aria-checked={prefs.privacyStyle === 'blur'}
              className={[
                styles.choiceBtn,
                prefs.privacyStyle === 'blur' ? styles.choiceBtnActive : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => handleSelectPrivacyStyle('blur')}
            >
              <span className={styles.choiceLeft}>
                <span className={styles.choiceIcon} aria-hidden="true">
                  <EyeOff size={15} strokeWidth={1.5} />
                </span>
                <span className={styles.choiceCopy}>
                  <span className={styles.choiceTitle}>Blur</span>
                  <span className={styles.choiceSub}>Frosted glass figures</span>
                </span>
              </span>
              <span className={styles.privacySample} aria-hidden="true">
                <MoneyAmount
                  amountMinor={330_000}
                  privacyEnabled
                  privacyStyle="blur"
                  size="sm"
                />
              </span>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={prefs.privacyStyle === 'dots'}
              className={[
                styles.choiceBtn,
                prefs.privacyStyle === 'dots' ? styles.choiceBtnActive : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => handleSelectPrivacyStyle('dots')}
            >
              <span className={styles.choiceLeft}>
                <span className={styles.choiceIcon} aria-hidden="true">
                  <EyeOff size={15} strokeWidth={1.5} />
                </span>
                <span className={styles.choiceCopy}>
                  <span className={styles.choiceTitle}>Masked dots</span>
                  <span className={styles.choiceSub}>Currency with bullets</span>
                </span>
              </span>
              <span className={styles.privacySample} aria-hidden="true">
                <MoneyAmount
                  amountMinor={330_000}
                  privacyEnabled
                  privacyStyle="dots"
                  size="sm"
                />
              </span>
            </button>
          </div>
        </div>

        <div className={[styles.settingBlock, styles.settingBlockDivided].join(' ')}>
          <div className={styles.settingLabelRow}>
            <span className={styles.settingLabel}>3D Mascot &amp; Icon Studio</span>
            <span className={styles.settingHint}>{appIconSuit.shortName}</span>
          </div>
          <Link to="/mascot" className={styles.quickLinkRow}>
            <span className={styles.quickLinkLeft}>
              <FlowPortrait suitId={appIconSuit.id} size="sm" shape="rounded" bordered />
              <span className={styles.choiceCopy}>
                <span className={styles.choiceTitle}>{appIconSuit.name}</span>
                <span className={styles.choiceSub}>
                  Switch 3D expressions, suits, and live app icon
                </span>
              </span>
            </span>
            <span className={styles.quickLinkRight}>
              <span>Studio</span>
              <ChevronRight size={15} strokeWidth={1.5} aria-hidden="true" />
            </span>
          </Link>
        </div>
      </section>

      {/* Section 4: Custom Categories (Active Workspace / Business) */}
      <section className={styles.sectionCard} aria-label="Custom categories">
        <div className={styles.sectionHeader}>
          <div className={styles.sectionHeaderCopy}>
            <h2 className={styles.sectionTitle}>Categories · {scopeLabel}</h2>
            <p className={styles.sectionDesc}>
              {workspaceCategories.length} categories in {scopeLabel}
            </p>
          </div>

          <button
            type="button"
            className={styles.addToggleBtn}
            onClick={() => {
              setShowAddForm((prev) => !prev);
              setCatError('');
            }}
          >
            <Plus size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>{showAddForm ? 'Close' : 'Add category'}</span>
          </button>
        </div>

        {showAddForm ? (
          <form className={styles.categoryForm} onSubmit={handleAddCategory}>
            <div className={styles.formRowSplit}>
              <div className={styles.fieldGroup}>
                <label htmlFor="custom-category-name" className={styles.fieldLabel}>
                  Category name
                </label>
                <input
                  id="custom-category-name"
                  type="text"
                  className={styles.textInput}
                  value={catName}
                  onChange={(event) => {
                    setCatName(event.target.value);
                    if (catError) setCatError('');
                  }}
                  placeholder="Construction, Utilities, Permits"
                  maxLength={36}
                  autoFocus
                />
              </div>

              <div className={styles.fieldGroup}>
                <span className={styles.fieldLabel}>Flow type</span>
                <div className={styles.kindSegmented} role="radiogroup" aria-label="Flow type">
                  {(['expense', 'income', 'transfer'] as TransactionType[]).map((kind) => {
                    const active = catKind === kind;
                    return (
                      <button
                        key={kind}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        className={[styles.kindOption, active ? styles.kindOptionActive : '']
                          .filter(Boolean)
                          .join(' ')}
                        onClick={() => setCatKind(kind)}
                      >
                        {KIND_LABELS[kind]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className={styles.fieldGroup}>
              <span className={styles.fieldLabel}>Color dot</span>
              <div className={styles.swatchRow} role="radiogroup" aria-label="Category swatch">
                {SWATCH_LIST.map((swatch) => {
                  const active = catSwatch === swatch;
                  return (
                    <button
                      key={swatch}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      aria-label={SWATCH_LABELS[swatch]}
                      title={SWATCH_LABELS[swatch]}
                      className={[styles.swatchBtn, active ? styles.swatchBtnActive : '']
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => setCatSwatch(swatch)}
                    >
                      <span
                        className={styles.swatchCircle}
                        style={{ backgroundColor: SWATCH_VARS[swatch] }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={styles.fieldGroup}>
              <span className={styles.fieldLabel}>Icon</span>
              <div className={styles.iconGrid} role="radiogroup" aria-label="Category icon">
                {PICKER_ICON_KEYS.map((iconKey) => {
                  const active = catIcon === iconKey;
                  return (
                    <button
                      key={iconKey}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      aria-label={iconKey}
                      className={[styles.iconPickerBtn, active ? styles.iconPickerBtnActive : '']
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => setCatIcon(iconKey)}
                    >
                      <CategoryIcon name={iconKey} size={15} />
                    </button>
                  );
                })}
              </div>
            </div>

            {catError ? <p className={styles.formError}>{catError}</p> : null}

            <div className={styles.formFooter}>
              <div className={styles.formPreview}>
                <CategoryBadge icon={catIcon} swatch={catSwatch} size="sm" />
                <div className={styles.categoryRowText}>
                  <span className={styles.formPreviewName}>
                    {catName.trim() || 'Category preview'}
                  </span>
                  <span className={styles.formPreviewKind}>
                    {scopeLabel} · {KIND_LABELS[catKind]}
                  </span>
                </div>
              </div>

              <div className={styles.formActions}>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={() => {
                    setShowAddForm(false);
                    setCatError('');
                  }}
                >
                  Cancel
                </button>
                <button type="submit" className={styles.btnPrimary}>
                  Save
                </button>
              </div>
            </div>
          </form>
        ) : null}

        <div className={styles.categoryList}>
          {workspaceCategories.map((cat) => (
            <div key={cat.id} className={styles.categoryRow}>
              <div className={styles.categoryRowLeft}>
                <CategoryBadge icon={cat.icon} swatch={cat.swatch} size="sm" />
                <div className={styles.categoryRowText}>
                  <span className={styles.categoryRowName}>{cat.name}</span>
                  <span className={styles.categoryRowMeta}>{KIND_LABELS[cat.kind]}</span>
                </div>
              </div>

              {cat.isCustom ? (
                <button
                  type="button"
                  className={styles.deleteBtn}
                  onClick={() => deleteCategory(cat.id)}
                  aria-label={`Delete ${cat.name}`}
                  title={`Delete ${cat.name}`}
                >
                  <Trash2 size={15} strokeWidth={1.5} aria-hidden="true" />
                </button>
              ) : (
                <span className={styles.builtInTag}>Default</span>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Section 5: Data & Portability */}
      <section className={styles.sectionCard} aria-label="Data and portability">
        <div className={styles.sectionHeader}>
          <div className={styles.sectionHeaderCopy}>
            <h2 className={styles.sectionTitle}>Data &amp; portability</h2>
            <p className={styles.sectionDesc}>
              Local-first spreadsheets, JSON snapshots, and workspace reset
            </p>
          </div>
        </div>

        {restoreError ? (
          <div className={styles.restoreError} role="alert">
            {restoreError}
          </div>
        ) : null}

        <div className={styles.dataList}>
          <div className={styles.dataRow}>
            <div className={styles.dataCopy}>
              <span className={styles.dataTitle}>Export ledger CSV</span>
              <span className={styles.dataDesc}>
                {workspaceTransactions.length} {workspaceTransactions.length === 1 ? 'entry' : 'entries'} from {scopeLabel}
              </span>
            </div>
            <button type="button" className={styles.btnSecondary} onClick={handleExportCsv}>
              <FileSpreadsheet size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Export CSV</span>
            </button>
          </div>

          <div className={styles.dataRow}>
            <div className={styles.dataCopy}>
              <span className={styles.dataTitle}>Download JSON backup</span>
              <span className={styles.dataDesc}>
                Full backup of Personal and all Business ledgers
              </span>
            </div>
            <button type="button" className={styles.btnSecondary} onClick={handleDownloadBackup}>
              <Download size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Backup JSON</span>
            </button>
          </div>

          <div className={styles.dataRow}>
            <div className={styles.dataCopy}>
              <span className={styles.dataTitle}>Restore JSON backup</span>
              <span className={styles.dataDesc}>
                Replace local state from a saved FLOW snapshot
              </span>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className={styles.hiddenFileInput}
              onChange={handleRestoreFileChange}
              aria-label="Choose JSON backup file"
            />
            <button type="button" className={styles.btnSecondary} onClick={handleTriggerRestore}>
              <Upload size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Restore JSON</span>
            </button>
          </div>

          <div className={styles.dataRow}>
            <div className={styles.dataCopy}>
              <span className={styles.dataTitle}>Start over from scratch</span>
              <span className={styles.dataDesc}>
                Clear all saved data and restart from Intro &rarr; Onboarding &rarr; Setup
              </span>
            </div>
            <button
              type="button"
              className={styles.btnDanger}
              onClick={() => setScratchSheetOpen(true)}
            >
              <RotateCcw size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Wipe all data</span>
            </button>
          </div>

          <div className={styles.dataRow}>
            <div className={styles.dataCopy}>
              <span className={styles.dataTitle}>Load sample PHP demo</span>
              <span className={styles.dataDesc}>
                Optional sample data (Site Works Co., Brew &amp; Bake Kiosk, Personal)
              </span>
            </div>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={() => setResetSheetOpen(true)}
            >
              <RotateCcw size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Load demo</span>
            </button>
          </div>

          <div className={styles.dataRow}>
            <div className={styles.dataCopy}>
              <span className={styles.dataTitle}>Re-open onboarding</span>
              <span className={styles.dataDesc}>
                Review welcome setup or start a fresh empty ledger
              </span>
            </div>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={() => navigate('/welcome')}
            >
              <Compass size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Onboarding</span>
            </button>
          </div>

          <div className={styles.dataRow}>
            <div className={styles.dataCopy}>
              <span className={styles.dataTitle}>Replay launch intro</span>
              <span className={styles.dataDesc}>
                Watch Flow swim through the wave and coins · Developed by Raian Lee D. Vallejo
              </span>
            </div>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={triggerFlowIntroReplay}
            >
              <Play size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Replay intro</span>
            </button>
          </div>

          <div className={styles.dataRow}>
            <div className={styles.dataCopy}>
              <span className={styles.dataTitle}>Interactive spotlight tour</span>
              <span className={styles.dataDesc}>
                Walk through every button and feature with animated 3D Flow
              </span>
            </div>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={triggerFlowTourStart}
            >
              <Sparkles size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Start tour</span>
            </button>
          </div>
        </div>
      </section>

      <BottomSheet
        open={scratchSheetOpen}
        onClose={() => setScratchSheetOpen(false)}
        title="Start over from scratch"
        subtitle="Clears every wallet, transaction, goal, and setting on this device"
        footer={
          <div className={styles.sheetFooter}>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={() => setScratchSheetOpen(false)}
            >
              Cancel
            </button>
            <button type="button" className={styles.btnDanger} onClick={handleConfirmWipeScratch}>
              <RotateCcw size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Wipe everything</span>
            </button>
          </div>
        }
      >
        <p className={styles.confirmCopy}>
          All saved local data will be deleted and FLOW will restart from the very beginning
          (Intro &rarr; Onboarding &rarr; Setup). Download a JSON backup first if you want a copy.
        </p>
      </BottomSheet>

      <BottomSheet
        open={resetSheetOpen}
        onClose={() => setResetSheetOpen(false)}
        title="Load sample PHP demo"
        subtitle="Your current local changes will be replaced with the sample demo ledgers"
        footer={
          <div className={styles.sheetFooter}>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={() => setResetSheetOpen(false)}
            >
              Cancel
            </button>
            <button type="button" className={styles.btnDanger} onClick={handleConfirmResetDemo}>
              <RotateCcw size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Confirm reset</span>
            </button>
          </div>
        }
      >
        <p className={styles.confirmCopy}>
          Consider downloading a JSON backup first if you logged personal entries you want to keep.
          Resetting restores Personal, Site Works Co. (Construction, Food, Transportation, Gas),
          and Brew &amp; Bake Kiosk demo records.
        </p>
      </BottomSheet>
    </div>
  );
}
