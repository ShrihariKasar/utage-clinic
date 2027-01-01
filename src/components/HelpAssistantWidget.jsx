import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Copy, HelpCircle, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import { generateAssistantReply, getPortalDisplayMeta } from '../utils/assistantEngine';
import { PORTAL_QUICK_PROMPTS } from '../data/assistantKnowledge';

function createWelcomeMessage(portalKey) {
  const meta = getPortalDisplayMeta(portalKey);
  return {
    id: `welcome-${portalKey}-${Date.now()}`,
    sender: 'assistant',
    title: meta.label,
    sections: [{ label: '', text: meta.greeting }],
    steps: [],
    note: '',
    followUps: (PORTAL_QUICK_PROMPTS[portalKey] || PORTAL_QUICK_PROMPTS.login).slice(0, 4),
  };
}

function formatMessagePlainText(msg) {
  const lines = [];
  if (msg.title) lines.push(msg.title);
  (msg.sections || []).forEach((s) => {
    lines.push(s.label ? `${s.label}: ${s.text}` : s.text);
  });
  (msg.steps || []).forEach((st, idx) => {
    lines.push(`${idx + 1}. ${st}`);
  });
  if (msg.note) lines.push(`Note: ${msg.note}`);
  return lines.join('\n');
}

export default function HelpAssistantWidget({ portalKey = 'login', role = 'guest' }) {
  const [open, setOpen] = useState(false);
  const [showHint, setShowHint] = useState(true);
  const [input, setInput] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [memory, setMemory] = useState({
    lastTopicId: null,
    usedMap: {},
    greetIdx: 0,
    thanksIdx: 0,
    fallbackIdx: 0,
  });
  const [messages, setMessages] = useState(() => [createWelcomeMessage(portalKey)]);
  const endRef = useRef(null);
  const inputRef = useRef(null);

  const meta = useMemo(() => getPortalDisplayMeta(portalKey), [portalKey]);

  // Hide the tiny "I'm here to help" pill after a few seconds to stay unobtrusive
  useEffect(() => {
    const timer = setTimeout(() => setShowHint(false), 6500);
    return () => clearTimeout(timer);
  }, [portalKey]);

  // Refresh welcome message when portal changes if user hasn't started chatting yet
  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].sender === 'assistant') {
        return [createWelcomeMessage(portalKey)];
      }
      return prev;
    });
  }, [portalKey]);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 120);
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    }
  }, [open, messages]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const sendQuery = (rawText) => {
    const text = String(rawText || input).trim();
    if (!text) return;

    const userMsg = {
      id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sender: 'user',
      text,
    };

    const result = generateAssistantReply({ query: text, portalKey, role, memory });
    setMemory(result.memory);

    if (result.reset) {
      setMessages([createWelcomeMessage(portalKey)]);
      setInput('');
      return;
    }

    const botMsg = {
      id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sender: 'assistant',
      ...result.reply,
    };

    setMessages((prev) => [...prev, userMsg, botMsg]);
    setInput('');
  };

  const handleReset = () => {
    setMemory({ lastTopicId: null, usedMap: {}, greetIdx: 0, thanksIdx: 0, fallbackIdx: 0 });
    setMessages([createWelcomeMessage(portalKey)]);
    setInput('');
  };

  const handleCopy = async (msg) => {
    try {
      await navigator.clipboard.writeText(formatMessagePlainText(msg));
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <>
      {/* Compact bottom-right trigger icon */}
      <div
        style={{
          position: 'fixed',
          right: 'max(14px, env(safe-area-inset-right))',
          bottom: 'max(14px, env(safe-area-inset-bottom))',
          zIndex: 9990,
          display: 'flex',
          alignItems: 'center',
          gap: '7px',
          pointerEvents: 'none',
        }}
      >
        <AnimatePresence>
          {!open && showHint && (
            <motion.button
              type="button"
              initial={{ opacity: 0, x: 8, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 8, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              onClick={() => {
                setOpen(true);
                setShowHint(false);
              }}
              style={{
                pointerEvents: 'auto',
                border: '1px solid #cbd5e1',
                background: 'rgba(255, 255, 255, 0.96)',
                color: '#1e293b',
                fontSize: '11.5px',
                fontWeight: 500,
                padding: '5px 10px',
                borderRadius: '999px',
                boxShadow: '0 6px 18px rgba(15, 23, 42, 0.14)',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              I&apos;m here to help
            </motion.button>
          )}
        </AnimatePresence>

        <motion.button
          type="button"
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.94 }}
          onClick={() => {
            setOpen((v) => !v);
            setShowHint(false);
          }}
          onMouseEnter={() => { if (!open) setShowHint(true); }}
          onMouseLeave={() => { if (!open) setShowHint(false); }}
          aria-label={open ? 'Close help assistant' : "I'm here to help"}
          title="I'm here to help"
          style={{
            pointerEvents: 'auto',
            width: '38px',
            height: '38px',
            borderRadius: '999px',
            border: '1px solid rgba(255, 255, 255, 0.28)',
            background: open
              ? '#1e293b'
              : 'linear-gradient(135deg, #1f2d52 0%, #0f4c5c 100%)',
            color: '#ffffff',
            display: 'grid',
            placeItems: 'center',
            cursor: 'pointer',
            boxShadow: '0 8px 22px rgba(15, 23, 42, 0.28)',
          }}
        >
          {open ? <X size={17} /> : <HelpCircle size={18} />}
        </motion.button>
      </div>

      {/* Assistant Panel */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            role="dialog"
            aria-label="KindleCare Help Assistant"
            style={{
              position: 'fixed',
              right: 'max(12px, env(safe-area-inset-right))',
              bottom: 'calc(max(14px, env(safe-area-inset-bottom)) + 48px)',
              width: 'min(370px, calc(100vw - 24px))',
              height: 'min(520px, calc(100dvh - 88px - env(safe-area-inset-top) - env(safe-area-inset-bottom)))',
              maxHeight: 'calc(100% - 76px)',
              background: '#ffffff',
              borderRadius: '14px',
              border: '1px solid #cbd5e1',
              boxShadow: '0 22px 54px rgba(15, 23, 42, 0.28)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              zIndex: 9991,
              boxSizing: 'border-box',
            }}
          >
            {/* Header */}
            <div
              style={{
                padding: '11px 14px',
                background: 'linear-gradient(90deg, #1f2d52 0%, #0f4c5c 100%)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                flexShrink: 0,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                <div
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '8px',
                    background: 'rgba(255, 255, 255, 0.14)',
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Sparkles size={14} color="#5eead4" />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '13px', fontWeight: 600, lineHeight: 1.2 }}>
                    KindleCare Assistant
                  </div>
                  <div style={{ fontSize: '10.5px', color: 'rgba(226, 232, 240, 0.85)', lineHeight: 1.2, marginTop: '1px' }}>
                    {meta.label}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                <button
                  type="button"
                  onClick={handleReset}
                  title="New conversation"
                  aria-label="Reset conversation"
                  style={{
                    width: '27px',
                    height: '27px',
                    borderRadius: '7px',
                    border: 'none',
                    background: 'rgba(255, 255, 255, 0.12)',
                    color: '#e2e8f0',
                    display: 'grid',
                    placeItems: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <RotateCcw size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  title="Close"
                  aria-label="Close assistant"
                  style={{
                    width: '27px',
                    height: '27px',
                    borderRadius: '7px',
                    border: 'none',
                    background: 'rgba(255, 255, 255, 0.12)',
                    color: '#ffffff',
                    display: 'grid',
                    placeItems: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            {/* Conversation body */}
            <div
              style={{
                flex: 1,
                minHeight: 0,
                overflowY: 'auto',
                WebkitOverflowScrolling: 'touch',
                overscrollBehavior: 'contain',
                padding: '12px',
                background: '#f8fafc',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              {messages.map((msg) =>
                msg.sender === 'user' ? (
                  <div
                    key={msg.id}
                    style={{
                      alignSelf: 'flex-end',
                      maxWidth: '85%',
                      background: '#1f2d52',
                      color: '#ffffff',
                      fontSize: '12.5px',
                      lineHeight: 1.45,
                      padding: '8px 11px',
                      borderRadius: '12px 12px 3px 12px',
                      wordBreak: 'break-word',
                    }}
                  >
                    {msg.text}
                  </div>
                ) : (
                  <div
                    key={msg.id}
                    style={{
                      alignSelf: 'flex-start',
                      width: '94%',
                      background: '#ffffff',
                      border: '1px solid #e2e8f0',
                      borderRadius: '12px 12px 12px 3px',
                      padding: '10px 12px',
                      display: 'grid',
                      gap: '7px',
                      color: '#1e293b',
                      fontSize: '12.5px',
                      lineHeight: 1.48,
                      boxSizing: 'border-box',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '6px' }}>
                      {msg.title ? (
                        <div style={{ fontSize: '12.5px', fontWeight: 600, color: '#0f4c5c' }}>
                          {msg.title}
                        </div>
                      ) : (
                        <span />
                      )}
                      {messages.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleCopy(msg)}
                          title="Copy answer"
                          aria-label="Copy answer"
                          style={{
                            border: 'none',
                            background: 'transparent',
                            color: '#94a3b8',
                            padding: '2px',
                            cursor: 'pointer',
                            display: 'grid',
                            placeItems: 'center',
                            flexShrink: 0,
                          }}
                        >
                          {copiedId === msg.id ? <Check size={12} color="#059669" /> : <Copy size={12} />}
                        </button>
                      )}
                    </div>

                    {(msg.sections || []).map((sec, idx) => (
                      <div key={idx} style={{ fontSize: '12.2px', color: '#334155', wordBreak: 'break-word' }}>
                        {sec.label && (
                          <span style={{ color: '#64748b', fontSize: '11.5px', marginRight: '5px' }}>
                            {sec.label}:
                          </span>
                        )}
                        <span>{sec.text}</span>
                      </div>
                    ))}

                    {Array.isArray(msg.steps) && msg.steps.length > 0 && (
                      <ol
                        style={{
                          margin: '2px 0 0',
                          paddingLeft: '17px',
                          display: 'grid',
                          gap: '4px',
                          fontSize: '12px',
                          color: '#334155',
                        }}
                      >
                        {msg.steps.map((step, idx) => (
                          <li key={idx} style={{ paddingLeft: '2px', wordBreak: 'break-word' }}>
                            {step}
                          </li>
                        ))}
                      </ol>
                    )}

                    {msg.note && (
                      <div
                        style={{
                          marginTop: '2px',
                          padding: '6px 9px',
                          borderRadius: '7px',
                          background: '#f1f5f9',
                          color: '#475569',
                          fontSize: '11.5px',
                          lineHeight: 1.4,
                        }}
                      >
                        Note: {msg.note}
                      </div>
                    )}

                    {Array.isArray(msg.followUps) && msg.followUps.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', paddingTop: '3px' }}>
                        {msg.followUps.map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => sendQuery(chip)}
                            style={{
                              border: '1px solid #cbd5e1',
                              background: '#f8fafc',
                              color: '#0f4c5c',
                              fontSize: '11px',
                              padding: '4px 8px',
                              borderRadius: '999px',
                              cursor: 'pointer',
                              textAlign: 'left',
                            }}
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )
              )}
              <div ref={endRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendQuery(input);
              }}
              style={{
                padding: '9px 10px',
                borderTop: '1px solid #e2e8f0',
                background: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                gap: '7px',
                flexShrink: 0,
              }}
            >
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask where, how, or what a term means..."
                style={{
                  flex: 1,
                  minWidth: 0,
                  height: '34px',
                  padding: '0 10px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '12.5px',
                  color: '#0f172a',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
              <button
                type="submit"
                disabled={!input.trim()}
                aria-label="Send question"
                style={{
                  width: '34px',
                  height: '34px',
                  borderRadius: '8px',
                  border: 'none',
                  background: input.trim() ? '#0f4c5c' : '#e2e8f0',
                  color: input.trim() ? '#ffffff' : '#94a3b8',
                  display: 'grid',
                  placeItems: 'center',
                  cursor: input.trim() ? 'pointer' : 'default',
                  flexShrink: 0,
                }}
              >
                <Send size={14} />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
