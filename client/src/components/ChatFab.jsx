import { useEffect, useRef, useState } from 'react';

function getWelcomeMessage(gender) {
  const shareWord = gender === 'male' ? 'תרצה' : 'תרצי';
  return `היי, אני כאן איתך. אפשר לספר לי מה קרה, לשאול על האתר, או פשוט להתחיל ממה שעובר עלייך עכשיו. מה יעזור לך?\nאני לא רואה תמונות או קבצים, אבל אפשר לתאר לי במילים מה ${shareWord} לשתף. ההודעות שלך נשלחות ל־OpenAI כדי שאוכל לענות לך; הן נשארות בצ׳אט הזה כל עוד העמוד פתוח.`;
}

function ChatIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-6.5A7.5 7.5 0 1 1 20 11.5Z" />
      <path d="M8 11h8M8 14h5" />
    </svg>
  );
}

export default function ChatFab({ gender = 'female' }) {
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
        body: JSON.stringify({ messages: contextMessages, gender }),
      });
      let data;
      try {
        data = await response.json();
      } catch {
        throw new Error('לא התקבלה תשובה מהשרת. צריך לוודא ששרת HerProof פועל ולנסות שוב.');
      }
      if (!response.ok || typeof data.text !== 'string') {
        throw new Error(data.error || 'לא הצלחנו לקבל תשובה כרגע. כדאי לנסות שוב בעוד רגע.');
      }
      setMessages([...nextMessages, { role: 'assistant', content: data.text }]);
    } catch (sendError) {
      setError(sendError.message || 'לא הצלחנו להתחבר כרגע. כדאי לבדוק את החיבור ולנסות שוב.');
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
    const isMobile = window.matchMedia('(max-width: 600px), (pointer: coarse)').matches;
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && !isMobile && !isSending) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  return (
    <div className="chat-widget" dir="rtl">
      {isOpen && (
        <section className="chat-panel" aria-label="צ׳אט HerProof">
          <header className="chat-panel__header">
            <div>
              <h2>צ׳אט HerProof</h2>
              <p>תמיכה ומידע על השימוש באתר</p>
            </div>
            <div className="chat-panel__actions">
              <button type="button" className="chat-text-button" onClick={clearChat} disabled={isSending}>ניקוי צ׳אט</button>
              <button type="button" className="chat-close-button" aria-label="סגירת הצ׳אט" onClick={() => setIsOpen(false)}>×</button>
            </div>
          </header>
          <div className="chat-panel__messages" ref={listRef} aria-live="polite">
            <p className="chat-privacy-note">{getWelcomeMessage(gender)}</p>
            {messages.map((message, index) => (
              <p
                key={`${index}-${message.role}`}
                ref={message.role === 'assistant' && index === messages.length - 1 ? latestAssistantRef : null}
                className={`chat-message chat-message--${message.role}`}
              >
                {message.content}
              </p>
            ))}
            {isSending && <p className="chat-message chat-message--assistant" role="status">{gender === 'male' ? 'מכין' : 'מכינה'} תשובה…</p>}
            {error && <p className="chat-error" role="alert">{error}</p>}
          </div>
          <form className="chat-panel__form" onSubmit={sendMessage}>
            <label className="sr-only" htmlFor="chat-message-input">כתיבת הודעה</label>
            <textarea
              id="chat-message-input"
              ref={inputRef}
              rows="2"
              maxLength={2000}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder="כתבי הודעה…"
            />
            <button className="chat-send-button" type="submit" aria-label="שליחת הודעה" title="שליחת הודעה" disabled={!input.trim() || isSending}>
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M4 12 20 4l-5.4 16-3.1-6.2L4 12Z" />
                <path d="m11.5 13.8 4.1-4.1" />
              </svg>
            </button>
          </form>
          <p className="chat-panel__hint">טקסט בלבד, עד 2,000 תווים להודעה. אין לצרף תמונות או פרטים מזהים.</p>
        </section>
      )}
      <button
        type="button"
        className="floating-control chat-fab"
        aria-label={isOpen ? 'סגירת הצ׳אט' : 'פתיחת הצ׳אט'}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      >
        <ChatIcon />
      </button>
    </div>
  );
}
