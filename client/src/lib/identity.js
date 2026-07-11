// src/lib/identity.js
// Generates and persists a stable client identity in localStorage, so a
// person keeps the same identity (and therefore the same server-assigned
// color) across reloads and repeat visits.

function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function getClientId() {
  let id = localStorage.getItem('meety_client_id');
  if (!id) {
    id = uuid();
    localStorage.setItem('meety_client_id', id);
  }
  return id;
}

export function getDisplayName() {
  return localStorage.getItem('meety_display_name') || '';
}

export function setDisplayName(name) {
  localStorage.setItem('meety_display_name', name);
}

export function getTheme() {
  return localStorage.getItem('meety_theme') || 'dark';
}

export function setTheme(theme) {
  localStorage.setItem('meety_theme', theme);
}
