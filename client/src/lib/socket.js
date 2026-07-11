// src/lib/socket.js
// Single shared socket instance for the whole app.
import { io } from 'socket.io-client';

const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:4000';

export const socket = io(SERVER_URL, { autoConnect: true });

export const API_BASE = SERVER_URL;
