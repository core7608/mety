export default function PresenceBar({ members, self }) {
  return (
    <div style={styles.wrap}>
      {members.map((m) => (
        <div key={m.client_id} style={styles.item} title={m.display_name}>
          <span
            className="avatar"
            style={{ background: m.color, outline: m.client_id === self?.client_id ? '2px solid var(--accent)' : 'none', outlineOffset: 2 }}
          >
            {m.display_name?.[0]?.toUpperCase() || '?'}
          </span>
          <span style={styles.name}>{m.display_name}</span>
        </div>
      ))}
    </div>
  );
}

const styles = {
  wrap: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  item: { display: 'flex', alignItems: 'center', gap: 6 },
  name: { fontSize: 13, color: 'var(--text-dim)' },
};
