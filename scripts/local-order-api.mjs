import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { createLocalOrderStore, LocalOrderError } from './local-order-store.mjs';

const port = 8788;
const allowedOrigins = new Set([
  'http://localhost:4321',
  'http://127.0.0.1:4321',
  'http://localhost:4322',
  'http://127.0.0.1:4322',
]);
const sessionLifetimeMs = 8 * 60 * 60 * 1000;
const maxLoginAttempts = 5;
const loginWindowMs = 15 * 60 * 1000;
const sessionCookieName = 'ark_local_admin';
const maxPaymentProofBytes = 5 * 1024 * 1024;
const maxPaymentProofRequestBytes = Math.ceil(maxPaymentProofBytes / 3) * 4 + 4096;

function sendJson(response, statusCode, value, headers = {}) {
  response.writeHead(statusCode, {
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    ...headers,
  });
  response.end(JSON.stringify(value));
}

async function readJsonBody(request, maxBytes = 24_000) {
  let body = '';
  for await (const chunk of request) {
    body += chunk;
    if (Buffer.byteLength(body) > maxBytes) {
      throw new LocalOrderError('Request body is too large.', 413);
    }
  }
  try {
    return JSON.parse(body);
  } catch {
    throw new LocalOrderError('Request body must be valid JSON.');
  }
}

function decodePaymentProof(value) {
  const encoded = value?.fileBase64;
  if (typeof encoded !== 'string'
    || encoded.length === 0
    || encoded.length > maxPaymentProofRequestBytes
    || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) {
    throw new LocalOrderError('Choose a valid JPEG, PNG, or PDF file up to 5 MB.');
  }
  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.length === 0 || bytes.length > maxPaymentProofBytes || bytes.toString('base64') !== encoded) {
    throw new LocalOrderError('Choose a valid JPEG, PNG, or PDF file up to 5 MB.');
  }
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { bytes, mediaType: 'image/png', extension: 'png' };
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { bytes, mediaType: 'image/jpeg', extension: 'jpg' };
  }
  if (bytes.subarray(0, 5).toString('ascii') === '%PDF-') {
    return { bytes, mediaType: 'application/pdf', extension: 'pdf' };
  }
  throw new LocalOrderError('The file contents must be a JPEG, PNG, or PDF.');
}

function cookieValue(request, name) {
  const cookies = request.headers.cookie?.split(';') ?? [];
  const entry = cookies.map((cookie) => cookie.trim()).find((cookie) => cookie.startsWith(`${name}=`));
  return entry ? decodeURIComponent(entry.slice(name.length + 1)) : '';
}

function bearerToken(request) {
  const value = request.headers.authorization ?? '';
  return value.startsWith('Bearer ') ? value.slice(7) : '';
}

