import { useEffect, useRef, useState } from 'react';
import { LANGUAGE_META, t } from '../lib/i18n.js';

function getWelcomeMessage(gender, locale) {
  if (locale === 'en') return 'Hi, I’m here with you. You can tell me what happened, ask how to use the site, or start with what’s on your mind. I can’t view images or files, but you can describe what you’d like to share. Your messages are sent to OpenAI to generate replies and stay in this chat while the page is open.';
  if (locale === 'ar') return gender === 'male' ? 'مرحبًا، أنا هنا معك. يمكنك إخباري بما حدث، أو السؤال عن استخدام الموقع، أو البدء بما يشغلك الآن. لا أستطيع رؤية الصور أو الملفات، لكن يمكنك وصف ما تريد مشاركته. تُرسل رسائلك إلى OpenAI لإنشاء الردود، وتبقى في هذه المحادثة ما دامت الصفحة مفتوحة.' : 'مرحبًا، أنا هنا معكِ. يمكنكِ إخباري بما حدث، أو السؤال عن استخدام الموقع، أو البدء بما يشغلك الآن. لا أستطيع رؤية الصور أو الملفات، لكن يمكنكِ وصف ما تريدين مشاركته. تُرسل رسائلك إلى OpenAI لإنشاء الردود، وتبقى في هذه المحادثة ما دامت الصفحة مفتوحة.';
  const shareWord = gender === 'male' ? 'תרצה' : 'תרצי';
  return `היי, אני כאן איתך. אפשר לספר לי מה קרה, לשאול על האתר, או להתחיל ממה שעובר עלייך עכשיו. מה יעזור לך?\nאני לא רואה תמונות או קבצים, אבל אפשר לתאר במילים מה ${shareWord} לשתף. ההודעות נשלחות ל־OpenAI כדי שאוכל לענות; הן נשארות בצ׳אט כל עוד העמוד פתוח.`;
}
function ChatIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-6.5A7.5 7.5 0 1 1 20 11.5Z" />
      <path d="M8 11h8M8 14h5" />
    </svg>
  );
}

export default function ChatFab({ gender = 'female', locale = 'he' }) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState('');
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const latestAssistantRef = useRef(null);

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !listRef.current) return;
    if (latestAssistantRef.current) {
      latestAssistantRef.current.scrollIntoView({ block: 'start', behavior: 'auto' });
    } else {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [isOpen, messages, isSending, error]);

  async function sendMessage(event) {
    event.preventDefault();
    const content = input.trim();
    if (!content || isSending) return;

    const nextMessages = [...messages, { role: 'user', content }];
    setMessages(nextMessages);
    setInput('');
    setError('');
    setIsSending(true);

    try {
      const contextMessages = nextMessages.slice(-20);
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: contextMessages, gender, locale }),
      });
      let data;
      try {
        data = await response.json();
      } catch {
        throw new Error(t(locale, 'chatNetworkError'));
      }
      if (!response.ok || typeof data.text !== 'string') {
        throw new Error(data.error || t(locale, 'chatRetryError'));
      }
      setMessages([...nextMessages, { role: 'assistant', content: data.text }]);
    } catch (sendError) {
      setError(sendError.message || t(locale, 'chatNetworkError'));
    } finally {
      setIsSending(false);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }

  function clearChat() {
    setMessages([]);
    setInput('');
    setError('');
  }

  function handleInputKeyDown(event) {
    const isMobile = navigator.userAgentData?.mobile ?? (
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
      || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    );
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && !isMobile && !isSending) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  return (
    <div className="chat-widget" dir={LANGUAGE_META[locale].dir}>
      {isOpen && (
        <section className="chat-panel" aria-label={t(locale, 'chatTitle')}>
          <header className="chat-panel__header">
            <div>
              <h2>{t(locale, 'chatTitle')}</h2>
              <p>{t(locale, 'chatSubtitle')}</p>
            </div>
            <div className="chat-panel__actions">
              <button type="button" className="chat-text-button" onClick={clearChat} disabled={isSending}>{t(locale, 'chatClear')}</button>
              <button type="button" className="chat-close-button" aria-label={t(locale, 'chatClose')} onClick={() => setIsOpen(false)}>×</button>
            </div>
          </header>
          <div className="chat-panel__messages" ref={listRef} aria-live="polite">
            <p className="chat-privacy-note">{getWelcomeMessage(gender, locale)}</p>
            {messages.map((message, index) => (
              <p
                key={`${index}-${message.role}`}
                ref={message.role === 'assistant' && index === messages.length - 1 ? latestAssistantRef : null}
                className={`chat-message chat-message--${message.role}`}
              >
                {message.content}
              </p>
            ))}
            {isSending && <p className="chat-message chat-message--assistant" role="status">{t(locale, 'chatLoading')}</p>}
            {error && <p className="chat-error" role="alert">{error}</p>}
          </div>
          <form className="chat-panel__form" onSubmit={sendMessage}>
            <label className="sr-only" htmlFor="chat-message-input">{t(locale, 'chatWrite')}</label>
            <textarea
              id="chat-message-input"
              ref={inputRef}
              rows="2"
              maxLength={2000}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder={t(locale, 'chatPlaceholder')}
            />
            <button className="chat-send-button" type="submit" aria-label={t(locale, 'chatSend')} title={t(locale, 'chatSend')} disabled={!input.trim() || isSending}>
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M4 12 20 4l-5.4 16-3.1-6.2L4 12Z" />
                <path d="m11.5 13.8 4.1-4.1" />
              </svg>
            </button>
          </form>
          <p className="chat-panel__hint">{t(locale, 'chatHint')}</p>
        </section>
      )}
      <button
        type="button"
        className="floating-control chat-fab"
        aria-label={t(locale, isOpen ? 'chatClose' : 'chatOpen')}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      >
        <ChatIcon />
      </button>
    </div>
  );
}
