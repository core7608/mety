import { useEffect, useRef, useState } from 'react';
import { socket } from '../lib/socket';

let ytApiPromise = null;
function loadYouTubeApi() {
  if (window.YT && window.YT.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise((resolve) => {
    const prevCb = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (prevCb) prevCb();
      resolve();
    };
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    document.body.appendChild(tag);
  });
  return ytApiPromise;
}

function extractVideoId(url) {
  const m = url.match(/(?:youtu\.be\/|v=|embed\/)([\w-]{11})/);
  return m ? m[1] : null;
}

export default function WatchParty({ roomId, self, initialUrl }) {
  const containerRef = useRef(null);
  const playerRef = useRef(null);
  const applyingRemote = useRef(false);
  const [urlInput, setUrlInput] = useState('');
  const [videoId, setVideoId] = useState(() => (initialUrl ? extractVideoId(initialUrl) : null));

  useEffect(() => {
    if (initialUrl) setVideoId(extractVideoId(initialUrl));
  }, [initialUrl]);

  useEffect(() => {
    if (!videoId) return;
    let cancelled = false;

    loadYouTubeApi().then(() => {
      if (cancelled || !containerRef.current) return;
      if (playerRef.current) {
        playerRef.current.loadVideoById(videoId);
        return;
      }
      playerRef.current = new window.YT.Player(containerRef.current, {
        videoId,
        width: '100%',
        height: '100%',
        events: {
          onStateChange: (e) => {
            if (applyingRemote.current) return; // don't re-broadcast a remote-applied change
            if (!self) return;
            const playing = e.data === window.YT.PlayerState.PLAYING;
            const paused = e.data === window.YT.PlayerState.PAUSED;
            if (playing || paused) {
              socket.emit('youtube:sync', {
                roomId,
                playing,
                seconds: playerRef.current.getCurrentTime(),
                clientId: self.client_id,
              });
            }
          },
        },
      });
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId]);

  // Apply remote play/pause/seek events.
  useEffect(() => {
    function onSync({ playing, seconds }) {
      const p = playerRef.current;
      if (!p || typeof p.getCurrentTime !== 'function') return;
      applyingRemote.current = true;
      const drift = Math.abs(p.getCurrentTime() - seconds);
      if (drift > 1) p.seekTo(seconds, true);
      if (playing) p.playVideo();
      else p.pauseVideo();
      setTimeout(() => {
        applyingRemote.current = false;
      }, 400);
    }
    function onLoaded({ url }) {
      setVideoId(extractVideoId(url));
    }
    socket.on('youtube:sync', onSync);
    socket.on('youtube:loaded', onLoaded);
    return () => {
      socket.off('youtube:sync', onSync);
      socket.off('youtube:loaded', onLoaded);
    };
  }, []);

  function loadUrl(e) {
    e.preventDefault();
    const id = extractVideoId(urlInput.trim());
    if (!id) {
      alert('رابط يوتيوب غير صالح');
      return;
    }
    socket.emit('youtube:load', { roomId, url: urlInput.trim(), clientId: self?.client_id });
    setUrlInput('');
  }

  return (
    <div style={styles.wrap}>
      <form onSubmit={loadUrl} style={styles.form}>
        <input
          className="input"
          style={{ flex: 1 }}
          placeholder="الصق رابط يوتيوب لمشاهدة جماعية"
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
        />
        <button className="btn" type="submit">تحميل</button>
      </form>
      <div style={styles.playerBox}>
        {videoId ? <div ref={containerRef} style={{ width: '100%', height: '100%' }} /> : <div style={styles.empty}>لا يوجد فيديو محمّل</div>}
      </div>
    </div>
  );
}

const styles = {
  wrap: { display: 'flex', flexDirection: 'column', gap: 10, height: '100%' },
  form: { display: 'flex', gap: 8 },
  playerBox: { flex: 1, background: '#000', borderRadius: 10, overflow: 'hidden', minHeight: 200 },
  empty: { color: 'var(--text-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', fontSize: 13 },
};
