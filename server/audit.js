import { run, now } from './db.js';

export function logActivity(customerId, actorRole, actorId, action, detail = null) {
  run('INSERT INTO activity_log (customer_id, actor_role, actor_id, action, detail, created_at) VALUES (?,?,?,?,?,?)', [
    customerId,
    actorRole,
    actorId,
    action,
    detail,
    now(),
  ]);
}

export function logAudit(admin, action, entityType, entityId, before = null, after = null) {
  run(
    'INSERT INTO audit_log (actor_type, actor_id, actor_email, action, entity_type, entity_id, before_json, after_json, created_at) VALUES (?,?,?,?,?,?,?,?,?)',
    [
      admin ? 'admin' : 'system',
      admin ? admin.id : null,
      admin ? admin.email : null,
      action,
      entityType,
      entityId,
      before ? JSON.stringify(before) : null,
      after ? JSON.stringify(after) : null,
      now(),
    ],
  );
}

export function notify(customerId, title, body, category = 'account', createdBy = null) {
  run('INSERT INTO notifications (customer_id, title, body, category, is_read, created_by, created_at) VALUES (?,?,?,?,?,?,?)', [
    customerId,
    title,
    body,
    category,
    0,
    createdBy,
    now(),
  ]);
}
