import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Building2,
  Check,
  ChevronDown,
  ImagePlus,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { SWATCH_LIST, SWATCH_VARS } from '../../core/constants';
import { resizeBusinessLogoFile } from '../../core/imageUtils';
import { getWorkspaceTransactions, getWorkspaceWallets } from '../../core/ledger';
import type { BusinessProfile, CategorySwatch } from '../../core/types';
import { useFlowStore } from '../../state/useFlowStore';
import { BottomSheet } from './BottomSheet';
import { BusinessAvatar } from './BusinessAvatar';
import styles from './BusinessSelector.module.css';

export interface BusinessSelectorProps {
  compact?: boolean;
  fullWidth?: boolean;
  className?: string;
}

type SheetMode =
  | { type: 'list' }
  | { type: 'add' }
  | { type: 'edit'; business: BusinessProfile }
  | { type: 'delete'; business: BusinessProfile };

export function BusinessSelector({
  compact = false,
  fullWidth = false,
  className,
}: BusinessSelectorProps) {
  const snapshot = useFlowStore((s) => s.snapshot);
  const setActiveBusiness = useFlowStore((s) => s.setActiveBusiness);
  const addBusiness = useFlowStore((s) => s.addBusiness);
  const updateBusiness = useFlowStore((s) => s.updateBusiness);
  const deleteBusiness = useFlowStore((s) => s.deleteBusiness);

  const activeWorkspace = snapshot.activeWorkspace;
  const businesses = snapshot.businesses ?? [];
  const activeBusinessId = snapshot.activeBusinessId;

  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<SheetMode>({ type: 'list' });
  const [draftName, setDraftName] = useState('');
  const [draftSwatch, setDraftSwatch] = useState<CategorySwatch>('slate');
  const [draftLogo, setDraftLogo] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState('');

  const logoInputRef = useRef<HTMLInputElement | null>(null);

  if (activeWorkspace !== 'business') {
    return null;
  }

  const activeBusiness =
    businesses.find((biz) => biz.id === activeBusinessId) ?? businesses[0] ?? null;

  const resetSheet = () => {
    setMode({ type: 'list' });
    setDraftName('');
    setDraftSwatch('slate');
    setDraftLogo(undefined);
    setFormError('');
  };

  const handleClose = () => {
    setOpen(false);
    resetSheet();
  };

  const handleSelect = (businessId: string) => {
    setActiveBusiness(businessId);
    handleClose();
  };

  const handleOpenAdd = () => {
    setDraftName('');
    setDraftSwatch('slate');
    setDraftLogo(undefined);
    setFormError('');
    setMode({ type: 'add' });
  };

  const handleOpenEdit = (biz: BusinessProfile) => {
    setDraftName(biz.name);
    setDraftSwatch(biz.swatch);
    setDraftLogo(biz.logoDataUrl);
    setFormError('');
    setMode({ type: 'edit', business: biz });
  };

  const handleLogoFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await resizeBusinessLogoFile(file);
      setDraftLogo(dataUrl);
      setFormError('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not load image.');
    }
  };

  const handleSubmitForm = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = draftName.trim();
    if (!trimmed) {
      setFormError('Enter a business name first.');
      return;
    }

    if (mode.type === 'edit') {
      updateBusiness(mode.business.id, {
        name: trimmed,
        swatch: draftSwatch,
        logoDataUrl: draftLogo ?? null,
      });
      resetSheet();
      return;
    }

    addBusiness(trimmed, draftSwatch, draftLogo);
    handleClose();
  };

  const handleConfirmDelete = (biz: BusinessProfile) => {
    deleteBusiness(biz.id);
    if (businesses.length <= 1) {
      handleClose();
    } else {
      resetSheet();
    }
  };

  const deleteWalletCount =
    mode.type === 'delete'
      ? getWorkspaceWallets(snapshot.wallets, 'business', true, mode.business.id).length
      : 0;
  const deleteTxCount =
    mode.type === 'delete'
      ? getWorkspaceTransactions(snapshot.transactions, 'business', mode.business.id).length
      : 0;

  return (
    <>
      <button
        type="button"
        className={[
          styles.trigger,
          compact ? styles.compact : '',
          fullWidth ? styles.fullWidth : '',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        onClick={() => {
          if (!activeBusiness) {
            handleOpenAdd();
          } else {
            resetSheet();
          }
          setOpen(true);
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
        title="Switch, edit, or add business"
      >
        <span className={styles.triggerLeft}>
          {activeBusiness ? (
            <>
              <BusinessAvatar business={activeBusiness} size="xs" />
              <span className={styles.triggerName}>{activeBusiness.name}</span>
            </>
          ) : (
            <>
              <Plus size={13} strokeWidth={1.8} aria-hidden="true" />
              <span className={styles.triggerName}>Add business</span>
            </>
          )}
        </span>
        <ChevronDown
          size={14}
          strokeWidth={1.75}
          className={styles.chevron}
          aria-hidden="true"
        />
      </button>

      <BottomSheet
        open={open}
        onClose={handleClose}
        title="Business ledgers"
        subtitle="Switch, rename, add a logo, or delete a business ledger."
      >
        <div className={styles.sheetContent}>
          {mode.type === 'list' ? (
            <>
              {businesses.length === 0 ? (
                <p className={styles.emptyState}>
                  No business ledgers yet. Create one below to track separate accounts and reports.
                </p>
              ) : (
                <div className={styles.list} role="listbox" aria-label="Select business">
                  {businesses.map((biz) => {
                    const isSelected = activeBusiness?.id === biz.id;
                    return (
                      <div
                        key={biz.id}
                        className={[
                          styles.rowWrap,
                          isSelected ? styles.rowWrapActive : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        <button
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          className={[styles.row, isSelected ? styles.rowActive : '']
                            .filter(Boolean)
                            .join(' ')}
                          onClick={() => handleSelect(biz.id)}
                        >
                          <span className={styles.rowLeft}>
                            <BusinessAvatar business={biz} size="md" />
                            <span className={styles.rowMeta}>
                              <span className={styles.rowName}>{biz.name}</span>
                              <span className={styles.rowHint}>
                                {isSelected ? 'Active ledger' : 'Switch ledger'}
                              </span>
                            </span>
                          </span>
                          {isSelected ? (
                            <span className={styles.checkBadge} aria-hidden="true">
                              <Check size={14} strokeWidth={2} />
                            </span>
                          ) : null}
                        </button>

                        <div className={styles.rowActionGroup}>
                          <button
                            type="button"
                            className={styles.rowActionBtn}
                            onClick={() => handleOpenEdit(biz)}
                            aria-label={`Edit ${biz.name}`}
                            title="Edit name, color & logo"
                          >
                            <Pencil size={13} strokeWidth={1.6} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className={styles.rowDeleteBtn}
                            onClick={() => setMode({ type: 'delete', business: biz })}
                            aria-label={`Delete ${biz.name}`}
                            title={`Delete ${biz.name}`}
                          >
                            <Trash2 size={13} strokeWidth={1.6} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                className={styles.addToggleBtn}
                onClick={handleOpenAdd}
              >
                <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Add business</span>
              </button>
            </>
          ) : mode.type === 'delete' ? (
            <div className={styles.deleteConfirmCard}>
              <div className={styles.addFormHeader}>
                <Trash2 size={15} strokeWidth={1.6} aria-hidden="true" />
                <span>Delete {mode.business.name}?</span>
              </div>
              <p className={styles.deleteConfirmCopy}>
                This permanently removes <strong>{mode.business.name}</strong> along with its{' '}
                {deleteWalletCount} {deleteWalletCount === 1 ? 'wallet' : 'wallets'} and{' '}
                {deleteTxCount} {deleteTxCount === 1 ? 'log' : 'logs'}. Personal and your other
                businesses stay untouched.
              </p>
              <div className={styles.formActions}>
                <button
                  type="button"
                  className={styles.cancelBtn}
                  onClick={resetSheet}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className={styles.dangerSubmitBtn}
                  onClick={() => handleConfirmDelete(mode.business)}
                >
                  <Trash2 size={14} strokeWidth={1.6} aria-hidden="true" />
                  <span>Delete business</span>
                </button>
              </div>
            </div>
          ) : (
            <form className={styles.addForm} onSubmit={handleSubmitForm}>
              <div className={styles.addFormHeader}>
                <Building2 size={15} strokeWidth={1.6} aria-hidden="true" />
                <span>
                  {mode.type === 'edit' ? 'Edit business profile' : 'New business profile'}
                </span>
              </div>

              <div className={styles.field}>
                <span className={styles.fieldLabel}>Business logo (optional)</span>
                <div className={styles.logoRow}>
                  <BusinessAvatar
                    business={{
                      name: draftName.trim() || 'Business',
                      swatch: draftSwatch,
                      logoDataUrl: draftLogo,
                    }}
                    size="lg"
                  />
                  <div className={styles.logoBtns}>
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/*"
                      className={styles.hiddenInput}
                      onChange={handleLogoFileChange}
                      aria-label="Choose business logo"
                    />
                    <button
                      type="button"
                      className={styles.logoBtn}
                      onClick={() => logoInputRef.current?.click()}
                    >
                      <ImagePlus size={14} strokeWidth={1.6} aria-hidden="true" />
                      <span>{draftLogo ? 'Change logo' : 'Add logo'}</span>
                    </button>
                    {draftLogo ? (
                      <button
                        type="button"
                        className={styles.logoRemoveBtn}
                        onClick={() => setDraftLogo(undefined)}
                      >
                        <X size={13} strokeWidth={1.6} aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>

              <label className={styles.field}>
                <span className={styles.fieldLabel}>Business name</span>
                <input
                  type="text"
                  value={draftName}
                  onChange={(e) => {
                    setDraftName(e.target.value);
                    if (formError) setFormError('');
                  }}
                  placeholder="e.g. Studio North or Cafe Kiosk"
                  className={styles.input}
                  autoFocus
                  maxLength={48}
                />
              </label>

              <div className={styles.field}>
                <span className={styles.fieldLabel}>Badge accent</span>
                <div className={styles.swatches} role="radiogroup" aria-label="Business color">
                  {SWATCH_LIST.map((swatch) => {
                    const active = swatch === draftSwatch;
                    return (
                      <button
                        key={swatch}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        aria-label={swatch}
                        className={[styles.swatchChoice, active ? styles.swatchChoiceActive : '']
                          .filter(Boolean)
                          .join(' ')}
                        onClick={() => setDraftSwatch(swatch)}
                      >
                        <span
                          className={styles.swatchFill}
                          style={{ backgroundColor: SWATCH_VARS[swatch] }}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {formError ? <p className={styles.errorText}>{formError}</p> : null}

              <div className={styles.formActions}>
                <button
                  type="button"
                  className={styles.cancelBtn}
                  onClick={resetSheet}
                >
                  Back
                </button>
                <button
                  type="submit"
                  className={styles.submitBtn}
                  disabled={!draftName.trim()}
                >
                  {mode.type === 'edit' ? 'Save changes' : 'Create ledger'}
                </button>
              </div>
            </form>
          )}
        </div>
      </BottomSheet>
    </>
  );
}
