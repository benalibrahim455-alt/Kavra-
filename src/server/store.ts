import fs from 'node:fs';
import path from 'node:path';
import type { Response } from 'express';
import type { StoreState } from '../types/kavra.ts';
import { createInitialSeed } from './seed.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'kavra-store.json');

let state: StoreState | null = null;
const sseClients = new Map<string, Set<Response>>();

export function getStore(): StoreState {
  if (state) return state;
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as StoreState;
      if (parsed && Array.isArray(parsed.hotels) && Array.isArray(parsed.users)) {
        state = parsed;
        return state;
      }
    }
  } catch (err) {
    console.error('Failed to read store, initializing fresh seed:', err);
  }
  state = createInitialSeed();
  persistStore();
  return state;
}

export function persistStore(): void {
  if (!state) return;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(tmpPath, STORE_PATH);
  } catch (err) {
    console.error('Failed to persist store:', err);
  }
}

export function registerSseClient(hotelId: string, res: Response): () => void {
  let set = sseClients.get(hotelId);
  if (!set) {
    set = new Set();
    sseClients.set(hotelId, set);
  }
  set.add(res);
  return () => {
    set?.delete(res);
    if (set && set.size === 0) {
      sseClients.delete(hotelId);
    }
  };
}

export function broadcastHotelEvent(hotelId: string, event: string, payload: unknown): void {
  const clients = sseClients.get(hotelId);
  if (!clients || clients.size === 0) return;
  const serialized = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of clients) {
    try {
      res.write(serialized);
    } catch {
      clients.delete(res);
    }
  }
}
