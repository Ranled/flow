import type { FlowSnapshot, SuitId } from '../core/types';

export interface StorageAdapter {
  load(): Promise<FlowSnapshot | null>;
  save(snapshot: FlowSnapshot): Promise<void>;
  clear(): Promise<void>;
}

export interface ShareAdapter {
  exportNodeToPng(element: HTMLElement, filename: string): Promise<void>;
  downloadTextFile(content: string, filename: string, mimeType: string): void;
  copyText(text: string): Promise<boolean>;
}

export interface AppIconAdapter {
  setAppIcon(suitId: SuitId, imageUrl: string): void;
}

export interface HapticsAdapter {
  light(): void;
  medium(): void;
}
