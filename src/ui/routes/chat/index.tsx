import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUp,
  ArrowUpRight,
  Check,
  Cpu,
  Eye,
  EyeOff,
  Lightbulb,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  askFlowWithGemini,
  getGeminiApiKey,
  hasGeminiApiKey,
  setGeminiApiKey,
} from '../../../adapters/web/webAiClient';
import { webHaptics } from '../../../adapters/web/webHaptics';
import { SWATCH_VARS } from '../../../core/constants';
import { formatTimeShort } from '../../../core/dateUtils';
import {
  buildStarterWelcome,
  type ChatActionLink,
  type FlowChatMessage,
  type FlowReaction,
} from '../../../core/flowAiEngine';
import { getActiveBusiness } from '../../../core/ledger';
import { useFlowStore } from '../../../state/useFlowStore';
import { BottomSheet } from '../../components/BottomSheet';
import {
  FlowAnimatedStage,
  mapExpressionToReaction,
  mapReactionToExpression,
} from '../../mascot/FlowAnimatedStage';
import type { FlowExpression } from '../../mascot/FlowLiveCharacter';
import { FlowPortrait } from '../../mascot/FlowPortrait';
import styles from './ChatRoute.module.css';

const THINKING_BEAT_MS = 430;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

let userMsgSeq = 0;

function nextChatId(prefix: 'user' | 'flow'): string {
  userMsgSeq += 1;
  return `chat-${prefix}-${Date.now().toString(36)}-${userMsgSeq.toString(36)}`;
}

const ANGRY_QUERY_RE =
  /\b(overspen\w*|over[\s-]?budget|busted|blew\s+(my\s+)?budget|exceeded|angry|mad|furious|wasted|too\s+much\s+spend\w*|broke\s+the\s+guard|splurged)\b/i;
const SURPRISED_QUERY_RE =
  /\b(surpris\w*|whoa|wow|shock\w*|huge|massive|jackpot|windfall|million|100k|50k|20k|10k)\b/i;
