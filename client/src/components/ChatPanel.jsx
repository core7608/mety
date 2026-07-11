import { useEffect, useRef, useState } from 'react';

export default function ChatPanel({ chat, onSend, self }) {
  const [text, setText] = useState('');
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [chat]);

  function submit(e) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    onSend(trimmed);
    setText('');
  }

  return (
    <div className="glass-panel" style={styles.wrap}>
      <div style={styles.header}>المحادثة</div>
      <div ref={scrollRef} style={styles.messages}>
        {chat.length === 0 && <div style={styles.empty}>لا توجد رسائل بعد. ابدأ المحادثة!</div>}
        {chat.map((m) => (
          <div key={m.id} style={styles.msg}>
            <span className="avatar" style={{ background: m.color, width: 22, height: 22, fontSize: 10 }}>
              {m.display_name?.[0]?.toUpperCase()}
            </span>
            <div style={styles.msgBody}>
              <div style={styles.msgMeta}>
                <span style={{ color: m.color, fontWeight: 700, fontSize: 12 }}>{m.display_name}</span>
              </div>
              <div style={styles.msgText}>{m.body}</div>
            </div>
          </div>
        ))}
      </div>
      <form onSubmit={submit} style={styles.inputRow}>
        <input
          className="input"
          style={{ flex: 1 }}
          placeholder="اكتب رسالة..."
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button className="btn" type="submit">إرسال</button>
      </form>
    </div>
  );
}

const styles = {
  wrap: { display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 },
  header: { padding: '12px 16px', fontWeight: 700, fontSize: 14, borderBottom: '1px solid var(--panel-border)' },
  messages: { flex: 1, overflowY: 'auto', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 10 },
  empty: { color: 'var(--text-dim)', fontSize: 13, textAlign: 'center', marginTop: 20 },
  msg: { display: 'flex', gap: 8, alignItems: 'flex-start' },
  msgBody: { flex: 1 },
  msgMeta: { marginBottom: 2 },
  msgText: { fontSize: 14, lineHeight: 1.4, wordBreak: 'break-word' },
  inputRow: { display: 'flex', gap: 8, padding: 12, borderTop: '1px solid var(--panel-border)' },
};
