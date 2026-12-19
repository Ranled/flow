import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Building2,
  Check,
  ChevronRight,
  Compass,
  Download,
  EyeOff,
  FileSpreadsheet,
  ImagePlus,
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
import { resizeBusinessLogoFile } from '../../../core/imageUtils';
import {
  getActiveBusiness,
  getScopeLabel,
  getWorkspaceCategories,
  getWorkspaceTransactions,
  getWorkspaceWallets,
} from '../../../core/ledger';
import type {
  BusinessProfile,
  Category,
  CategorySwatch,
  CurrencyCode,
  PrivacyStyle,
  ThemeMode,
  TransactionType,
} from '../../../core/types';
import { useFlowStore } from '../../../state/useFlowStore';
import { BottomSheet } from '../../components/BottomSheet';
import { BusinessAvatar } from '../../components/BusinessAvatar';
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
  const location = useLocation();

  const snapshot = useFlowStore((s) => s.snapshot);
  const setWorkspace = useFlowStore((s) => s.setWorkspace);
  const setActiveBusiness = useFlowStore((s) => s.setActiveBusiness);
  const addBusiness = useFlowStore((s) => s.addBusiness);
  const updateBusiness = useFlowStore((s) => s.updateBusiness);
  const deleteBusiness = useFlowStore((s) => s.deleteBusiness);
  const setCurrency = useFlowStore((s) => s.setCurrency);
  const setTheme = useFlowStore((s) => s.setTheme);
  const setPrivacyStyle = useFlowStore((s) => s.setPrivacyStyle);
  const addCategory = useFlowStore((s) => s.addCategory);
  const updateCategory = useFlowStore((s) => s.updateCategory);
  const deleteCategory = useFlowStore((s) => s.deleteCategory);
  const importSnapshot = useFlowStore((s) => s.importSnapshot);
  const resetDemo = useFlowStore((s) => s.resetDemo);
  const wipeToScratch = useFlowStore((s) => s.wipeToScratch);
  const showToast = useFlowStore((s) => s.showToast);

  const activeWorkspace = snapshot.activeWorkspace;
  const activeBusinessId = snapshot.activeBusinessId;
  const activeBusiness = getActiveBusiness(snapshot);
  const businesses = snapshot.businesses ?? [];
  const hasBusinesses = businesses.length > 0;
  const prefs = snapshot.preferences;
  const activeTheme: ThemeMode = prefs.theme === 'monochrome' ? 'monochrome' : 'default';
  const appIconId = snapshot.mascotPrefs.appIconId;
  const appIconSuit = SUIT_CATALOG[appIconId] ?? SUIT_CATALOG[DEFAULT_SUIT_ID];

  const [showAddBiz, setShowAddBiz] = useState(false);
  const [bizName, setBizName] = useState('');
  const [bizSwatch, setBizSwatch] = useState<CategorySwatch>('slate');
  const [bizLogo, setBizLogo] = useState<string | undefined>(undefined);
  const [bizError, setBizError] = useState('');

  const [editingBiz, setEditingBiz] = useState<BusinessProfile | null>(null);
  const [editBizName, setEditBizName] = useState('');
  const [editBizSwatch, setEditBizSwatch] = useState<CategorySwatch>('slate');
  const [editBizLogo, setEditBizLogo] = useState<string | undefined>(undefined);
  const [editBizError, setEditBizError] = useState('');
  const [deletingBiz, setDeletingBiz] = useState<BusinessProfile | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [catName, setCatName] = useState('');
  const [catKind, setCatKind] = useState<TransactionType>('expense');
  const [catSwatch, setCatSwatch] = useState<CategorySwatch>('terracotta');
  const [catIcon, setCatIcon] = useState<string>('hard-hat');
  const [catError, setCatError] = useState('');

  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [editCatName, setEditCatName] = useState('');
  const [editCatSwatch, setEditCatSwatch] = useState<CategorySwatch>('terracotta');
  const [editCatIcon, setEditCatIcon] = useState<string>('tag');
  const [editCatError, setEditCatError] = useState('');
  const [deletingCat, setDeletingCat] = useState<Category | null>(null);

  const [restoreError, setRestoreError] = useState('');
  const [resetSheetOpen, setResetSheetOpen] = useState(false);
  const [scratchSheetOpen, setScratchSheetOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const addBizLogoInputRef = useRef<HTMLInputElement | null>(null);
  const editBizLogoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (location.hash === '#categories') {
      const el = document.getElementById('categories');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [location.hash]);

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

  const categoryUsageCounts = useMemo(() => {
    const txMap = new Map<string, number>();
    for (const tx of workspaceTransactions) {
      txMap.set(tx.categoryId, (txMap.get(tx.categoryId) ?? 0) + 1);
    }
    const guardSet = new Set(snapshot.guards.map((g) => g.categoryId));
    return { txMap, guardSet };
  }, [workspaceTransactions, snapshot.guards]);

  const businessCounts = useMemo(() => {
    const map = new Map<string, { txCount: number; walletCount: number }>();
    for (const biz of businesses) {
      map.set(biz.id, {
        txCount: getWorkspaceTransactions(snapshot.transactions, 'business', biz.id).length,
        walletCount: getWorkspaceWallets(snapshot.wallets, 'business', true, biz.id).length,
      });
    }
    return map;
  }, [businesses, snapshot.transactions, snapshot.wallets]);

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

  const handleOpenEditBusiness = (biz: BusinessProfile) => {
    setEditingBiz(biz);
    setEditBizName(biz.name);
    setEditBizSwatch(biz.swatch);
    setEditBizLogo(biz.logoDataUrl);
    setEditBizError('');
  };

  const handleAddBizLogoChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await resizeBusinessLogoFile(file);
      setBizLogo(dataUrl);
      setBizError('');
    } catch (err) {
      setBizError(err instanceof Error ? err.message : 'Could not load image.');
    }
  };

  const handleEditBizLogoChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await resizeBusinessLogoFile(file);
      setEditBizLogo(dataUrl);
      setEditBizError('');
    } catch (err) {
      setEditBizError(err instanceof Error ? err.message : 'Could not load image.');
    }
  };

  const handleSaveEditBusiness = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingBiz) return;
    const trimmed = editBizName.trim();
    if (!trimmed) {
      setEditBizError('Enter a business name first.');
      return;
    }
    updateBusiness(editingBiz.id, {
      name: trimmed,
      swatch: editBizSwatch,
      logoDataUrl: editBizLogo ?? null,
    });
    setEditingBiz(null);
    setEditBizError('');
  };

  const handleConfirmDeleteBusiness = () => {
    if (!deletingBiz) return;
    deleteBusiness(deletingBiz.id);
    setDeletingBiz(null);
  };

  const handleAddBusiness = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = bizName.trim();
    if (!trimmed) {
      setBizError('Enter a business name first.');
      return;
    }
    addBusiness(trimmed, bizSwatch, bizLogo);
    setBizName('');
    setBizSwatch('slate');
    setBizLogo(undefined);
    setBizError('');
    setShowAddBiz(false);
  };

  const handleOpenEditCategory = (cat: Category) => {
    setEditingCat(cat);
    setEditCatName(cat.name);
    setEditCatSwatch(cat.swatch);
    setEditCatIcon(cat.icon);
    setEditCatError('');
  };

  const handleSaveEditCategory = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingCat) return;
    const trimmed = editCatName.trim();
    if (!trimmed) {
      setEditCatError('Enter a category name first.');
      return;
    }
    const duplicate = workspaceCategories.find(
      (c) =>
        c.id !== editingCat.id &&
        c.kind === editingCat.kind &&
        c.name.toLowerCase() === trimmed.toLowerCase(),
    );
    if (duplicate) {
      setEditCatError(
        `${duplicate.name} already exists under ${KIND_LABELS[editingCat.kind].toLowerCase()}.`,
      );
      return;
    }
    updateCategory(editingCat.id, {
      name: trimmed,
      swatch: editCatSwatch,
      icon: editCatIcon,
    });
    setEditingCat(null);
    setEditCatError('');
  };

  const handleRequestDeleteCategory = (cat: Category) => {
    const txCount = categoryUsageCounts.txMap.get(cat.id) ?? 0;
    const hasGuard = categoryUsageCounts.guardSet.has(cat.id);
    if (txCount > 0 || hasGuard) {
      setDeletingCat(cat);
      return;
    }
    deleteCategory(cat.id);
  };

  const handleConfirmDeleteCategory = () => {
    if (!deletingCat) return;
    deleteCategory(deletingCat.id);
    setDeletingCat(null);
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

  const handleExportCsv = async () => {
    const csv = exportLedgerCsv(
      workspaceTransactions,
      snapshot.categories,
      snapshot.wallets,
      prefs.currency,
    );
    const dateStamp = toLocalDateKey(new Date());
    const scopeSlug =
      activeWorkspace === 'business' ? slugify(activeBusiness.name) : 'personal';
    try {
      const saved = await webShare.downloadTextFile(
        csv,
        `flow-${scopeSlug}-ledger-${dateStamp}.csv`,
        'text/csv;charset=utf-8',
      );
      if (saved) {
        showToast(`Saved ${scopeLabel} CSV`);
      }
    } catch {
      showToast('Could not save CSV file');
    }
  };

  const handleDownloadBackup = async () => {
    const json = serializeBackupJson(snapshot);
    const dateStamp = toLocalDateKey(new Date());
    try {
      const saved = await webShare.downloadTextFile(
        json,
        `flow-backup-${dateStamp}.json`,
        'application/json;charset=utf-8',
      );
      if (saved) {
        showToast('JSON backup saved');
      }
    } catch {
      showToast('Could not save JSON backup');
    }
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
          {activeWorkspace === 'business' && hasBusinesses ? (
            <BusinessAvatar business={activeBusiness} size="xs" />
          ) : (
            <span className={styles.scopeDot} aria-hidden="true" />
          )}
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
              <span className={styles.fieldLabel}>Business logo (optional)</span>
              <div className={styles.logoUploadRow}>
                <BusinessAvatar
                  business={{
                    name: bizName.trim() || 'Business',
                    swatch: bizSwatch,
                    logoDataUrl: bizLogo,
                  }}
                  size="lg"
                />
                <div className={styles.logoUploadActions}>
                  <input
                    ref={addBizLogoInputRef}
                    type="file"
                    accept="image/*"
                    className={styles.hiddenFileInput}
                    onChange={handleAddBizLogoChange}
                    aria-label="Upload business logo"
                  />
                  <button
                    type="button"
                    className={styles.btnSecondary}
                    onClick={() => addBizLogoInputRef.current?.click()}
                  >
                    <ImagePlus size={14} strokeWidth={1.5} aria-hidden="true" />
                    <span>{bizLogo ? 'Change logo' : 'Upload logo'}</span>
                  </button>
                  {bizLogo ? (
                    <button
                      type="button"
                      className={styles.btnDanger}
                      onClick={() => setBizLogo(undefined)}
                    >
                      <X size={14} strokeWidth={1.5} aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  ) : null}
                  <span className={styles.logoHint}>PNG, JPG, or WebP · saved locally offline</span>
                </div>
              </div>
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
                  setBizLogo(undefined);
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

        {businesses.length === 0 ? (
          <p className={styles.emptyInlineNote}>
            No business ledgers yet. Tap &ldquo;Add business&rdquo; to create an isolated ledger
            with its own logo, wallets, and summaries.
          </p>
        ) : (
          <div className={styles.businessList}>
            {businesses.map((biz) => {
              const isOpenActive =
                activeWorkspace === 'business' && activeBusinessId === biz.id;
              const counts = businessCounts.get(biz.id) ?? { txCount: 0, walletCount: 0 };

              return (
                <div
                  key={biz.id}
                  className={[styles.businessRow, isOpenActive ? styles.businessRowActive : '']
                    .filter(Boolean)
                    .join(' ')}
                >
                  <div className={styles.businessLeft}>
                    <BusinessAvatar business={biz} size="md" />
                    <div className={styles.businessInfo}>
                      <div className={styles.businessNameRow}>
                        <span className={styles.businessName}>{biz.name}</span>
                        {isOpenActive ? (
                          <span className={styles.activePill}>Active</span>
                        ) : null}
                      </div>
                      <span className={styles.businessMeta}>
                        {counts.walletCount} {counts.walletCount === 1 ? 'wallet' : 'wallets'} ·{' '}
                        {counts.txCount} {counts.txCount === 1 ? 'log' : 'logs'}
                      </span>
                    </div>
                  </div>

                  <div className={styles.businessActions}>
                    <button
                      type="button"
                      className={styles.iconActionBtn}
                      onClick={() => handleOpenEditBusiness(biz)}
                      aria-label={`Edit ${biz.name}`}
                      title="Edit name, color & logo"
                    >
                      <Pencil size={14} strokeWidth={1.5} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className={styles.deleteBtn}
                      onClick={() => setDeletingBiz(biz)}
                      aria-label={`Delete ${biz.name}`}
                      title={`Delete ${biz.name}`}
                    >
                      <Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />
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
                </div>
              );
            })}
          </div>
        )}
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

      {/* Section 4: Categories (Active Workspace / Business — rename or delete any category) */}
      <section id="categories" className={styles.sectionCard} aria-label="Categories">
        <div className={styles.sectionHeader}>
          <div className={styles.sectionHeaderCopy}>
            <h2 className={styles.sectionTitle}>Categories · {scopeLabel}</h2>
            <p className={styles.sectionDesc}>
              {workspaceCategories.length}{' '}
              {workspaceCategories.length === 1 ? 'category' : 'categories'} · rename or delete any
              default or custom category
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

        {workspaceCategories.length === 0 ? (
          <p className={styles.emptyInlineNote}>
            No categories in {scopeLabel} yet. Tap &ldquo;Add category&rdquo; above to create one.
          </p>
        ) : (
          <div className={styles.categoryList}>
            {workspaceCategories.map((cat) => {
              const txCount = categoryUsageCounts.txMap.get(cat.id) ?? 0;
              return (
                <div key={cat.id} className={styles.categoryRow}>
                  <div className={styles.categoryRowLeft}>
                    <CategoryBadge icon={cat.icon} swatch={cat.swatch} size="sm" />
                    <div className={styles.categoryRowText}>
                      <span className={styles.categoryRowName}>{cat.name}</span>
                      <span className={styles.categoryRowMeta}>
                        {KIND_LABELS[cat.kind]}
                        {txCount > 0 ? ` · ${txCount} ${txCount === 1 ? 'log' : 'logs'}` : ''}
                      </span>
                    </div>
                  </div>

                  <div className={styles.categoryRowActions}>
                    <button
                      type="button"
                      className={styles.iconActionBtn}
                      onClick={() => handleOpenEditCategory(cat)}
                      aria-label={`Edit ${cat.name}`}
                      title={`Rename or edit ${cat.name}`}
                    >
                      <Pencil size={14} strokeWidth={1.5} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className={styles.deleteBtn}
                      onClick={() => handleRequestDeleteCategory(cat)}
                      aria-label={`Delete ${cat.name}`}
                      title={`Delete ${cat.name}`}
                    >
                      <Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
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
              accept="application/json,.json,text/plain,application/octet-stream"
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

      {/* Edit Business Sheet */}
      <BottomSheet
        open={Boolean(editingBiz)}
        onClose={() => {
          setEditingBiz(null);
          setEditBizError('');
        }}
        title="Edit business"
        subtitle="Update name, badge color, or business logo"
        footer={
          <div className={styles.sheetFooter}>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={() => {
                setEditingBiz(null);
                setEditBizError('');
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="edit-business-form"
              className={styles.btnPrimary}
              disabled={!editBizName.trim()}
            >
              Save changes
            </button>
          </div>
        }
      >
        <form
          id="edit-business-form"
          className={styles.editSheetForm}
          onSubmit={handleSaveEditBusiness}
        >
          <div className={styles.fieldGroup}>
            <span className={styles.fieldLabel}>Business logo</span>
            <div className={styles.logoUploadRow}>
              <BusinessAvatar
                business={{
                  name: editBizName.trim() || editingBiz?.name || 'Business',
                  swatch: editBizSwatch,
                  logoDataUrl: editBizLogo,
                }}
                size="lg"
              />
              <div className={styles.logoUploadActions}>
                <input
                  ref={editBizLogoInputRef}
                  type="file"
                  accept="image/*"
                  className={styles.hiddenFileInput}
                  onChange={handleEditBizLogoChange}
                  aria-label="Choose business logo"
                />
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={() => editBizLogoInputRef.current?.click()}
                >
                  <ImagePlus size={14} strokeWidth={1.5} aria-hidden="true" />
                  <span>{editBizLogo ? 'Change logo' : 'Add logo'}</span>
                </button>
                {editBizLogo ? (
                  <button
                    type="button"
                    className={styles.btnDanger}
                    onClick={() => setEditBizLogo(undefined)}
                  >
                    <X size={14} strokeWidth={1.5} aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                ) : null}
                <span className={styles.logoHint}>
                  Auto-cropped square · stored locally on your device
                </span>
              </div>
            </div>
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="edit-business-name" className={styles.fieldLabel}>
              Business name
            </label>
            <input
              id="edit-business-name"
              type="text"
              className={styles.textInput}
              value={editBizName}
              onChange={(event) => {
                setEditBizName(event.target.value);
                if (editBizError) setEditBizError('');
              }}
              maxLength={48}
              autoFocus
            />
          </div>

          <div className={styles.fieldGroup}>
            <span className={styles.fieldLabel}>Ledger swatch</span>
            <div className={styles.swatchRow} role="radiogroup" aria-label="Edit business swatch">
              {SWATCH_LIST.map((swatch) => {
                const active = editBizSwatch === swatch;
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
                    onClick={() => setEditBizSwatch(swatch)}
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

          {editBizError ? <p className={styles.formError}>{editBizError}</p> : null}
        </form>
      </BottomSheet>

      {/* Delete Business Confirmation Sheet */}
      <BottomSheet
        open={Boolean(deletingBiz)}
        onClose={() => setDeletingBiz(null)}
        title={deletingBiz ? `Delete ${deletingBiz.name}?` : 'Delete business'}
        subtitle="Personal and your other business ledgers stay untouched"
        footer={
          <div className={styles.sheetFooter}>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={() => setDeletingBiz(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className={styles.btnDanger}
              onClick={handleConfirmDeleteBusiness}
            >
              <Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />
              <span>Delete business</span>
            </button>
          </div>
        }
      >
        {deletingBiz ? (
          <p className={styles.confirmCopy}>
            This permanently deletes <strong>{deletingBiz.name}</strong> along with its{' '}
            {businessCounts.get(deletingBiz.id)?.walletCount ?? 0} wallets and{' '}
            {businessCounts.get(deletingBiz.id)?.txCount ?? 0} logged entries. Download a JSON
            backup first if you may want it later.
          </p>
        ) : null}
      </BottomSheet>

      {/* Edit Category Sheet */}
      <BottomSheet
        open={Boolean(editingCat)}
        onClose={() => {
          setEditingCat(null);
          setEditCatError('');
        }}
        title="Edit category"
        subtitle={
          editingCat ? `${scopeLabel} · ${KIND_LABELS[editingCat.kind]}` : undefined
        }
        footer={
          <div className={styles.sheetFooter}>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={() => {
                setEditingCat(null);
                setEditCatError('');
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="edit-category-form"
              className={styles.btnPrimary}
              disabled={!editCatName.trim()}
            >
              Save category
            </button>
          </div>
        }
      >
        <form
          id="edit-category-form"
          className={styles.editSheetForm}
          onSubmit={handleSaveEditCategory}
        >
          <div className={styles.formPreview}>
            <CategoryBadge icon={editCatIcon} swatch={editCatSwatch} size="sm" />
            <div className={styles.categoryRowText}>
              <span className={styles.formPreviewName}>
                {editCatName.trim() || 'Category name'}
              </span>
              <span className={styles.formPreviewKind}>
                {editingCat ? `${scopeLabel} · ${KIND_LABELS[editingCat.kind]}` : scopeLabel}
              </span>
            </div>
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="edit-category-name" className={styles.fieldLabel}>
              Category name
            </label>
            <input
              id="edit-category-name"
              type="text"
              className={styles.textInput}
              value={editCatName}
              onChange={(event) => {
                setEditCatName(event.target.value);
                if (editCatError) setEditCatError('');
              }}
              maxLength={36}
              autoFocus
            />
          </div>

          <div className={styles.fieldGroup}>
            <span className={styles.fieldLabel}>Color dot</span>
            <div className={styles.swatchRow} role="radiogroup" aria-label="Edit category color">
              {SWATCH_LIST.map((swatch) => {
                const active = editCatSwatch === swatch;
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
                    onClick={() => setEditCatSwatch(swatch)}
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
            <div className={styles.iconGrid} role="radiogroup" aria-label="Edit category icon">
              {PICKER_ICON_KEYS.map((iconKey) => {
                const active = editCatIcon === iconKey;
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
                    onClick={() => setEditCatIcon(iconKey)}
                  >
                    <CategoryIcon name={iconKey} size={15} />
                  </button>
                );
              })}
            </div>
          </div>

          {editCatError ? <p className={styles.formError}>{editCatError}</p> : null}
        </form>
      </BottomSheet>

      {/* Delete Category Confirmation Sheet (when category has existing logs or a budget guard) */}
      <BottomSheet
        open={Boolean(deletingCat)}
        onClose={() => setDeletingCat(null)}
        title={deletingCat ? `Delete ${deletingCat.name}?` : 'Delete category'}
        subtitle="Existing entries are never deleted"
        footer={
          <div className={styles.sheetFooter}>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={() => setDeletingCat(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className={styles.btnDanger}
              onClick={handleConfirmDeleteCategory}
            >
              <Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />
              <span>Delete category</span>
            </button>
          </div>
        }
      >
        {deletingCat ? (
          <p className={styles.confirmCopy}>
            <strong>{deletingCat.name}</strong> is linked to{' '}
            {categoryUsageCounts.txMap.get(deletingCat.id) ?? 0}{' '}
            {(categoryUsageCounts.txMap.get(deletingCat.id) ?? 0) === 1 ? 'entry' : 'entries'}
            {categoryUsageCounts.guardSet.has(deletingCat.id) ? ' and a monthly Flow Guard' : ''}.
            Your logged transactions stay safely saved as Uncategorized
            {categoryUsageCounts.guardSet.has(deletingCat.id)
              ? ', and its Flow Guard will be removed'
              : ''}
            .
          </p>
        ) : null}
      </BottomSheet>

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
