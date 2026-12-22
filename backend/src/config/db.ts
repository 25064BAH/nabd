import { MongoClient, Db, ClientSession, Collection } from 'mongodb';
import { env } from './env';

let client: MongoClient | null = null;
let dbInstance: Db | null = null;

export async function connectMongo(): Promise<Db> {
  if (dbInstance) return dbInstance;
  client = new MongoClient(env.mongo.uri);
  await client.connect();
  dbInstance = client.db(env.mongo.db);
  await ensureIndexes(dbInstance);
  return dbInstance;
}

export function getDb(): Db {
  if (!dbInstance) throw new Error('MongoDB not connected. Call connectMongo() first.');
  return dbInstance;
}

export function col<T extends Record<string, any> = any>(name: string): Collection<T> {
  return getDb().collection<T>(name);
}

export async function withTransaction<T>(fn: (session: ClientSession) => Promise<T>): Promise<T> {
  const c = client;
  if (!c) throw new Error('MongoDB client not initialized');
  const session = c.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

export async function closeMongo(): Promise<void> {
  if (client) {
    await client.close();
    client = null;
    dbInstance = null;
  }
}

async function ensureIndexes(db: Db): Promise<void> {
  await db.collection('users').createIndex({ email: 1 }, { unique: true });
  await db.collection('patients').createIndex({ code: 1 }, { unique: true });
  await db.collection('patients').createIndex({ last_name: 1, first_name: 1 });
  await db.collection('prescriptions').createIndex({ number: 1 }, { unique: true });
  await db.collection('stock_movements').createIndex({ idempotency_key: 1 }, { unique: true });
  await db.collection('sync_queue').createIndex({ idempotency_key: 1 }, { unique: true });
  await db.collection('medication_batches').createIndex({ medication_id: 1, expiry_date: 1 });
  await db.collection('audit_logs').createIndex({ created_at: -1 });
  await db.collection('audit_logs').createIndex({ user_id: 1 });
  await db.collection('refresh_tokens').createIndex({ user_id: 1 });
  await db.collection('refresh_tokens').createIndex({ token_hash: 1 });
  await db.collection('notifications').createIndex({ role_code: 1, created_at: -1 });
}