import type { Server } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { verifyToken } from './auth.ts';
import { getDb } from './db.ts';

interface ClientMeta {
  ws: WebSocket;
  userId?: string;
  userName?: string;
  role?: string;
  eventId?: string;
}

let clients: ClientMeta[] = [];

export function initWebSocketServer(server: Server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const meta: ClientMeta = { ws };
    clients.push(meta);

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string;
          token?: string;
          eventId?: string;
        };
        if (msg.type === 'auth' && typeof msg.token === 'string') {
          const payload = verifyToken(msg.token);
          if (payload) {
            meta.userId = payload.sub;
            meta.userName = payload.name;
            meta.role = payload.role;
            ws.send(JSON.stringify({ type: 'auth:ok', userId: payload.sub }));
          } else {
            ws.send(JSON.stringify({ type: 'auth:error' }));
          }
        } else if (msg.type === 'subscribe') {
          if (!meta.userId) return;
          if (msg.eventId && typeof msg.eventId === 'string') {
            const db = getDb();
            const event = db.events.find((e) => e.id === msg.eventId);
            if (event && (event.ownerId === meta.userId || meta.role === 'admin')) {
              meta.eventId = msg.eventId;
              broadcastPresence(msg.eventId);
            }
          } else {
            meta.eventId = undefined;
          }
        } else if (msg.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong' }));
        }
      } catch {
        // Ignore malformed packets
      }
    });

    ws.on('close', () => {
      const prevEventId = meta.eventId;
      clients = clients.filter((c) => c.ws !== ws);
      if (prevEventId) broadcastPresence(prevEventId);
    });
  });

  return wss;
}

function broadcastPresence(eventId: string) {
  const active = clients
    .filter((c) => c.eventId === eventId && c.userName && c.ws.readyState === WebSocket.OPEN)
    .map((c) => ({ userId: c.userId, name: c.userName }));

  const unique = Array.from(new Map(active.map((u) => [u.userId, u])).values());
  const payload = JSON.stringify({ type: 'presence:update', eventId, members: unique });
  for (const c of clients) {
    if (c.eventId === eventId && c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(payload);
    }
  }
}

export function broadcastToEvent(
  eventId: string,
  ownerId: string,
  type: string,
  data: Record<string, unknown>
) {
  const payload = JSON.stringify({ type, eventId, data, ts: new Date().toISOString() });
  for (const c of clients) {
    if (c.ws.readyState !== WebSocket.OPEN) continue;
    const isAuthorized = c.userId === ownerId || c.role === 'admin';
    if (!isAuthorized) continue;
    if (!c.eventId || c.eventId === eventId) {
      c.ws.send(payload);
    }
  }
}
