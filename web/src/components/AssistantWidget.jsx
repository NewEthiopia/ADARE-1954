import React, { useEffect, useRef, useState } from 'react';
import { post } from '../lib/api.js';

const welcome = {
  from: 'bot',
  text: 'Hello, I’m Adare AI. I can help you find hospital services and share general health information. How can I help today?',
};

const suggestions = [
  { icon: '↗', label: 'Plan a hospital visit', question: 'How can I prepare for an appointment?' },
  { icon: '✚', label: 'Explore hospital services', question: 'What services does the hospital offer?' },
  { icon: '♡', label: 'Find urgent care', question: 'When should I seek urgent care?' },
];

export default function AssistantWidget() {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState([welcome]);
  const [provider, setProvider] = useState('');
  const [notice, setNotice] = useState('');
  const inputRef = useRef(null);
  const messagesRef = useRef(null);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    const textarea = inputRef.current;
    if (!textarea) return;
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 108)}px`;
  }, [message, open]);

  useEffect(() => {
    if (!open) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [open]);

  useEffect(() => {
    messagesRef.current?.scrollTo({ top: messagesRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, busy, open]);

  const sendMessage = async (value) => {
    const text = value.trim();
    if (!text || busy) return;
    const history = messages.slice(1).slice(-10).map(item => ({
      role: item.from === 'user' ? 'user' : 'model',
      text: item.text,
    }));
    setMessage('');
    setMessages(items => [...items, { from: 'user', text }]);
    setNotice('');
    setBusy(true);
    try {
      const data = await post('/assistant/chat', { message: text, history });
      if (typeof data.reply !== 'string' || !data.reply.trim()) {
        throw new Error('The assistant returned an empty response.');
      }
      setProvider(data.provider || '');
      setNotice(data.notice || '');
      setMessages(items => [...items, { from: 'bot', text: data.reply, links: data.links }]);
    } catch (error) {
      setNotice(error.message || 'The assistant could not connect. Please try again.');
      setMessages(items => [...items, { from: 'bot', text: 'I could not get a response just now. Please try again, or call 046 221 1661 for hospital information.' }]);
    }
    finally { setBusy(false); }
  };
  const send = (event) => {
    event.preventDefault();
    sendMessage(message);
  };
  const clearChat = () => {
    setMessages([welcome]);
    setMessage('');
    setProvider('');
    setNotice('');
  };
  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  };
  return <>
    <button className="assistant-launcher" aria-label={open ? 'Close Adare assistant' : 'Open Adare assistant'} aria-expanded={open} aria-controls="assistant-panel" onClick={() => setOpen(value => !value)}>
      <span className="assistant-launcher-icon" aria-hidden="true"><img src="/logo-192.webp" alt="" width="42" height="42" /></span>
      <span className="assistant-launcher-label"><strong>Ask Adare AI</strong><small>Hospital information, anytime</small></span>
    </button>
    {open && <section className="assistant-panel" id="assistant-panel" role="dialog" aria-modal="false" aria-labelledby="assistant-title">
      <header className="assistant-header">
        <div className="assistant-avatar" aria-hidden="true"><img src="/logo-192.webp" alt="" width="46" height="46" /><i>+</i></div>
        <div className="assistant-heading">
          <strong id="assistant-title">Adare AI</strong>
          <span>Adare General Hospital · {provider === 'gemini' ? 'AI-powered guide' : 'Hospital information guide'}</span>
        </div>
        <button className="assistant-header-action" type="button" aria-label="Start a new conversation" title="Start a new conversation" disabled={busy} onClick={clearChat}>↺</button>
        <button className="assistant-close" type="button" aria-label="Close assistant" onClick={() => setOpen(false)}>×</button>
      </header>
      <div className="assistant-safety"><span aria-hidden="true">ⓘ</span><span>General information only—not a clinician or emergency service. Please don’t share personal health details.</span></div>
      <div className="assistant-messages" ref={messagesRef} aria-live="polite" aria-relevant="additions text">
        {messages.map((item, index) => <div className={`assistant-message ${item.from}`} key={index}>
          {item.from === 'bot' && <span className="assistant-message-avatar" aria-hidden="true"><img src="/logo-192.webp" alt="" width="29" height="29" /></span>}
          <div className="assistant-message-content">
            {item.from === 'bot' && <span className="assistant-message-author">Adare AI</span>}
            <p>{item.text}</p>
            {item.links?.map(link => <a href={link.href} key={link.href}>{link.label} <span aria-hidden="true">→</span></a>)}
          </div>
        </div>)}
        {messages.length === 1 && <div className="assistant-suggestions" aria-label="Suggested questions">
          <span className="assistant-suggestions-title">Popular topics</span>
          {suggestions.map(suggestion => <button key={suggestion.question} type="button" disabled={busy} onClick={() => sendMessage(suggestion.question)}>
            <i aria-hidden="true">{suggestion.icon}</i><span>{suggestion.label}</span><b aria-hidden="true">→</b>
          </button>)}
        </div>}
        {busy && <div className="assistant-message bot" role="status"><span className="assistant-message-avatar" aria-hidden="true"><img src="/logo-192.webp" alt="" width="29" height="29" /></span><div className="assistant-message-content assistant-typing"><i /><i /><i /><span className="sr-only">Adare AI is preparing a reply</span></div></div>}
      </div>
      {notice && <p className="assistant-notice" role="status">{notice}</p>}
      <form className="assistant-compose" onSubmit={send}>
        <textarea ref={inputRef} aria-label="Ask Adare AI" placeholder="Ask about hospital services…" value={message} onChange={event => setMessage(event.target.value)} onKeyDown={handleKeyDown} maxLength={1200} rows={1} />
        <button type="submit" aria-label="Send message" disabled={busy || !message.trim()}>{busy ? <span className="assistant-send-loading" aria-hidden="true">…</span> : <span aria-hidden="true">↑</span>}</button>
      </form>
      <p className="assistant-disclaimer">{provider === 'gemini' ? 'AI can make mistakes. Not diagnosis or treatment. Messages may be processed by Google Gemini.' : 'For personal medical concerns, contact a qualified healthcare professional. If this may be an emergency, call 046 221 1661 or visit Emergency & Trauma.'}</p>
    </section>}
  </>;
}
