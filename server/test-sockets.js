// Simulates two browser clients joining the same room and exercises
// presence, chat, and highlight sync. Run with: node test-sockets.js
const { io } = require('socket.io-client');

const ROOM_ID = process.argv[2] || 'ZGa7Rd-d';
const URL = 'http://localhost:4000';

const a = io(URL);
const b = io(URL);

let received = { presenceA: 0, presenceB: 0, chatB: false, highlightB: false };

a.on('connect', () => {
  a.emit('room:join', { roomId: ROOM_ID, clientId: 'client-A', displayName: 'Alice' }, (res) => {
    console.log('[A] join ack:', JSON.stringify(res));
  });
});

b.on('connect', () => {
  b.emit('room:join', { roomId: ROOM_ID, clientId: 'client-B', displayName: 'Bob' }, (res) => {
    console.log('[B] join ack:', JSON.stringify(res));

    // After B joins, send a chat message from A and confirm B receives it.
    setTimeout(() => {
      a.emit('chat:send', { roomId: ROOM_ID, clientId: 'client-A', displayName: 'Alice', color: '#7F77DD', body: 'hello from A' });
    }, 300);

    // Also test highlight sync
    setTimeout(() => {
      a.emit('highlight:add', {
        roomId: ROOM_ID,
        documentId: 1,
        page: 1,
        clientId: 'client-A',
        color: '#7F77DD',
        rects: [{ x: 0.1, y: 0.2, width: 0.3, height: 0.05 }],
        textSnippet: 'important part',
      });
    }, 600);
  });
});

a.on('presence:update', (data) => {
  received.presenceA++;
  console.log('[A] presence:update ->', data.members.map((m) => `${m.display_name}(${m.color})`).join(', '));
});

b.on('presence:update', (data) => {
  received.presenceB++;
  console.log('[B] presence:update ->', data.members.map((m) => `${m.display_name}(${m.color})`).join(', '));
});

b.on('chat:new', (data) => {
  received.chatB = true;
  console.log('[B] chat:new ->', JSON.stringify(data.message));
});

b.on('highlight:new', (data) => {
  received.highlightB = true;
  console.log('[B] highlight:new ->', JSON.stringify(data.highlight));
});

setTimeout(() => {
  console.log('\n--- RESULTS ---');
  console.log('Presence updates seen by A:', received.presenceA, '(expect >=1: A joins after B, so A sees combined list once)');
  console.log('Presence updates seen by B:', received.presenceB, '(expect >=2: B joins, then A joins)');
  console.log('B received chat from A:', received.chatB);
  console.log('B received highlight from A:', received.highlightB);
  const pass = received.presenceA >= 1 && received.presenceB >= 2 && received.chatB && received.highlightB;
  console.log(pass ? '\nPASS' : '\nFAIL');
  process.exit(pass ? 0 : 1);
}, 1500);