const SAD_QUERY_RE =
  /\b(sad|broke|tight|struggl\w*|worr\w*|deficit|short\s+on|low\s+balance|can'?t\s+afford|stress\w*|red)\b/i;
const BIG_NUMBER_RE =
  /(?:₱|\$|€|¥)\s*([0-9]{2,3}(?:,[0-9]{3})+|[0-9]{5,})|\b([0-9]{2,3}(?:,[0-9]{3})+|[0-9]{5,})\b/;

function inferChatExpression(userText: string, reply: FlowChatMessage): FlowExpression {
  const combined = `${userText} ${reply.text}`;

  if (
    ANGRY_QUERY_RE.test(userText) ||
    /\b(over[\s-]?budget|exceeded|busted|overspent)\b/i.test(reply.text)
  ) {
    return 'angry';
  }

  if (
    SURPRISED_QUERY_RE.test(userText) ||
    BIG_NUMBER_RE.test(userText) ||
    (reply.reaction === 'excited' && BIG_NUMBER_RE.test(combined))
  ) {
    return 'surprised';
  }

  const hasNegativeMetric = reply.metrics?.some((m) => m.tone === 'negative') ?? false;
  if (SAD_QUERY_RE.test(userText) || reply.reaction === 'careful' || hasNegativeMetric) {
    return 'sad';
  }

  if (reply.reaction === 'thinking' || reply.reaction === 'analyst') {
    return 'thinking';
  }

  if (reply.reaction === 'happy' || reply.reaction === 'excited' || reply.reaction === 'coach') {
    return 'smile';
  }

  return mapReactionToExpression(reply.reaction ?? 'curious');
}

export function ChatRoute() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const snapshot = useFlowStore((s) => s.snapshot);
  const setWorkspace = useFlowStore((s) => s.setWorkspace);
  const setActiveBusiness = useFlowStore((s) => s.setActiveBusiness);
  const showToast = useFlowStore((s) => s.showToast);

  const activeWorkspace = snapshot.activeWorkspace;
  const privacyEnabled = snapshot.preferences.privacyEnabled;
  const activeBusiness = useMemo(() => getActiveBusiness(snapshot), [snapshot]);
  const scopeKey = `${activeWorkspace}:${activeWorkspace === 'business' ? activeBusiness.id : 'personal'}`;
  const topicParam = searchParams.get('topic')?.trim() || undefined;

  const [messages, setMessages] = useState<FlowChatMessage[]>(() => [
    buildStarterWelcome(snapshot, topicParam),
  ]);
  const [draft, setDraft] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [manualReaction, setManualReaction] = useState<FlowReaction | null>(null);
  const [manualExpression, setManualExpression] = useState<FlowExpression | null>(null);
  const [autoExpression, setAutoExpression] = useState<FlowExpression | null>(null);
  const [lastReplySource, setLastReplySource] = useState<'local' | 'gemini'>('local');

  // AI settings bottom sheet state
  const [aiSheetOpen, setAiSheetOpen] = useState(false);
  const [geminiEnabled, setGeminiEnabled] = useState<boolean>(() => hasGeminiApiKey());
  const [apiKeyDraft, setApiKeyDraft] = useState<string>(() => getGeminiApiKey());
  const [showKey, setShowKey] = useState(false);

  const requestSeqRef = useRef(0);
  const lastTopicRef = useRef<string | undefined>(topicParam);
  const lastScopeKeyRef = useRef<string>(scopeKey);
  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Re-seed if navigated with a new ?topic= param
  useEffect(() => {
    if (lastTopicRef.current !== topicParam) {
      lastTopicRef.current = topicParam;
      requestSeqRef.current += 1;
      setIsThinking(false);
      setManualReaction(null);
      setManualExpression(null);
      setAutoExpression(null);
      setMessages([buildStarterWelcome(snapshot, topicParam)]);
    }
  }, [topicParam, snapshot]);

  // If scope changes while still on the starter welcome only, refresh welcome for the new scope
  useEffect(() => {
    if (lastScopeKeyRef.current !== scopeKey) {
      lastScopeKeyRef.current = scopeKey;
      setMessages((prev) => {
        if (prev.length === 1 && prev[0]?.role === 'flow') {
          return [buildStarterWelcome(snapshot, topicParam)];
        }
        return prev;
      });
    }
  }, [scopeKey, snapshot, topicParam]);

  // Smooth scroll when new messages arrive or thinking starts
  const scrollToLatest = useCallback(() => {
    window.requestAnimationFrame(() => {
      threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    });
  }, []);

  useEffect(() => {
    if (messages.length > 1 || isThinking) {
      scrollToLatest();
    }
  }, [messages.length, isThinking, scrollToLatest]);

  // Cancel stale async promises on unmount
  useEffect(() => {
    return () => {
      requestSeqRef.current += 1;
    };
  }, []);

  const latestFlowMessage = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i]?.role === 'flow') {
        return messages[i];
      }
    }
    return null;
  }, [messages]);

  const isTyping = draft.trim().length > 0 && !isThinking;

  const activeStageReaction: FlowReaction = useMemo(() => {
    if (isThinking) return 'thinking';
    if (isTyping && !manualReaction) return 'curious';
    if (manualReaction) return manualReaction;
    return latestFlowMessage?.reaction ?? 'curious';
  }, [isThinking, isTyping, manualReaction, latestFlowMessage?.reaction]);

  const activeStageExpression: FlowExpression = useMemo(() => {
    if (isThinking) return 'thinking';
    if (isTyping && !manualExpression) return 'curious';
    if (manualExpression) return manualExpression;
    if (autoExpression) return autoExpression;
    return mapReactionToExpression(latestFlowMessage?.reaction ?? 'curious');
  }, [isThinking, isTyping, manualExpression, autoExpression, latestFlowMessage?.reaction]);

  const stageCaption = useMemo(() => {
    if (isThinking) {
      return geminiEnabled
        ? 'Consulting Gemini 2.5 Flash with your live ledger...'
        : 'Checking your live ledger and crunching the numbers...';
    }
    if (isTyping) {
      return 'Listening as you type. Press Enter or tap Send.';
    }
    if (manualExpression) {
      return undefined;
    }
    return lastReplySource === 'gemini'
      ? 'Live reply via Gemini 2.5 Flash on your ledger.'
      : 'Built-in Flow Financial Brain · instant & private.';
  }, [geminiEnabled, isThinking, isTyping, lastReplySource, manualExpression]);

  const sendQuestion = useCallback(
    async (rawText: string) => {
      const cleanText = rawText.trim();
      if (!cleanText || isThinking) return;

      const userMessage: FlowChatMessage = {
        id: nextChatId('user'),
        role: 'user',
        text: cleanText,
        timestamp: new Date().toISOString(),
      };

      const historySnapshot = messages;
      const reqId = requestSeqRef.current + 1;
      requestSeqRef.current = reqId;

      webHaptics.light();
      setDraft('');
      setManualReaction(null);
      setManualExpression(null);
      setMessages((prev) => [...prev, userMessage]);
      setIsThinking(true);

      try {
        const [reply] = await Promise.all([
          askFlowWithGemini(snapshot, cleanText, historySnapshot),
          sleep(THINKING_BEAT_MS),
        ]);

        if (requestSeqRef.current !== reqId) return;

        const flowMessage: FlowChatMessage = {
          id: nextChatId('flow'),
          role: 'flow',
          text: reply.text,
          timestamp: new Date().toISOString(),
          reaction: reply.reaction,
          suitId: reply.suitId,
          metrics: reply.metrics,
          breakdown: reply.breakdown,
          tips: reply.tips.length > 0 ? reply.tips : undefined,
          actions: reply.actions,
          followUps: reply.followUps,
        };

        setLastReplySource(reply.source);
        setAutoExpression(inferChatExpression(cleanText, flowMessage));
        setMessages((prev) => [...prev, flowMessage]);
        setIsThinking(false);
        webHaptics.light();
      } catch {
        if (requestSeqRef.current !== reqId) return;
        setIsThinking(false);
      }
    },
    [isThinking, messages, snapshot],
  );

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendQuestion(draft);
  };

  const handleReset = () => {
    webHaptics.light();
    requestSeqRef.current += 1;
    setIsThinking(false);
    setDraft('');
    setManualReaction(null);
    setManualExpression(null);
    setAutoExpression(null);
    setLastReplySource('local');

    if (topicParam) {
      lastTopicRef.current = undefined;
      setSearchParams({}, { replace: true });
    }
    setMessages([buildStarterWelcome(snapshot)]);
    showToast('Started a fresh conversation');
  };

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  const handleActionClick = (action: ChatActionLink) => {
    webHaptics.light();
    if (action.switchWorkspace) {
      setWorkspace(action.switchWorkspace);
    }
    if (action.switchBusinessId) {
      setActiveBusiness(action.switchBusinessId);
    }
    navigate(action.route);
  };

  const handleOpenAiSheet = () => {
    setApiKeyDraft(getGeminiApiKey());
    setGeminiEnabled(hasGeminiApiKey());
    setShowKey(false);
    setAiSheetOpen(true);
  };

  const handleSaveApiKey = () => {
    const trimmed = apiKeyDraft.trim();
    setGeminiApiKey(trimmed);
    const connected = trimmed.length > 0;
    setGeminiEnabled(connected);
    setAiSheetOpen(false);
    webHaptics.medium();
    showToast(
      connected
        ? 'Gemini 2.5 Flash connected for Talk with Flow'
        : 'Using Built-in Flow Financial Brain',
    );
  };

  const handleClearApiKey = () => {
    setGeminiApiKey('');
    setApiKeyDraft('');
    setGeminiEnabled(false);
    setLastReplySource('local');
    webHaptics.light();
    showToast('Switched back to Built-in Flow Brain');
  };

  const newestFlowIndex = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i]?.role === 'flow') return i;
    }
    return -1;
  }, [messages]);

  return (
    <div className={styles.page}>
      {/* Chat Header */}
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <button
            type="button"
            className={styles.backBtn}
            onClick={handleBack}
            aria-label="Go back"
          >
            <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>

          <div className={styles.titleGroup}>
            <h1 className={styles.title}>Talk with Flow</h1>
            <div className={styles.scopeRow}>
              <span
                className={styles.scopeDot}
                style={
                  activeWorkspace === 'business'
                    ? {
                        backgroundColor:
                          SWATCH_VARS[activeBusiness.swatch] ?? 'var(--business-rail)',
                      }
                    : undefined
                }
                aria-hidden="true"
              />
              <span className={styles.scopeSubtitle}>
                {activeWorkspace === 'business' ? activeBusiness.name : 'Personal'}
              </span>
            </div>
          </div>
        </div>

        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={handleReset}
            aria-label="Reset conversation"
            title="Reset conversation"
          >
            <RotateCcw size={15} strokeWidth={1.5} aria-hidden="true" />
          </button>

          <button
            type="button"
            className={[styles.aiBadgeBtn, geminiEnabled ? styles.aiBadgeLive : '']
              .filter(Boolean)
              .join(' ')}
            onClick={handleOpenAiSheet}
            aria-label="Open Flow AI engine settings"
            title="AI engine settings"
          >
            <span className={styles.aiStatusDot} aria-hidden="true" />
            <Sparkles size={13} strokeWidth={1.5} aria-hidden="true" />
            <span>{geminiEnabled ? 'Gemini' : 'AI'}</span>
          </button>
        </div>
      </header>

      <div className={styles.layoutGrid}>
        {/* Sticky / Compact Animated 3D Flow Reaction Stage */}
        <div
          className={[
            styles.stageSticky,
            activeWorkspace === 'business' ? styles.stageStickyBusiness : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <FlowAnimatedStage
            reaction={activeStageReaction}
            expression={activeStageExpression}
            isTyping={isTyping}
            caption={stageCaption}
            compact
            onReactionChange={(nextReaction) => setManualReaction(nextReaction)}
            onExpressionChange={(nextExpression) => {
              setManualExpression(nextExpression);
              setManualReaction(mapExpressionToReaction(nextExpression));
            }}
          />
        </div>

        {/* Conversation Thread + Sticky Bottom Composer */}
        <div className={styles.threadColumn}>
          <div className={styles.thread} role="log" aria-live="polite" aria-label="Chat messages">
            {messages.map((msg, index) => {
              if (msg.role === 'user') {
                return (
                  <div key={msg.id} className={styles.messageGroup}>
                    <div className={styles.userRow}>
                      <div className={styles.userBubble}>{msg.text}</div>
                      <span className={styles.msgMeta}>{formatTimeShort(msg.timestamp)}</span>
                    </div>
                  </div>
                );
              }

              const isNewestFlow = index === newestFlowIndex;
              const showFollowUps =
                isNewestFlow && msg.followUps && msg.followUps.length > 0 && !isThinking;

              return (
                <div key={msg.id} className={styles.messageGroup}>
                  <div className={styles.flowRow}>
                    <div className={styles.flowAvatarWrap}>
                      <FlowPortrait
                        suitId={msg.suitId ?? '3d-coach'}
                        size="xs"
                        shape="circle"
                        bordered={false}
                      />
                    </div>

                    <div className={styles.flowBody}>
                      <div className={styles.flowBubble}>
                        <p className={styles.flowText}>{msg.text}</p>

                        {/* Structured Metric Chips */}
                        {msg.metrics && msg.metrics.length > 0 ? (
                          <div className={styles.metricsGrid}>
                            {msg.metrics.map((metric) => {
                              const toneClass =
                                metric.tone === 'positive'
                                  ? styles.metric_positive
                                  : metric.tone === 'negative'
                                    ? styles.metric_negative
                                    : metric.tone === 'warning'
                                      ? styles.metric_warning
                                      : '';
                              return (
                                <div
                                  key={`${msg.id}-${metric.label}`}
                                  className={[styles.metricChip, toneClass]
                                    .filter(Boolean)
                                    .join(' ')}
                                >
                                  <span className={styles.metricLabel}>{metric.label}</span>
                                  <span
                                    className={[
                                      styles.metricValue,
                                      privacyEnabled ? styles.privacyBlur : '',
                                    ]
                                      .filter(Boolean)
                                      .join(' ')}
                                    aria-label={privacyEnabled ? 'Value hidden' : undefined}
                                  >
                                    {metric.value}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        ) : null}

                        {/* Structured Breakdown Share Bars */}
                        {msg.breakdown && msg.breakdown.length > 0 ? (
                          <div className={styles.breakdownList}>
                            {msg.breakdown.map((row) => {
                              const clamped = Math.max(0, Math.min(100, row.percent));
                              return (
                                <div key={`${msg.id}-${row.label}`} className={styles.breakdownRow}>
                                  <div className={styles.breakdownHead}>
                                    <span className={styles.breakdownLabel}>{row.label}</span>
                                    <span className={styles.breakdownRight}>
                                      <span
                                        className={[
                                          styles.breakdownValue,
                                          privacyEnabled ? styles.privacyBlur : '',
                                        ]
                                          .filter(Boolean)
                                          .join(' ')}
                                        aria-label={privacyEnabled ? 'Amount hidden' : undefined}
                                      >
                                        {row.value}
                                      </span>
                                      <span className={styles.breakdownPct}>{clamped}%</span>
                                    </span>
                                  </div>
                                  <div
                                    className={styles.breakdownTrack}
                                    role="progressbar"
                                    aria-valuenow={clamped}
                                    aria-valuemin={0}
                                    aria-valuemax={100}
                                    aria-label={`${row.label} share`}
                                  >
                                    <div
                                      className={styles.breakdownFill}
                                      style={{ transform: `scaleX(${clamped / 100})` }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ) : null}

                        {/* Calm Tip Cards */}
                        {msg.tips && msg.tips.length > 0 ? (
                          <div className={styles.tipsList}>
                            {msg.tips.map((tip, tipIdx) => (
                              <div key={`${msg.id}-tip-${tipIdx}`} className={styles.tipCard}>
                                <Lightbulb
                                  size={14}
                                  strokeWidth={1.5}
                                  className={styles.tipIcon}
                                  aria-hidden="true"
                                />
                                <span className={styles.tipText}>{tip}</span>
                              </div>
                            ))}
                          </div>
                        ) : null}

                        {/* 1-Tap Action Links */}
                        {msg.actions && msg.actions.length > 0 ? (
                          <div className={styles.actionsRow}>
                            {msg.actions.map((action) => (
                              <button
                                key={`${msg.id}-${action.label}-${action.route}`}
                                type="button"
                                className={styles.actionBtn}
                                onClick={() => handleActionClick(action)}
                              >
                                <span>{action.label}</span>
                                <ArrowUpRight size={13} strokeWidth={1.5} aria-hidden="true" />
                              </button>
                            ))}
                          </div>
                        ) : null}
                      </div>

                      <span className={styles.msgMeta}>{formatTimeShort(msg.timestamp)}</span>
                    </div>
                  </div>

                  {/* 1-Tap Follow-Up Question Pills under Newest Flow Message */}
                  {showFollowUps ? (
                    <div
                      className={styles.followUpsRow}
                      role="group"
                      aria-label="Suggested follow-up questions"
                    >
                      {msg.followUps!.map((question) => (
                        <button
                          key={`${msg.id}-q-${question}`}
                          type="button"
                          className={styles.followUpPill}
                          disabled={isThinking}
                          onClick={() => void sendQuestion(question)}
                        >
                          {question}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}

            {/* Live Thinking Bubble */}
            {isThinking ? (
              <div className={styles.messageGroup}>
                <div className={styles.flowRow}>
                  <div className={styles.flowAvatarWrap}>
                    <FlowPortrait
                      suitId="3d-focused"
                      size="xs"
                      shape="circle"
                      bordered={false}
                    />
                  </div>
                  <div className={styles.thinkingBubble} aria-label="Flow is thinking">
                    <span className={styles.thinkingLabel}>Flow is thinking</span>
                    <span className={styles.thinkingDots} aria-hidden="true">
                      <span className={styles.thinkingDot} />
                      <span className={styles.thinkingDot} />
                      <span className={styles.thinkingDot} />
                    </span>
                  </div>
                </div>
              </div>
            ) : null}

            <div ref={threadEndRef} className={styles.threadEnd} />
          </div>

          {/* Sticky Bottom Composer */}
          <div className={styles.composerDock}>
            <form className={styles.composerForm} onSubmit={handleSubmit}>
              <input
                ref={inputRef}
                type="text"
                className={styles.composerInput}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Ask about stats, shops, tips..."
                aria-label="Ask Flow a question"
                autoComplete="off"
              />
              <button
                type="submit"
                className={styles.sendBtn}
                disabled={isThinking || draft.trim().length === 0}
                aria-label="Send message"
              >
                <ArrowUp size={17} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* AI Engine BottomSheet */}
      <BottomSheet
        open={aiSheetOpen}
        onClose={() => setAiSheetOpen(false)}
        title="Flow AI Engine"
        subtitle="Instant on-device ledger analysis with optional Gemini 2.5 Flash"
        footer={
          <div className={styles.sheetFooterRow}>
            {geminiEnabled ? (
              <button
                type="button"
                className={styles.sheetSecondaryBtn}
                onClick={handleClearApiKey}
              >
                Disconnect
              </button>
            ) : null}
            <button
              type="button"
              className={styles.sheetPrimaryBtn}
              onClick={handleSaveApiKey}
            >
              <Check size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>{apiKeyDraft.trim() ? 'Save Gemini key' : 'Use Built-in Brain'}</span>
            </button>
          </div>
        }
      >
        <div className={styles.sheetStack}>
          <div className={styles.engineCard}>
            <div className={styles.engineHead}>
              <span className={styles.engineTitleRow}>
                <Cpu size={15} strokeWidth={1.5} aria-hidden="true" />
                <span>Built-in Flow Financial Brain</span>
              </span>
              <span className={styles.engineActivePill}>Active · instant &amp; private</span>
            </div>
            <p className={styles.engineDesc}>
              Computes live Personal and Business statistics, affordability checks, category deep
              dives, and custom summaries right inside your browser with zero external calls.
            </p>
          </div>

          <div className={styles.engineCard}>
            <div className={styles.engineHead}>
              <span className={styles.engineTitleRow}>
                <Sparkles size={15} strokeWidth={1.5} aria-hidden="true" />
                <span>Gemini 2.5 Flash</span>
              </span>
              <span
                className={
                  geminiEnabled ? styles.engineActivePill : styles.engineOptionalPill
                }
              >
                {geminiEnabled ? 'Connected' : 'Optional'}
              </span>
            </div>
            <p className={styles.engineDesc}>
              Add your own Google Gemini API key to generate live conversational replies grounded
              in your ledger snapshot. Falls back cleanly to the Built-in Brain if offline.
            </p>

            <div className={styles.keyFieldGroup}>
              <label htmlFor="flow-gemini-api-key" className={styles.keyLabel}>
                Gemini API Key
              </label>
              <div className={styles.keyInputRow}>
                <input
                  id="flow-gemini-api-key"
                  type={showKey ? 'text' : 'password'}
                  className={styles.keyInput}
                  value={apiKeyDraft}
                  onChange={(event) => setApiKeyDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      handleSaveApiKey();
                    }
                  }}
                  placeholder="Paste AIza... key (optional)"
                  autoComplete="off"
                  spellCheck={false}
                />
                <button
                  type="button"
                  className={styles.keyEyeBtn}
                  onClick={() => setShowKey((prev) => !prev)}
                  aria-label={showKey ? 'Hide API key' : 'Show API key'}
                >
                  {showKey ? (
                    <EyeOff size={15} strokeWidth={1.5} aria-hidden="true" />
                  ) : (
                    <Eye size={15} strokeWidth={1.5} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
