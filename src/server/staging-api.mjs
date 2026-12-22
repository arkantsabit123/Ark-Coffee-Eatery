import { randomBytes } from 'node:crypto';
import { LocalOrderError } from './order-rules.mjs';
import { actionPermission } from './staff-roles.mjs';

const proofLimit = 3 * 1024 * 1024;
const proofJsonLimit = Math.ceil(proofLimit / 3) * 4 + 256;
const privateHeaders = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
const orderCodePattern = /^[A-Z0-9-]{8,64}$/;
const actions = new Set(['proof', 'availability', 'verify', 'reject-proof', 'accept', 'prepare', 'ready', 'complete', 'edit', 'cancel']);

const reply = (body, status = 200) => Response.json(body, { status, headers: privateHeaders });
const fail = (message, status = 400) => { throw new LocalOrderError(message, status); };

async function jsonBody(request, limit = 24_000) {
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') fail('Expected JSON.', 415);
  if (!request.body) fail('Request body must be valid JSON.');
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        fail('Request body is too large.', 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  let parsed;
  try { parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { fail('Request body must be valid JSON.'); }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) fail('Expected a JSON object.');
  return parsed;
}

function readProof(encoded) {
  if (typeof encoded !== 'string' || !encoded.length || encoded.length > proofJsonLimit) fail('Choose a JPEG, PNG, or PDF up to 3 MB.');
  const bytes = Buffer.from(encoded, 'base64');
  if (!bytes.length || bytes.length > proofLimit || bytes.toString('base64') !== encoded) fail('Choose a JPEG, PNG, or PDF up to 3 MB.');
  const file = bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) ? ['png', 'image/png']
    : bytes.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex')) ? ['jpg', 'image/jpeg']
    : bytes.subarray(0, 5).toString() === '%PDF-' ? ['pdf', 'application/pdf'] : null;
  if (!file) fail('The file contents must be a JPEG, PNG, or PDF.');
  return { key: `${randomBytes(16).toString('hex')}.${file[0]}`, bytes, mediaType: file[1] };
}

function orderToken(request) {
  return request.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1] ?? '';
}

