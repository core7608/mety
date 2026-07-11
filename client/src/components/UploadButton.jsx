import { useRef, useState } from 'react';
import { API_BASE } from '../lib/socket';

export default function UploadButton({ roomId, clientId }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  async function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('clientId', clientId);
      const res = await fetch(`${API_BASE}/api/upload/${roomId}`, { method: 'POST', body: formData });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'فشل رفع الملف');
      }
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  return (
    <>
      <input ref={inputRef} type="file" accept="application/pdf" style={{ display: 'none' }} onChange={handleFile} />
      <button className="btn-ghost" style={{ padding: '8px 14px', fontSize: 13 }} onClick={() => inputRef.current?.click()} disabled={uploading}>
        {uploading ? 'جارٍ الرفع...' : '+ رفع PDF'}
      </button>
    </>
  );
}
