import { useEffect, useRef } from 'react';

const JITSI_DOMAIN = 'meet.jit.si';
let scriptLoadPromise = null;

function loadJitsiScript() {
  if (window.JitsiMeetExternalAPI) return Promise.resolve();
  if (scriptLoadPromise) return scriptLoadPromise;
  scriptLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `https://${JITSI_DOMAIN}/external_api.js`;
    script.async = true;
    script.onload = resolve;
    script.onerror = reject;
    document.body.appendChild(script);
  });
  return scriptLoadPromise;
}

// Namespace the Jitsi room name with the Meety room id so it can't collide
// with other public meet.jit.si rooms.
function jitsiRoomName(meetyRoomId) {
  return `meety-study-${meetyRoomId}`;
}

export default function VideoCall({ roomId, displayName }) {
  const containerRef = useRef(null);
  const apiRef = useRef(null);

  useEffect(() => {
    let disposed = false;

    loadJitsiScript().then(() => {
      if (disposed || !containerRef.current) return;

      const api = new window.JitsiMeetExternalAPI(JITSI_DOMAIN, {
        roomName: jitsiRoomName(roomId),
        parentNode: containerRef.current,
        width: '100%',
        height: '100%',
        userInfo: { displayName: displayName || 'ضيف' },
        configOverwrite: {
          startWithAudioMuted: false,
          startWithVideoMuted: false,
          prejoinPageEnabled: false,
          disableDeepLinking: true,
        },
        interfaceConfigOverwrite: {
          MOBILE_APP_PROMO: false,
          SHOW_JITSI_WATERMARK: false,
          TOOLBAR_BUTTONS: [
            'microphone', 'camera', 'desktop', 'fullscreen',
            'hangup', 'chat', 'settings', 'raisehand',
            'tileview', 'select-background', 'participants-pane',
          ],
        },
      });

      apiRef.current = api;
    });

    return () => {
      disposed = true;
      if (apiRef.current) {
        apiRef.current.dispose();
        apiRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />;
}
