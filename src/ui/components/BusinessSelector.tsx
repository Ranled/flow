import { useState, type FormEvent } from 'react';
import { Building2, Check, ChevronDown, Plus } from 'lucide-react';
import { SWATCH_LIST, SWATCH_VARS } from '../../core/constants';
import type { BusinessProfile, CategorySwatch } from '../../core/types';
import { useFlowStore } from '../../state/useFlowStore';
import { BottomSheet } from './BottomSheet';
import styles from './BusinessSelector.module.css';

export interface BusinessSelectorProps {
  compact?: boolean;
  fullWidth?: boolean;
  className?: string;
}

const FALLBACK_BUSINESS: BusinessProfile = {
  id: 'biz-siteworks',
  name: 'Site Works Co.',
  swatch: 'slate',
};

export function BusinessSelector({
  compact = false,
  fullWidth = false,
  className,
}: BusinessSelectorProps) {
  const activeWorkspace = useFlowStore((s) => s.snapshot.activeWorkspace);
  const rawBusinesses = useFlowStore((s) => s.snapshot.businesses);
  const activeBusinessId = useFlowStore((s) => s.snapshot.activeBusinessId);
  const setActiveBusiness = useFlowStore((s) => s.setActiveBusiness);
  const addBusiness = useFlowStore((s) => s.addBusiness);

  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSwatch, setNewSwatch] = useState<CategorySwatch>('slate');

  if (activeWorkspace !== 'business') {
    return null;
  }

  const businesses: BusinessProfile[] =
    Array.isArray(rawBusinesses) && rawBusinesses.length > 0
      ? rawBusinesses
      : [FALLBACK_BUSINESS];

  const activeBusiness =
    businesses.find((biz) => biz.id === activeBusinessId) ?? businesses[0];

  const handleSelect = (businessId: string) => {
    if (typeof setActiveBusiness === 'function') {
      setActiveBusiness(businessId);
    }
    setOpen(false);
    setAdding(false);
  };

  const handleCreate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    if (typeof addBusiness === 'function') {
      addBusiness(trimmed, newSwatch);
    }
    setNewName('');
    setNewSwatch('slate');
    setAdding(false);
    setOpen(false);
  };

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
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        title="Switch or add business"
      >
        <span className={styles.triggerLeft}>
          <span
            className={styles.swatchDot}
            style={{ backgroundColor: SWATCH_VARS[activeBusiness.swatch] ?? 'var(--business-rail)' }}
            aria-hidden="true"
          />
          <span className={styles.triggerName}>{activeBusiness.name}</span>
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
        onClose={() => {
          setOpen(false);
          setAdding(false);
        }}
        title="Business ledgers"
        subtitle="Each business keeps separate wallets, categories, and summaries."
      >
        <div className={styles.sheetContent}>
          <div className={styles.list} role="listbox" aria-label="Select business">
            {businesses.map((biz) => {
              const isSelected = biz.id === activeBusiness.id;
              return (
                <button
                  key={biz.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={[styles.row, isSelected ? styles.rowActive : '']
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => handleSelect(biz.id)}
                >
                  <span className={styles.rowLeft}>
                    <span
                      className={styles.rowIcon}
                      style={{
                        borderColor: isSelected
                          ? SWATCH_VARS[biz.swatch] ?? 'var(--business-rail)'
                          : undefined,
                      }}
                    >
                      <span
                        className={styles.rowDot}
                        style={{
                          backgroundColor: SWATCH_VARS[biz.swatch] ?? 'var(--business-rail)',
                        }}
                        aria-hidden="true"
                      />
                    </span>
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
              );
            })}
          </div>

          {!adding ? (
            <button
              type="button"
              className={styles.addToggleBtn}
              onClick={() => setAdding(true)}
            >
              <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Add business</span>
            </button>
          ) : (
            <form className={styles.addForm} onSubmit={handleCreate}>
              <div className={styles.addFormHeader}>
                <Building2 size={15} strokeWidth={1.6} aria-hidden="true" />
                <span>New business profile</span>
              </div>

              <label className={styles.field}>
                <span className={styles.fieldLabel}>Business name</span>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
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
                    const active = swatch === newSwatch;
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
                        onClick={() => setNewSwatch(swatch)}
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

              <div className={styles.formActions}>
                <button
                  type="button"
                  className={styles.cancelBtn}
                  onClick={() => {
                    setAdding(false);
                    setNewName('');
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.submitBtn}
                  disabled={!newName.trim()}
                >
                  Create ledger
                </button>
              </div>
            </form>
          )}
        </div>
      </BottomSheet>
    </>
  );
}
