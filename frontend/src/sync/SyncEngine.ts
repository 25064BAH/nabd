import { v4 as uuid } from 'uuid';
import { db } from '../db/database';
import { api } from '../services/api';
import { currentUser, getDeviceId } from '../services/auth';
import type { SyncOperation, SyncStatus } from '../types';

export type SyncListener = (state: { online: boolean; pending: number; syncing: boolean; lastStatus: SyncStatus | null }) => void;

class SyncEngine {
  private listeners = new Set<SyncListener>();
  private syncing = false;
  private lastStatus: SyncStatus | null = null;
  private online = navigator.onLine;

  constructor() {
    window.addEventListener('online', () => { this.online = true; this.emit(); this.flush(); });
    window.addEventListener('offline', () => { this.online = false; this.emit(); });
    // flush périodique
    setInterval(() => { if (this.online) this.flush(); }, 30_000);
  }

  subscribe(fn: SyncListener) {
    this.listeners.add(fn);
    fn({ online: this.online, pending: 0, syncing: this.syncing, lastStatus: this.lastStatus });
    this.emit();
    return () => this.listeners.delete(fn);
  }

  private async pendingCount() {
    return db.sync_queue.where('status').anyOf('pending', 'failed', 'conflict').count();
  }

  private async emit() {
    const pending = await this.pendingCount();
    for (const fn of this.listeners) {
      fn({ online: this.online, pending, syncing: this.syncing, lastStatus: this.lastStatus });
    }
  }

  /** Enqueue une opération locale (toujours avec clé d'idempotence). */
  async enqueue(entity: string, operation: 'create' | 'update' | 'delete', payload: any) {
    const key = `${entity}:${payload.id ?? uuid()}:${Date.now()}`;
    const op: SyncOperation = {
      id: uuid(),
      idempotency_key: key,
      entity,
      operation,
      payload,
      client_created_at: new Date().toISOString(),
      status: 'pending',
    };
    await db.sync_queue.add(op);
    await this.emit();
    if (this.online) this.flush();
    return op;
  }

  /** Pousse la file vers le serveur, puis pull. */
  async flush() {
    if (this.syncing || !this.online) return;
    const user = currentUser();
    if (!user) return;
    this.syncing = true;
    this.emit();

    try {
      const pending = await db.sync_queue.where('status').anyOf('pending', 'failed').toArray();
      if (pending.length) {
        await db.sync_queue.bulkUpdate(pending.map(p => ({ key: p.id, changes: { status: 'syncing' as SyncStatus } })));
        const { data } = await api.post('/sync/push', {
          device_id: getDeviceId(),
          operations: pending.map(p => ({
            idempotency_key: p.idempotency_key,
            entity: p.entity,
            operation: p.operation,
            payload: p.payload,
            client_created_at: p.client_created_at,
          })),
        });
        for (const res of data.results) {
          const local = pending.find(p => p.idempotency_key === res.idempotency_key);
          if (!local) continue;
          let status: SyncStatus = 'synced';
          if (res.status === 'conflict') status = 'conflict';
          else if (res.status === 'failed') status = 'failed';
          await db.sync_queue.update(local.id, { status, error_message: res.error ?? null });
          if (res.server_id && local.entity === 'patient') {
            // Remplacer l'ID local par l'ID serveur si différent
            if (res.server_id !== local.payload.id) {
              await db.patients.put({ ...local.payload, id: res.server_id, _sync_status: 'synced' });
              await db.patients.delete(local.payload.id);
            }
          }
        }
      }

      // PULL
      const since = localStorage.getItem('nabd_last_pull') || '1970-01-01';
      const { data: pulled } = await api.get('/sync/pull', { params: { since } });
      await this.applyPull(pulled);
      localStorage.setItem('nabd_last_pull', pulled.server_time);

      this.lastStatus = 'synced';
    } catch (e) {
      this.lastStatus = 'failed';
      console.error('[sync] failed', e);
    } finally {
      this.syncing = false;
      await this.emit();
    }
  }

  private async applyPull(pulled: any) {
    if (pulled.patients?.length) {
      await db.patients.bulkPut(pulled.patients.map((p: any) => ({ ...p, _sync_status: 'synced' })));
    }
    if (pulled.consultations?.length) {
      await db.consultations.bulkPut(pulled.consultations.map((c: any) => ({ ...c, _sync_status: 'synced' })));
    }
    if (pulled.prescriptions?.length) {
      await db.prescriptions.bulkPut(pulled.prescriptions.map((p: any) => ({ ...p, _sync_status: 'synced' })));
    }
    if (pulled.prescription_items?.length) {
      await db.prescription_items.bulkPut(pulled.prescription_items);
    }
    if (pulled.medications?.length) {
      await db.medications.bulkPut(pulled.medications);
    }
    if (pulled.medication_batches?.length) {
      await db.medication_batches.bulkPut(pulled.medication_batches);
    }
    if (pulled.departments?.length) {
      await db.departments.bulkPut(pulled.departments);
    }
  }
}

export const syncEngine = new SyncEngine();