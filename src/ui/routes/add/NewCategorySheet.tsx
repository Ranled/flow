import { useEffect, useState, type FormEvent } from 'react';
import { SWATCH_LIST, SWATCH_VARS } from '../../../core/constants';
import type {
  Category,
  CategorySwatch,
  TransactionType,
  WorkspaceScope,
} from '../../../core/types';
import { useFlowStore } from '../../../state/useFlowStore';
import { BottomSheet } from '../../components/BottomSheet';
import { CategoryBadge } from '../../components/CategoryBadge';
import { CATEGORY_ICON_KEYS, CategoryIcon } from '../../components/iconRegistry';
import styles from './NewCategorySheet.module.css';

export interface NewCategorySheetProps {
  open: boolean;
  onClose: () => void;
  workspace: WorkspaceScope;
  businessName?: string;
  kind: TransactionType;
  onCreated: (category: Category) => void;
}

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

export function NewCategorySheet({
  open,
  onClose,
  workspace,
  businessName,
  kind,
  onCreated,
}: NewCategorySheetProps) {
  const addCategory = useFlowStore((s) => s.addCategory);

  const [name, setName] = useState('');
  const [swatch, setSwatch] = useState<CategorySwatch>('terracotta');
  const [icon, setIcon] = useState<string>(
    workspace === 'business' ? 'hard-hat' : 'tag',
  );
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setName('');
      setSwatch(workspace === 'business' ? 'slate' : 'terracotta');
      setIcon(
        kind === 'income'
          ? 'briefcase'
          : workspace === 'business'
            ? 'hard-hat'
            : 'tag',
      );
      setError('');
    }
  }, [open, workspace, kind]);

  const handleSubmit = (event?: FormEvent) => {
    event?.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Enter a category name');
      return;
    }

    const created = addCategory({
      name: trimmed,
      swatch,
      icon,
      kind,
      workspace,
      isCustom: true,
    });

    onCreated(created);
    onClose();
  };

  const scopeLabel =
    workspace === 'business'
      ? (businessName || 'Business ledger')
      : 'Personal ledger';
  const kindLabel = kind === 'income' ? 'Income' : 'Spend';

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="New category"
      subtitle={`${scopeLabel} · ${kindLabel}`}
      footer={
        <div className={styles.footerActions}>
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="button"
            className={styles.primaryBtn}
            onClick={() => handleSubmit()}
          >
            Create category
          </button>
        </div>
      }
    >
      <form className={styles.form} onSubmit={handleSubmit}>
        <div className={styles.previewRow}>
          <CategoryBadge icon={icon} swatch={swatch} size="md" />
          <div className={styles.previewMeta}>
            <span className={styles.previewName}>
              {name.trim() || 'Category preview'}
            </span>
            <span className={styles.previewScope}>
              {scopeLabel} · {kindLabel}
            </span>
          </div>
        </div>

        <div className={styles.field}>
          <label htmlFor="new-category-name" className={styles.label}>
            Category name
          </label>
          <input
            id="new-category-name"
            type="text"
            className={styles.input}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              if (error) setError('');
            }}
            placeholder={
              workspace === 'business'
                ? 'Permits, Equipment, Utilities'
                : 'Health, Gifts, Subscriptions'
            }
            maxLength={32}
            autoFocus
          />
          {error ? <span className={styles.errorText}>{error}</span> : null}
        </div>

        <div className={styles.field}>
          <span className={styles.label}>Color dot</span>
          <div className={styles.swatchGrid} role="radiogroup" aria-label="Category color">
            {SWATCH_LIST.map((item) => {
              const active = swatch === item;
              return (
                <button
                  key={item}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={SWATCH_LABELS[item]}
                  className={[
                    styles.swatchBtn,
                    active ? styles.swatchBtnActive : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => setSwatch(item)}
                >
                  <span
                    className={styles.swatchDot}
                    style={{ backgroundColor: SWATCH_VARS[item] }}
                  />
                </button>
              );
            })}
          </div>
        </div>

        <div className={styles.field}>
          <span className={styles.label}>Icon</span>
          <div className={styles.iconGrid} role="radiogroup" aria-label="Category icon">
            {CATEGORY_ICON_KEYS.map((key) => {
              const active = icon === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={key.replace(/-/g, ' ')}
                  className={[styles.iconBtn, active ? styles.iconBtnActive : '']
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => setIcon(key)}
                >
                  <CategoryIcon name={key} size={15} />
                </button>
              );
            })}
          </div>
        </div>
      </form>
    </BottomSheet>
  );
}
