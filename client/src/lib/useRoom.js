// src/lib/useRoom.js
// Central state hook for a room page: handles the initial REST rehydration,
// the socket join handshake, and live presence/chat/document/highlight events.
import { useEffect, useRef, useState, useCallback } from 'react';
import { socket, API_BASE } from './socket';
import { getClientId, getDisplayName, setDisplayName as persistName } from './identity';

export function useRoom(roomId) {
  const [self, setSelf] = useState(null); // { client_id, display_name, color }
  const [members, setMembers] = useState([]);
  const [chat, setChat] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [connected, setConnected] = useState(socket.connected);
  const [ready, setReady] = useState(false);
  const clientId = useRef(getClientId());

  const joinRoom = useCallback(
    (displayName) => {
      const name = displayName || getDisplayName() || `ضيف-${clientId.current.slice(0, 4)}`;
      persistName(name);
      socket.emit('room:join', { roomId, clientId: clientId.current, displayName: name }, (res) => {
        if (res) {
          setSelf(res.self);
          setMembers(res.members);
        }
      });
    },
    [roomId]
  );

  useEffect(() => {
    let cancelled = false;

    // Rehydrate from REST first, so reload always shows correct history immediately.
    fetch(`${API_BASE}/api/rooms/${roomId}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        setMembers(data.members || []);
        setChat(data.chat || []);
        setDocuments(data.documents || []);
        setReady(true);
      });

    function onConnect() {
      setConnected(true);
      joinRoom();
    }
    function onDisconnect() {
      setConnected(false);
    }
    function onPresence(data) {
      setMembers(data.members);
    }
    function onChat(data) {
      setChat((prev) => [...prev, data.message]);
    }
    function onDocument(data) {
      setDocuments((prev) => [...prev, data.document]);
    }

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('presence:update', onPresence);
    socket.on('chat:new', onChat);
    socket.on('document:new', onDocument);

    if (socket.connected) joinRoom();

    return () => {
      cancelled = true;
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('presence:update', onPresence);
      socket.off('chat:new', onChat);
      socket.off('document:new', onDocument);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  const sendChat = useCallback(
    (body) => {
      if (!self) return;
      socket.emit('chat:send', {
        roomId,
        clientId: clientId.current,
        displayName: self.display_name,
        color: self.color,
        body,
      });
    },
    [roomId, self]
  );

  return {
    self,
    members,
    chat,
    documents,
    connected,
    ready,
    clientId: clientId.current,
    sendChat,
    joinRoom,
  };
}
