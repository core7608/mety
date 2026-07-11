// server/db/colors.js
// A fixed, visually distinct palette. When a new member joins a room we pick
// the first color in this list not already taken by another *active* member
// of that room. Once assigned to a client_id in a room, the color is stored
// in room_members.color and never changes for that person in that room.

const PALETTE = [
  '#7F77DD', // purple (brand accent, so first joiner often gets it)
  '#4FD1C5', // teal
  '#F6AD55', // orange
  '#FC8181', // red/coral
  '#68D391', // green
  '#63B3ED', // blue
  '#F687B3', // pink
  '#D6BCFA', // lavender
  '#FBD38D', // gold
  '#81E6D9', // aqua
];

function assignColor(db, roomId) {
  const taken = db
    .prepare('SELECT color FROM room_members WHERE room_id = ?')
    .all(roomId)
    .map((r) => r.color);

  const free = PALETTE.find((c) => !taken.includes(c));
  if (free) return free;

  // Palette exhausted (11th+ member) — deterministically derive a color from
  // an incrementing index so it's still distinct-ish.
  const idx = taken.length;
  const hue = (idx * 47) % 360;
  return `hsl(${hue}, 65%, 60%)`;
}

module.exports = { assignColor, PALETTE };
