import { v4 as uuid } from 'uuid';
import { col } from '../config/db';

export async function audit(params: {
  userId?: string | null;
  action: string;
  entity?: string;
  entityId?: string;
  oldValue?: unknown;
  newValue?: unknown;
  deviceId?: string | null;
  ip?: string | null;
}) {
  await col('audit_logs').insertOne({
    _id: uuid(),
    user_id: params.userId ?? null,
    action: params.action,
    entity: params.entity ?? null,
    entity_id: params.entityId ?? null,
    old_value: params.oldValue ?? null,
    new_value: params.newValue ?? null,
    device_id: params.deviceId ?? null,
    ip: params.ip ?? null,
    created_at: new Date(),
  });
}