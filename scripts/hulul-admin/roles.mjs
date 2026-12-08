const ROLES = Object.freeze({
  manager: Object.freeze(['dashboard:read','articles:read','articles:write','articles:publish','articles:archive','articles:trash','articles:restore','articles:backup','activity:read','media:read','media:write','sections:write','settings:write']),
  editor: Object.freeze(['dashboard:read','articles:read','articles:write','media:read']),
  reader: Object.freeze(['dashboard:read','articles:read','media:read']),
});
const CAPABILITIES = new Set([...Object.values(ROLES).flat(), 'roles:manage']);
const ROLE_NAMES = new Set(Object.keys(ROLES));
export function normalizeEmail(value) {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) ? email : null;
}

export function can(actor, capability) {
  if (!actor || !CAPABILITIES.has(capability)) return false;
  return actor.role === 'owner' ||
    (ROLE_NAMES.has(actor.role) && ROLES[actor.role].includes(capability));
}

// Only call with an email from a cryptographically verified Access identity;
// never use client request headers, query strings, or bodies as the identity.
export async function resolveActor({ db, ownerEmail, verifiedEmail }) {
  const email = normalizeEmail(verifiedEmail);
  const owner = normalizeEmail(ownerEmail);
  if (!email || !owner) return null;
  if (email === owner) return Object.freeze({ email, role: 'owner' });
  if (!db) return null;
  try {
    const member = await db.prepare(
      'SELECT role FROM hulul_admin_members WHERE email = ? AND active = 1'
    ).bind(email).first();
    return member && ROLE_NAMES.has(member.role) ? Object.freeze({ email, role: member.role }) : null;
  } catch { return null; }
}

const json = (message, status=200) => Response.json(message, {
  status,
  headers: {'Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff'},
});
const err = (error,status) => json({error},status);
const MAX_BODY_BYTES = 2048;
async function readSmallJSON(request) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error();
  const pieces = [];
  let len=0;
  try {
    while (true) {
      const {value,done} = await reader.read();
      if (done) break;
      len += value.byteLength;
      if (len > MAX_BODY_BYTES) { await reader.cancel(); throw new Error(); }
      pieces.push(value);
    }
  } finally { reader.releaseLock(); }
  return JSON.parse(await new Blob(pieces).text());
}

// Invoke only on /api/admin/members after verifying Access and resolving the
// actor via resolveActor for this request. This handler never sends invitations.
export async function membersResponse(request, {actor, db, ownerEmail, trustedOrigin}) {
  const owner = normalizeEmail(ownerEmail);
  if (!owner || !can(actor,'roles:manage') || actor.email !== owner) return err('غير مصرح',403);
  if (!db) return err('خدمة الصلاحيات غير متاحة',503);
  try {
    if (request.method === 'GET') {
      const list = await db.prepare(
        'SELECT email, role, active, changed_at FROM hulul_admin_members WHERE email <> ? ORDER BY email LIMIT 250'
      ).bind(owner).all();
      return json({members:[{email:owner,role:'owner',active:1}, ...list.results]});
    }
    if (request.method !== 'POST') return err('الطريقة غير مسموحة',405);
    if (request.headers.get('Origin') !== trustedOrigin || new URL(request.url).origin !== trustedOrigin)
      return err('المصدر غير مصرح',403);
    if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json')
      return err('صيغة الطلب غير مدعومة',415);
    let body;
    try { body = await readSmallJSON(request); } catch { return err('تعذر قراءة الطلب',400); }
    const email = normalizeEmail(body?.email);
    if (!email) return err('البريد غير صالح',400);
    if (email === owner) return err('لا يمكن تعديل حساب المالك',403);
    if (!ROLE_NAMES.has(body?.role) || typeof body?.active !== 'boolean')
      return err('الصلاحية أو الحالة غير صالحة',400);
    await db.prepare(`INSERT INTO hulul_admin_members (email, role, active, changed_by)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(email) DO UPDATE SET role = excluded.role, active = excluded.active,
      changed_by = excluded.changed_by, changed_at = CURRENT_TIMESTAMP`
    ).bind(email, body.role, Number(body.active), owner).run();
    return json({member:{email,role:body.role,active:Number(body.active)}});
  } catch { return err('خدمة الصلاحيات غير متاحة',503); }
}

// Editors build drafts only. Updating visible content counts as publishing,
// even when the submitted status is unchanged.
export function mayChangeArticle(actor, {action, before, after}) {
  if (action === 'save') {
    if (!can(actor,'articles:write')) return false;
    if ((before === undefined || before === null || before === 'draft') && after === 'draft') return true;
    if (after === 'archived' && !can(actor,'articles:archive')) return false;
    return can(actor,'articles:publish');
  }
  const needed = {published:'articles:publish',paused:'articles:publish',draft:'articles:publish',
    archived:'articles:archive',trash:'articles:trash',restore:'articles:restore'};
  return Object.hasOwn(needed,action) && can(actor,needed[action]);
}
