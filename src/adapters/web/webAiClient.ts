import {
  buildLedgerContextPrompt,
  generateFlowReply,
  mapReactionToSuit,
  type ChatActionLink,
  type ChatBreakdownRow,
  type ChatMetricPill,
  type FlowChatMessage,
  type FlowReaction,
} from '../../core/flowAiEngine';
import type { FlowSnapshot, SuitId } from '../../core/types';

const GEMINI_KEY_STORAGE = 'flow:gemini-key';
const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';
const REQUEST_TIMEOUT_MS = 12_000;

const VALID_REACTIONS: ReadonlySet<FlowReaction> = new Set<FlowReaction>([
  'curious',
  'thinking',
  'happy',
  'analyst',
  'coach',
  'careful',
  'excited',
]);

export interface GeminiFlowReply {
  text: string;
  reaction: FlowReaction;
  tips: string[];
  suitId: SuitId;
  metrics?: ChatMetricPill[];
  breakdown?: ChatBreakdownRow[];
  actions?: ChatActionLink[];
  followUps?: string[];
  source: 'gemini' | 'local';
}

function hasLocalStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function getGeminiApiKey(): string {
  if (!hasLocalStorage()) return '';
  try {
    return (window.localStorage.getItem(GEMINI_KEY_STORAGE) ?? '').trim();
  } catch {
    return '';
  }
}

export function setGeminiApiKey(key: string): void {
  if (!hasLocalStorage()) return;
  try {
    const clean = key.trim();
    if (!clean) {
      window.localStorage.removeItem(GEMINI_KEY_STORAGE);
    } else {
      window.localStorage.setItem(GEMINI_KEY_STORAGE, clean);
    }
  } catch {
    // Ignore storage quota or restricted-mode errors safely.
  }
}

export function hasGeminiApiKey(): boolean {
  return getGeminiApiKey().length > 0;
}

function sanitizeLine(value: string): string {
  return value.replace(/!/g, '.').replace(/\.\.+/g, '.').trim();
}

function isValidReaction(value: unknown): value is FlowReaction {
  return typeof value === 'string' && VALID_REACTIONS.has(value as FlowReaction);
}

function toFallbackReply(localMessage: FlowChatMessage): GeminiFlowReply {
  const reaction: FlowReaction = localMessage.reaction ?? 'coach';
  return {
    text: localMessage.text,
    reaction,
    tips: localMessage.tips ?? [],
    suitId: localMessage.suitId ?? mapReactionToSuit(reaction),
    metrics: localMessage.metrics,
    breakdown: localMessage.breakdown,
    actions: localMessage.actions,
    followUps: localMessage.followUps,
    source: 'local',
  };
}

interface ParsedGeminiJson {
  text?: unknown;
  reaction?: unknown;
  tips?: unknown;
}

function parseGeminiResponseText(raw: string): ParsedGeminiJson | null {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  if (!cleaned) return null;

  try {
    const parsed = JSON.parse(cleaned) as ParsedGeminiJson;
    if (parsed && typeof parsed === 'object') {
      return parsed;
    }
    return null;
  } catch {
    // If Gemini returned plain text instead of JSON, still use it cleanly.
    return { text: cleaned };
  }
}

export async function askFlowWithGemini(
  snapshot: FlowSnapshot,
  userMessage: string,
  history: FlowChatMessage[] = [],
): Promise<GeminiFlowReply> {
  const localFallback = generateFlowReply(snapshot, userMessage, history);
  const apiKey = getGeminiApiKey();

  if (!apiKey || typeof fetch === 'undefined') {
    return toFallbackReply(localFallback);
  }

  const ledgerContext = buildLedgerContextPrompt(snapshot);
  const systemInstruction = [
    'You are Flow, a calm, friendly, zero-shame financial companion inside the FLOW personal and multi-business money app.',
    'Answer strictly using the live ledger snapshot provided below. Never invent transactions, wallets, balances, or businesses.',
    'Tone rules: warm, concise (2 to 4 clear sentences), concrete numeric examples in the user currency, zero emojis, zero exclamation marks.',
    'Respond ONLY with a valid JSON object matching: {"text": string, "reaction": "curious"|"thinking"|"happy"|"analyst"|"coach"|"careful"|"excited", "tips": string[]}.',
    'Include 1 to 3 crisp, actionable strings in "tips".',
    '',
    ledgerContext,
  ].join('\n');

  const recentTurns = history.slice(-6).map((msg) => ({
    role: msg.role === 'user' ? 'user' : 'model',
    parts: [{ text: msg.text }],
  }));

  const body = {
    systemInstruction: {
      parts: [{ text: systemInstruction }],
    },
    contents: [
      ...recentTurns,
      {
        role: 'user',
        parts: [{ text: userMessage.trim() }],
      },
    ],
    generationConfig: {
      temperature: 0.4,
      maxOutputTokens: 512,
      responseMimeType: 'application/json',
    },
  };

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller
    ? setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
    : null;

  try {
    const response = await fetch(GEMINI_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(body),
      signal: controller?.signal,
    });

    if (!response.ok) {
      return toFallbackReply(localFallback);
    }

    const payload = (await response.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };

    const rawText =
      payload.candidates?.[0]?.content?.parts
        ?.map((part) => part.text ?? '')
        .join('')
        .trim() ?? '';

    const parsed = parseGeminiResponseText(rawText);
    const text =
      typeof parsed?.text === 'string' ? sanitizeLine(parsed.text) : '';

    if (!text) {
      return toFallbackReply(localFallback);
    }

    const reaction: FlowReaction = isValidReaction(parsed?.reaction)
      ? parsed.reaction
      : (localFallback.reaction ?? 'coach');

    const tips = Array.isArray(parsed?.tips)
      ? parsed.tips
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .map(sanitizeLine)
          .slice(0, 3)
      : (localFallback.tips ?? []);

    return {
      text,
      reaction,
      tips,
      suitId: mapReactionToSuit(reaction),
      metrics: localFallback.metrics,
      breakdown: localFallback.breakdown,
      actions: localFallback.actions,
      followUps: localFallback.followUps,
      source: 'gemini',
    };
  } catch {
    return toFallbackReply(localFallback);
  } finally {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
    }
  }
}
