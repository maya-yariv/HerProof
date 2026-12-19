import { useState } from 'react';

function ChatIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-6.5A7.5 7.5 0 1 1 20 11.5Z" />
      <path d="M8 11h8M8 14h5" />
    </svg>
  );
}

export default function ChatFab() {
  const [notice, setNotice] = useState('');

  return (
    <div className="chat-widget" dir="rtl">
      {notice && <span className="chat-fab__notice" role="status">{notice}</span>}
      <button
        type="button"
        className="floating-control chat-fab"
        aria-label="צ׳אט — האפשרות תתווסף בהמשך"
        onClick={() => setNotice((current) => (current ? '' : 'אפשרות הצ׳אט תתווסף בהמשך.'))}
      >
        <ChatIcon />
      </button>
    </div>
  );
}