export function createStagingApi({
  store, storage, authForRequest, origin, mode = 'staging', paymentInstructions = null,
  allowedPaymentMethods = null, rateLimit = null,
}) {
  return async (context) => {
    const { request, params } = context;
    const { method } = request;
    try {
      const clientKey = context.clientAddress
        || request.headers.get('x-nf-client-connection-ip')
        || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
        || 'unavailable';
      const limit = async (scope, maximum, seconds) => {
        if (rateLimit) await rateLimit(scope, clientKey, maximum, seconds);
      };
      if (!['GET', 'HEAD'].includes(method) && request.headers.get('origin') !== origin) fail('Origin is not allowed.', 403);
      const parts = (params.route ?? '').split('/').filter(Boolean);
      if (method === 'GET' && parts.join('/') === 'health') return reply({ status: 'ok', mode });
      if (parts[0] === 'reservations' && parts.length === 1 && method === 'POST') {
        await limit('checkout', 10, 600);
        const payload = await jsonBody(request);
        if (payload.fulfillment !== undefined && payload.fulfillment !== 'reservation') {
          fail('Reservation requests must use reservation fulfillment.');
        }
        payload.fulfillment = 'reservation';
        if (allowedPaymentMethods && !allowedPaymentMethods.has(payload.paymentMethod)) fail('Choose a supported payment method.');
        const { created, ...result } = await store.createOrder(payload, request.headers.get('idempotency-key'));
        return reply(result, created ? 201 : 200);
      }
      if (parts[0] === 'orders') {
        if (parts.length === 1 && method === 'POST') {
          await limit('checkout', 10, 600);
          const payload = await jsonBody(request);
          if (allowedPaymentMethods && !allowedPaymentMethods.has(payload.paymentMethod)) fail('Choose a supported payment method.');
          const { created, ...result } = await store.createOrder(payload, request.headers.get('idempotency-key'));
          return reply(result, created ? 201 : 200);
        }
        const [, code, action] = parts;
        if (parts.length !== 3 || !orderCodePattern.test(code)) fail('Route not found.', 404);
        const token = orderToken(request);
        if (!token) fail('Order not found.', 404);
        if (method === 'GET' && action === 'status') {
          await limit('status', 120, 600);
          const result = await store.customerStatus(code, token);
          const canRevealTransfer = result.status === 'awaiting_payment' && result.order?.payment_method !== 'cash';
          return reply({
            ...result,
            paymentInstructions: mode === 'production' && canRevealTransfer ? paymentInstructions : null,
          });
        }
        if (method === 'PATCH' && action === 'payment-method') {
          const methodName = (await jsonBody(request)).paymentMethod;
          if (allowedPaymentMethods && !allowedPaymentMethods.has(methodName)) fail('Choose a supported payment method.');
          return reply(await store.paymentMethod(code, token, methodName));
        }
        if (method === 'POST' && action === 'payment-proof') {
          await limit('proof', 10, 3600);
          const proof = readProof((await jsonBody(request, proofJsonLimit)).fileBase64);
          return reply(await store.attachProof(code, token, proof, () => storage.upload(proof)), 201);
        }
      }
      if (parts[0] === 'admin') {
        const auth = authForRequest(context);
        const [, area, code, action] = parts;
        if (parts.length === 2) {
          if (method === 'GET' && area === 'setup-status') return reply({ setupNeeded: false });
          if (method === 'POST' && area === 'login') {
            await limit('login', 10, 900);
            const { username, password } = await jsonBody(request);
            return reply(await auth.login(username, password));
          }
          if (method === 'GET' && area === 'session') return reply(await auth.identity());
          if (method === 'POST' && area === 'logout') return reply(await auth.logout());
          if (method === 'GET' && area === 'orders') {
            const staff = await auth.requireStaff('orders:read');
            return reply({
              orders: await store.listOrders(staff.role),
              username: staff.username,
              role: staff.role,
              permissions: staff.permissions,
            });
          }
        }
        if (parts.length === 3 && area === 'mfa') {
          if (method === 'GET' && code === 'factor') return reply(await auth.factor());
          if (method === 'POST' && code === 'enroll') return reply(await auth.enroll(), 201);
          if (method === 'POST' && code === 'unenroll') return reply(await auth.unenroll());
          if (method === 'POST' && code === 'verify') {
            const { factorId, code: otp } = await jsonBody(request);
            return reply(await auth.verify(factorId, otp));
          }
        }
        if (parts.length === 4 && area === 'orders' && orderCodePattern.test(code) && actions.has(action)) {
          const permission = action === 'proof' ? 'proofs:read' : actionPermission[action];
          const staff = await auth.requireStaff(permission);
          if (method === 'GET' && action === 'proof') {
            const { key } = await store.proof(code);
            return new Response(await storage.download(key), {
              headers: { ...privateHeaders, 'Content-Type': 'application/octet-stream',
                'Content-Disposition': `attachment; filename="${code}-payment-proof.${key.split('.').at(-1)}"`,
                'Content-Security-Policy': 'sandbox' },
            });
          }
          if (method === 'POST' && action !== 'proof') {
            const body = ['edit', 'cancel', 'availability'].includes(action) ? await jsonBody(request) : {};
            const { detachedKey, ...result } = await store.staffAction(code, action, body, {
              id: staff.id, role: staff.role,
            });
            if (detachedKey) {
              try { await storage.remove(detachedKey); }
              catch { console.error('Staging proof cleanup failed; the object remains private.'); }
            }
            return reply(result);
          }
        }
      }
      return reply({ error: 'Staging API route not found.' }, 404);
    } catch (error) {
      if (error instanceof LocalOrderError) return reply({ error: error.message }, error.statusCode);
      console.error('Staging API request failed.');
      return reply({ error: 'The staging API could not complete this request.' }, 503);
    }
  };
}
