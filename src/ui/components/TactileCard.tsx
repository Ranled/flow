import type { HTMLAttributes, ReactNode } from 'react';
import styles from './TactileCard.module.css';

export interface TactileCardProps extends HTMLAttributes<HTMLDivElement> {
  padding?: 'default' | 'compact' | 'none';
  as?: 'div' | 'section' | 'article';
  interactive?: boolean;
  raised?: boolean;
  children: ReactNode;
}

export function TactileCard({
  padding = 'default',
  as = 'div',
  interactive = false,
  raised = false,
  className,
  children,
  ...rest
}: TactileCardProps) {
  const Tag = as;
  const padClass =
    padding === 'compact'
      ? styles.padCompact
      : padding === 'none'
        ? styles.padNone
        : styles.padDefault;

  const classes = [
    styles.card,
    padClass,
    raised ? styles.raised : '',
    interactive ? styles.interactive : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Tag className={classes} {...rest}>
      {children}
    </Tag>
  );
}
