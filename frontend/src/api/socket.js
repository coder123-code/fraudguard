import { io } from "socket.io-client";
import { API_URL } from "./client";

let socket = null;

export function connectSocket(token) {
  if (socket) socket.disconnect();
  socket = io(API_URL, { auth: { token }, transports: ["websocket", "polling"], reconnection: true });
  return socket;
}

export function disconnectSocket() {
  if (socket) socket.disconnect();
  socket = null;
}

export const getSocket = () => socket;