export function createLocalOrderApiServer({
  store = createLocalOrderStore(),
  clock = () => Date.now(),
  proofDirectory = resolve('.local', 'payment-proofs'),
} = {}) {
  const sessions = new Map();
  const loginAttempts = new Map();

  function createSession(username) {
    const token = randomBytes(32).toString('base64url');
    sessions.set(token, { username, expiresAt: clock() + sessionLifetimeMs });
    return token;
  }

  function getAdminSession(request) {
    const token = cookieValue(request, sessionCookieName);
    const session = sessions.get(token);
    if (!session) return null;
    if (session.expiresAt <= clock()) {
      sessions.delete(token);
      return null;
    }
    return { token, ...session };
  }

  function rejectOrigin(request, response) {
    const origin = request.headers.origin;
    if (origin && !allowedOrigins.has(origin)) {
      sendJson(response, 403, { error: 'This local API accepts requests only from the development site.' });
      return true;
    }
    return false;
  }

  function loginAllowed(address) {
    const now = clock();
    const current = loginAttempts.get(address);
    if (!current || now >= current.resetAt) {
      loginAttempts.set(address, { attempts: 0, resetAt: now + loginWindowMs });
      return true;
    }
    return current.attempts < maxLoginAttempts;
  }

  function recordLoginFailure(address) {
    const current = loginAttempts.get(address);
    if (current) current.attempts += 1;
  }

  async function handle(request, response) {
    if (rejectOrigin(request, response)) return;
    const url = new URL(request.url ?? '/', 'http://127.0.0.1');
    const method = request.method ?? 'GET';

    if (method === 'GET' && url.pathname === '/api/health') {
      sendJson(response, 200, { status: 'ok', mode: 'local-only' });
      return;
    }

    if (method === 'GET' && url.pathname === '/api/admin/setup-status') {
      sendJson(response, 200, { setupNeeded: !store.hasAdmin() });
      return;
    }

    if (method === 'POST' && url.pathname === '/api/admin/setup') {
      const body = await readJsonBody(request);
      const admin = store.setupAdmin(body.username, body.password);
      const token = createSession(admin.username);
      sendJson(response, 201, { username: admin.username }, {
        'Set-Cookie': `${sessionCookieName}=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/api; Max-Age=${sessionLifetimeMs / 1000}`,
      });
      return;
    }

    if (method === 'POST' && url.pathname === '/api/admin/login') {
      const address = request.socket.remoteAddress ?? 'unknown';
      if (!loginAllowed(address)) {
        sendJson(response, 429, { error: 'Too many login attempts. Wait 15 minutes and try again.' });
        return;
      }
      const body = await readJsonBody(request);
      if (!store.verifyAdmin(body.username, body.password)) {
        recordLoginFailure(address);
        sendJson(response, 401, { error: 'Username or password is incorrect.' });
        return;
      }
      loginAttempts.delete(address);
      const token = createSession(body.username.trim());
      sendJson(response, 200, { username: body.username.trim() }, {
        'Set-Cookie': `${sessionCookieName}=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/api; Max-Age=${sessionLifetimeMs / 1000}`,
      });
      return;
    }

    if (method === 'POST' && url.pathname === '/api/admin/logout') {
      const session = getAdminSession(request);
      if (session) sessions.delete(session.token);
      sendJson(response, 200, { status: 'signed_out' }, {
        'Set-Cookie': `${sessionCookieName}=; HttpOnly; SameSite=Strict; Path=/api; Max-Age=0`,
      });
      return;
    }

    if (method === 'GET' && url.pathname === '/api/admin/session') {
      const session = getAdminSession(request);
      if (!session) {
        sendJson(response, 401, { error: 'Admin login required.' });
        return;
      }
      sendJson(response, 200, { username: session.username });
      return;
    }

    if (method === 'GET' && url.pathname === '/api/admin/orders') {
      const session = getAdminSession(request);
      if (!session) {
        sendJson(response, 401, { error: 'Admin login required.' });
        return;
      }
      const status = url.searchParams.get('status') ?? '';
      sendJson(response, 200, { orders: store.listOrders(status), username: session.username });
      return;
    }

    const adminOrderMatch = url.pathname.match(/^\/api\/admin\/orders\/([A-Z0-9-]+)\/(proof|availability|verify|reject-proof|accept|prepare|ready|complete|edit|cancel)$/);
    if (adminOrderMatch) {
      const session = getAdminSession(request);
      if (!session) {
        sendJson(response, 401, { error: 'Admin login required.' });
        return;
      }
      const [, orderCode, action] = adminOrderMatch;
      if (method === 'GET' && action === 'proof') {
        const proof = store.getPaymentProof(orderCode);
        const filePath = resolve(proofDirectory, `${proof.fileId}.${proof.extension}`);
        const bytes = readFileSync(filePath);
        response.writeHead(200, {
          'Cache-Control': 'no-store',
          'Content-Type': 'application/octet-stream',
          'Content-Disposition': `attachment; filename="${orderCode}-payment-proof.${proof.extension}"`,
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy': 'sandbox',
        });
        response.end(bytes);
        return;
      }
      if (method !== 'POST') {
        sendJson(response, 405, { error: 'Method not allowed.' });
        return;
      }
      if (action === 'edit' || action === 'cancel') {
        const body = await readJsonBody(request);
        sendJson(response, 200, { order: store.changeUnpaidOrder(orderCode, body, session.username, action === 'cancel') });
      } else if (action === 'availability') {
        const body = await readJsonBody(request);
        sendJson(response, 200, { order: store.setReservationAvailability(orderCode, body.available, session.username) });
      } else if (action === 'verify') {
        sendJson(response, 200, { order: store.verifyPayment(orderCode, session.username) });
      } else if (action === 'reject-proof') {
        const result = store.rejectPaymentProof(orderCode, session.username);
        try {
          unlinkSync(resolve(proofDirectory, `${result.fileId}.${result.extension}`));
        } catch (error) {
          if (error.code !== 'ENOENT') throw error;
        }
        sendJson(response, 200, { status: result.status });
      } else {
        const statusByAction = {
          accept: 'accepted',
          prepare: 'preparing',
          ready: 'ready',
          complete: 'completed',
        };
        sendJson(response, 200, { order: store.advanceOrder(orderCode, statusByAction[action], session.username) });
      }
      return;
    }

    if (method === 'POST' && url.pathname === '/api/orders') {
      const body = await readJsonBody(request);
      sendJson(response, 201, store.createOrder(body));
      return;
    }

    const orderMatch = url.pathname.match(/^\/api\/orders\/([A-Z0-9-]+)\/(payment-method|payment-proof|status)$/);
    if (orderMatch) {
      const [, orderCode, action] = orderMatch;
      const token = bearerToken(request);
      if (method === 'PATCH' && action === 'payment-method') {
        const body = await readJsonBody(request);
        sendJson(response, 200, store.setPaymentMethod(orderCode, token, body.paymentMethod));
        return;
      }
      if (method === 'POST' && action === 'payment-proof') {
        const body = await readJsonBody(request, maxPaymentProofRequestBytes);
        const proof = decodePaymentProof(body);
        const fileId = randomBytes(16).toString('hex');
        mkdirSync(proofDirectory, { recursive: true });
        const filePath = resolve(proofDirectory, `${fileId}.${proof.extension}`);
        writeFileSync(filePath, proof.bytes, { flag: 'wx', mode: 0o600 });
        try {
          const result = store.recordPaymentProof(orderCode, token, {
            fileId,
            mediaType: proof.mediaType,
            extension: proof.extension,
          });
          sendJson(response, 201, result);
        } catch (error) {
          unlinkSync(filePath);
          throw error;
        }
        return;
      }
      if (method === 'GET' && action === 'status') {
        sendJson(response, 200, store.getCustomerStatus(orderCode, token));
        return;
      }
    }

    sendJson(response, 404, { error: 'Local order API route not found.' });
  }

  const server = createServer((request, response) => {
    handle(request, response).catch((error) => {
      if (error instanceof LocalOrderError) {
        sendJson(response, error.statusCode, { error: error.message });
        return;
      }
      console.error('Local order API request failed:', error.message);
      sendJson(response, 500, { error: 'The local order service could not complete this request.' });
    });
  });

  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const databasePath = resolve('.local', 'orders.sqlite');
  mkdirSync(dirname(databasePath), { recursive: true });
  const database = new DatabaseSync(databasePath);
  const store = createLocalOrderStore({ database });
  const proofDirectory = resolve('.local', 'payment-proofs');
  mkdirSync(proofDirectory, { recursive: true });
  const server = createLocalOrderApiServer({ store, proofDirectory });
  server.listen(port, '127.0.0.1', () => {
    console.log(`Local order API listening on http://127.0.0.1:${port}`);
    console.log('This API accepts local development orders only.');
  });
  const shutdown = () => {
    server.close(() => {
      store.close();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
