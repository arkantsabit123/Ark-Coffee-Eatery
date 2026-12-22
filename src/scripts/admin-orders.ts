import { menuConceptItems } from '../data/menu';
import { reservationPolicy } from '../data/reservation';

interface OrderItem {
  itemId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  note: string;
}

interface AdminOrder {
  order_code: string;
  customer_name: string;
  phone: string | null;
  fulfillment: string;
  reservation_name: string | null;
  reservation_date: string | null;
  reservation_time: string | null;
  party_size: number | null;
  items: OrderItem[];
  total: number;
  payment_method: string;
  status: string;
  created_at: string;
  revision: number;
  has_payment_proof: boolean;
  can_edit: boolean;
  can_cancel: boolean;
  proof_uploaded_at: string | null;
}

const setupSection = document.querySelector<HTMLElement>('[data-admin-setup]');
const loginSection = document.querySelector<HTMLElement>('[data-admin-login]');
const dashboardSection = document.querySelector<HTMLElement>('[data-admin-dashboard]');
const mfaSection = document.querySelector<HTMLElement>('[data-admin-mfa]');
const mfaReplace = document.querySelector<HTMLButtonElement>('[data-mfa-replace]');
const mfaEnroll = document.querySelector<HTMLButtonElement>('[data-mfa-enroll]');
const mfaSecret = document.querySelector<HTMLElement>('[data-mfa-secret]');
const messageElement = document.querySelector<HTMLElement>('[data-admin-message]');
const ordersContainer = document.querySelector<HTMLElement>('[data-admin-orders]');
const emptyElement = document.querySelector<HTMLElement>('[data-admin-empty]');
const identityElement = document.querySelector<HTMLElement>('[data-admin-identity]');
const orderFilter = document.querySelector<HTMLSelectElement>('[data-order-filter]');
const editDialog = document.querySelector<HTMLDialogElement>('[data-edit-order-dialog]');
const editForm = document.querySelector<HTMLFormElement>('[data-edit-order-form]');
const editItems = editForm?.querySelector<HTMLElement>('[data-edit-order-items]');
const editReservation = editForm?.querySelector<HTMLFieldSetElement>('[data-edit-reservation]');
const editError = editForm?.querySelector<HTMLElement>('[data-edit-order-error]');
const editTotal = editForm?.querySelector<HTMLElement>('[data-edit-total]');
const editDescription = editForm?.querySelector<HTMLElement>('[data-edit-order-description]');
const menuPrices = new Map<string, number>(menuConceptItems.map(({ id, price }) => [id, price]));
let orders: AdminOrder[] = [];
let editingOrder: AdminOrder | undefined;
let savingEdit = false;
let refreshVersion = 0;
let ordersRefreshTimer: number | undefined;
let factorId: string | null = null;
type StaffSession = { username: string; role?: string; permissions?: string[]; mfaRequired?: boolean };
const localDemoPermissions = [
  'orders:read', 'orders:edit', 'orders:cancel', 'reservations:review',
  'proofs:read', 'payments:review', 'orders:accept', 'orders:progress',
];
let staffRole = 'local admin';
let staffPermissions = new Set(localDemoPermissions);

const actionPermissions: Record<string, string> = {
  availability: 'reservations:review',
  verify: 'payments:review',
  'reject-proof': 'payments:review',
  accept: 'orders:accept',
  prepare: 'orders:progress',
  ready: 'orders:progress',
  complete: 'orders:progress',
  edit: 'orders:edit',
  cancel: 'orders:cancel',
};

function showMessage(message: string, isError = false): void {
  if (!messageElement) return;
  messageElement.textContent = message;
  messageElement.classList.remove('hidden');
  messageElement.classList.toggle('border-red-300', isError);
  messageElement.classList.toggle('bg-red-50', isError);
}

function showSection(section: 'setup' | 'login' | 'dashboard' | 'mfa'): void {
  setupSection?.classList.toggle('hidden', section !== 'setup');
  loginSection?.classList.toggle('hidden', section !== 'login');
  dashboardSection?.classList.toggle('hidden', section !== 'dashboard');
  mfaSection?.classList.toggle('hidden', section !== 'mfa');
  if (section !== 'mfa' && mfaSecret) mfaSecret.textContent = '';
  if (section !== 'dashboard') {
    window.clearInterval(ordersRefreshTimer);
    refreshVersion += 1;
    orders = [];
    ordersContainer?.replaceChildren();
    if (editDialog?.open) editDialog.close();
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        ...init?.headers,
      },
    });
  } catch {
    throw new Error(__ARK_PRODUCTION__
      ? 'The order service is temporarily unavailable.'
      : 'Local order API is not running. Start npm run dev:order-api in another terminal.');
  }

  const body: unknown = await response.json();
  if (!response.ok) {
    const errorMessage = body && typeof body === 'object' && 'error' in body && typeof body.error === 'string'
      ? body.error
      : 'The local admin request failed.';
    throw Object.assign(new Error(errorMessage), { status: response.status });
  }
  return body as T;
}

function currency(value: number): string {
  return `Rp ${value.toLocaleString('id-ID')}`;
}

function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    awaiting_availability: 'Reservation needs availability check',
    reservation_unavailable: 'Reservation unavailable',
    awaiting_payment: 'Awaiting transfer',
    awaiting_verification: 'Payment needs verification',
    awaiting_cash_payment: 'Awaiting cash at café',
    paid: 'Paid (demo)',
    accepted: 'Accepted by staff',
    preparing: 'Preparing',
    ready: 'Ready',
    completed: 'Completed',
    cancelled: 'Cancelled',
  };
  return labels[status] ?? status.replaceAll('_', ' ');
}

function paymentLabel(method: string): string {
  const labels: Record<string, string> = {
    bca: 'BCA transfer',
    gopay: 'GoPay',
    cash: 'Cash',
  };
  return labels[method] ?? method;
}

function dateTimeLabel(value: string): string {
  return new Intl.DateTimeFormat('en-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(value)) + ' WIB';
}

function renderOrder(order: AdminOrder): HTMLElement {
  const card = document.createElement('article');
  card.className = 'rounded-2xl border border-ark-brown/10 bg-white/80 p-5 md:p-6';

  const header = document.createElement('div');
  header.className = 'flex flex-wrap items-start justify-between gap-3 border-b border-ark-brown/10 pb-4';
  const heading = document.createElement('div');
  const code = document.createElement('h3');
  code.className = 'font-mono text-lg font-bold text-ark-brown';
  code.textContent = order.order_code;
  const created = document.createElement('p');
  created.className = 'mt-1 text-sm text-stone-600';
  created.textContent = dateTimeLabel(order.created_at);
  heading.append(code, created);

  const status = document.createElement('span');
  status.className = 'rounded-full bg-ark-cream-dark px-3 py-1 text-xs font-semibold text-ark-brown';
  status.textContent = statusLabel(order.status);
  header.append(heading, status);

  const details = document.createElement('dl');
  details.className = 'mt-4 grid gap-2 text-sm sm:grid-cols-2';
  const detailValues: Array<[string, string]> = [
    ['Customer', order.customer_name],
    ['Phone', order.phone ?? 'Restricted for this role'],
    ['Order type', order.fulfillment === 'reservation' ? 'Reservation' : order.fulfillment === 'dine-in' ? 'Dine in' : 'Takeaway'],
    ['Payment', paymentLabel(order.payment_method)],
  ];
  if (order.proof_uploaded_at) {
    detailValues.push(['Proof uploaded', dateTimeLabel(order.proof_uploaded_at)]);
  }
  if (order.fulfillment === 'reservation') {
    detailValues.push(
      ['Reserved for', order.reservation_name ?? ''],
      ['Reservation time', `${order.reservation_date ?? ''} ${order.reservation_time ?? ''}`],
      ['Party size', `${order.party_size ?? ''} people`],
    );
  }
  detailValues.forEach(([label, value]) => {
    const row = document.createElement('div');
    row.className = 'flex gap-2';
    const term = document.createElement('dt');
    term.className = 'text-stone-600';
    term.textContent = `${label}:`;
    const description = document.createElement('dd');
    description.className = 'font-medium text-ark-ink';
    description.textContent = value;
    row.append(term, description);
    details.append(row);
  });

  const itemList = document.createElement('ul');
  itemList.className = 'mt-4 space-y-2 border-t border-ark-brown/10 pt-4 text-sm';
  order.items.forEach((item) => {
    const line = document.createElement('li');
    line.className = 'flex justify-between gap-3';
    const itemText = document.createElement('div');
    const itemName = document.createElement('p');
    itemName.className = 'font-medium text-ark-ink';
    itemName.textContent = `${item.quantity} × ${item.name}`;
    itemText.append(itemName);
    if (item.note) {
      const note = document.createElement('p');
      note.className = 'mt-1 text-xs text-stone-600';
      note.textContent = `Note: ${item.note}`;
      itemText.append(note);
    }
    const price = document.createElement('span');
    price.className = 'shrink-0 text-stone-700';
    price.textContent = currency(item.lineTotal);
    line.append(itemText, price);
    itemList.append(line);
  });

  const footer = document.createElement('div');
  footer.className = 'mt-4 flex flex-wrap items-center gap-3 border-t border-ark-brown/10 pt-4';
  const total = document.createElement('p');
  total.className = 'mr-auto font-semibold text-ark-brown';
  total.textContent = `Total: ${currency(order.total)}`;
  footer.append(total);

  if (order.has_payment_proof && staffPermissions.has('proofs:read')) {
    const proofLink = document.createElement('a');
    proofLink.className = 'inline-flex min-h-11 items-center justify-center rounded-full border border-ark-brown/20 bg-white px-4 py-2 text-sm font-semibold text-ark-brown';
    proofLink.href = `/api/admin/orders/${encodeURIComponent(order.order_code)}/proof`;
    proofLink.textContent = 'Download payment proof';
    proofLink.setAttribute('aria-label', `Download payment proof for ${order.order_code}`);
    footer.append(proofLink);
  }

  const actionButtons: Array<{
    action: string;
    label: string;
    confirmation: string;
    available?: boolean;
  }> = [];
  if (order.status === 'awaiting_availability') {
    actionButtons.push(
      { action: 'availability', label: 'Slot available', confirmation: `Mark ${order.order_code} as available? Customer can then pay.`, available: true },
      { action: 'availability', label: 'Slot unavailable', confirmation: `Mark ${order.order_code} as unavailable? No payment will be due.`, available: false },
    );
  } else if (order.status === 'awaiting_verification' && order.has_payment_proof) {
    actionButtons.push(
      { action: 'verify', label: 'Verify transfer', confirmation: __ARK_PRODUCTION__
        ? `Confirm that an authorized staff member matched the real transfer for ${order.order_code}?`
        : `Mark the local demo payment for ${order.order_code} as verified? No real funds are received.` },
      { action: 'reject-proof', label: 'Request new proof', confirmation: `Reject the current proof for ${order.order_code} and ask the customer to upload another?` },
    );
  } else if (order.status === 'awaiting_cash_payment') {
    actionButtons.push({
      action: 'verify',
      label: 'Confirm cash (demo)',
      confirmation: `Mark the local demo cash payment for ${order.order_code} as received? No real funds are received.`,
    });
  } else if (order.status === 'paid') {
    actionButtons.push({ action: 'accept', label: 'Accept order', confirmation: `Accept order ${order.order_code}?` });
  } else if (order.status === 'accepted') {
    actionButtons.push({ action: 'prepare', label: 'Start preparing', confirmation: `Mark ${order.order_code} as being prepared?` });
  } else if (order.status === 'preparing') {
    actionButtons.push({ action: 'ready', label: 'Mark ready', confirmation: `Mark ${order.order_code} as ready?` });
  } else if (order.status === 'ready') {
    actionButtons.push({ action: 'complete', label: 'Mark completed', confirmation: `Mark ${order.order_code} as completed?` });
  }
  if (order.status === 'awaiting_verification' && !order.has_payment_proof) {
    const notice = document.createElement('p');
    notice.className = 'basis-full text-sm text-stone-700';
    notice.textContent = 'No proof is attached. Saving an edit returns this order to the payment flow.';
    footer.append(notice);
  }
  if (order.can_edit) actionButtons.push({ action: 'edit', label: 'Edit order', confirmation: '' });
  if (order.can_cancel) actionButtons.push({
    action: 'cancel', label: 'Cancel order',
    confirmation: `Cancel ${order.order_code}? The order will move to the Cancelled view.`,
  });

  actionButtons.filter(({ action }) => staffPermissions.has(actionPermissions[action])).forEach(({ action, label, confirmation, available }) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'inline-flex min-h-11 items-center justify-center rounded-full bg-ark-brown px-5 py-2 text-sm font-semibold text-white';
    button.textContent = label;
    button.dataset.orderAction = action;
    button.dataset.orderCode = order.order_code;
    button.dataset.confirmation = confirmation;
    if (available !== undefined) button.dataset.available = String(available);
    footer.append(button);
  });

  card.append(header, details, itemList, footer);
  return card;
}

function renderOrders(): void {
  if (!ordersContainer || !emptyElement) return;
  const filter = orderFilter?.value ?? 'active';
  const visible = orders.filter(({ status }) => filter === 'all'
    || (filter === 'cancelled' ? status === 'cancelled' : !['cancelled', 'completed', 'reservation_unavailable'].includes(status)));
  ordersContainer.replaceChildren(...visible.map(renderOrder));
  emptyElement.classList.toggle('hidden', visible.length > 0);
}

async function loadOrders(): Promise<void> {
  if (editDialog?.open) return;
  const version = ++refreshVersion;
  const result = await request<{ orders: AdminOrder[]; role?: string; permissions?: string[] }>('/api/admin/orders');
  if (!Array.isArray(result.orders)) throw new Error('The local API returned an invalid order list.');
  if (version !== refreshVersion || editDialog?.open) return;
  if (Array.isArray(result.permissions)) staffPermissions = new Set(result.permissions);
  if (result.role) staffRole = result.role;
  orders = result.orders;
  renderOrders();
}

function editField(name: string): HTMLInputElement | HTMLSelectElement {
  const field = editForm?.elements.namedItem(name);
  if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement) return field;
  throw new Error(`Missing order field: ${name}`);
}

function readEditItems() {
  return Array.from(editItems?.querySelectorAll<HTMLElement>('[data-edit-item]') ?? []).map((row) => ({
    itemId: row.querySelector('select')?.value ?? '',
    quantity: row.querySelector<HTMLInputElement>('[type="number"]')?.valueAsNumber ?? 0,
    note: row.querySelector<HTMLInputElement>('[data-edit-item-note]')?.value ?? '',
  }));
}

function updateEditTotal(): void {
  if (editTotal) {
    const total = readEditItems().reduce((sum, { itemId, quantity }) =>
      sum + (menuPrices.get(itemId) ?? 0) * (Number.isFinite(quantity) ? quantity : 0), 0);
    editTotal.textContent = `Estimated total: ${currency(total)}`;
  }
}

function addEditItem(item?: OrderItem): void {
  if (!editItems || editItems.children.length >= menuConceptItems.length) return;
  const row = document.createElement('div');
  row.dataset.editItem = '';
  row.className = 'grid min-w-0 gap-2 rounded-lg border border-ark-brown/20 p-3 sm:grid-cols-2';
  const select = document.createElement('select');
  select.required = true;
  select.setAttribute('aria-label', 'Menu item');
  select.append(new Option('Choose menu item', ''));
  for (const menuItem of menuConceptItems) {
    select.append(new Option(`${menuItem.name} · ${currency(menuItem.price)}`, menuItem.id));
  }
  select.value = item?.itemId ?? '';
  const quantity = document.createElement('input');
  quantity.type = 'number';
  quantity.required = true;
  quantity.min = '1';
  quantity.max = '20';
  quantity.value = String(item?.quantity ?? 1);
  quantity.setAttribute('aria-label', 'Quantity');
  const note = document.createElement('input');
  note.dataset.editItemNote = '';
  note.maxLength = 500;
  note.value = item?.note ?? '';
  note.placeholder = 'Item note';
  note.setAttribute('aria-label', 'Item note');
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'min-h-11 justify-self-start underline';
  remove.textContent = 'Remove item';
  remove.onclick = () => {
    row.remove();
    updateEditTotal();
    editForm?.querySelector<HTMLButtonElement>('[data-edit-add-item]')?.focus();
  };
  row.append(select, quantity, note, remove);
  editItems.append(row);
  updateEditTotal();
  if (!item) select.focus();
}

function updateReservationFields(): void {
  if (!editReservation) return;
  editReservation.disabled = editField('fulfillment').value !== 'reservation';
  editReservation.classList.toggle('hidden', editReservation.disabled);
}

function openEditor(order: AdminOrder): void {
  if (!editDialog || !editForm || !editItems || !order.can_edit) return;
  editingOrder = order;
  editForm.reset();
  if (editError) editError.textContent = '';
  if (editDescription) editDescription.textContent = order.status === 'cancelled'
    ? `${order.order_code} · This order will stay cancelled after saving.`
    : `${order.order_code} · Saving returns this order to availability review or payment.`;
  for (const [name, value] of Object.entries({
    name: order.customer_name, phone: order.phone ?? '', fulfillment: order.fulfillment,
    paymentMethod: order.payment_method, reservationName: order.reservation_name,
    reservationDate: order.reservation_date, reservationTime: order.reservation_time, partySize: order.party_size,
  })) editField(name).value = value == null ? '' : String(value);
  editField('partySize').setAttribute('max', String(reservationPolicy.maxPartySize));
  editItems.replaceChildren();
  order.items.forEach(addEditItem);
  updateReservationFields();
  editDialog.showModal();
}

orderFilter?.addEventListener('change', renderOrders);
editFieldIfPresent();

function editFieldIfPresent(): void {
  if (!editForm || !editDialog) return;
  editField('fulfillment').addEventListener('change', updateReservationFields);
  editForm.addEventListener('input', updateEditTotal);
  editForm.querySelector('[data-edit-add-item]')?.addEventListener('click', () => addEditItem());
  editForm.querySelector('[data-edit-close]')?.addEventListener('click', () => {
    if (!savingEdit) editDialog.close();
  });
  editDialog.addEventListener('cancel', (event) => {
    if (savingEdit) event.preventDefault();
  });
  editForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const order = editingOrder;
    if (!order || savingEdit) return;
    const items = readEditItems();
    if (!items.length || new Set(items.map(({ itemId }) => itemId)).size !== items.length) {
      if (editError) editError.textContent = 'Choose at least one menu item and use each item only once.';
      return;
    }
    const submitButton = editForm.querySelector<HTMLButtonElement>('[type="submit"]');
    savingEdit = true;
    if (submitButton) submitButton.disabled = true;
    if (editError) editError.textContent = '';
    try {
      await request(`/api/admin/orders/${encodeURIComponent(order.order_code)}/edit`, {
        method: 'POST',
        body: JSON.stringify({
          ...Object.fromEntries(new FormData(editForm)),
          partySize: Number(editField('partySize').value),
          items,
          expectedRevision: order.revision,
        }),
      });
    } catch (error) {
      if (editError) editError.textContent = error instanceof Error ? error.message : 'Could not save the order.';
      return;
    } finally {
      savingEdit = false;
      if (submitButton) submitButton.disabled = false;
    }
    editDialog.close();
    try {
      await loadOrders();
      Array.from(ordersContainer?.querySelectorAll<HTMLButtonElement>('[data-order-action="edit"]') ?? [])
        .find((button) => button.dataset.orderCode === order.order_code)?.focus();
      showMessage(`Changes saved for ${order.order_code}.`);
    } catch {
      showMessage('Changes saved. Refresh to reload the order list.', true);
    }
  });
}

async function showDashboard(session: StaffSession): Promise<void> {
  showSection('dashboard');
  staffRole = session.role ?? 'local admin';
  staffPermissions = new Set(session.permissions ?? localDemoPermissions);
  if (identityElement) identityElement.textContent = `Signed in as ${session.username} · ${staffRole}`;
  await loadOrders();
  window.clearInterval(ordersRefreshTimer);
  ordersRefreshTimer = window.setInterval(() => {
    void loadOrders().catch((error: unknown) => {
      if (__ARK_STAGING__ && error instanceof Error && 'status' in error && [401, 403].includes(Number(error.status))) {
        showSection('login');
      }
      showMessage(error instanceof Error ? error.message : 'Could not refresh orders.', true);
    });
  }, 10000);
}

async function advanceSession(session: StaffSession): Promise<void> {
  if (__ARK_STAGING__ && session.mfaRequired) {
    showSection('mfa');
    const result = await request<{ factorId: string | null }>('/api/admin/mfa/factor');
    factorId = result.factorId;
    mfaEnroll?.classList.toggle('hidden', Boolean(factorId));
    return;
  }
  factorId = null;
  await showDashboard(session);
}

if (__ARK_STAGING__) {
  mfaReplace?.addEventListener('click', async () => {
    if (!window.confirm('Replace this authenticator? You will be signed out and must enroll a new setup key.')) return;
    mfaReplace.disabled = true;
    try {
      await request('/api/admin/mfa/unenroll', { method: 'POST' });
      window.clearInterval(ordersRefreshTimer);
      showSection('login');
      showMessage('Authenticator removed. Sign in again to enroll a new setup key.');
    } catch (error) {
      showMessage(error instanceof Error ? error.message : 'Could not replace your authenticator.', true);
    } finally {
      mfaReplace.disabled = false;
    }
  });
  mfaEnroll?.addEventListener('click', async () => {
    mfaEnroll.disabled = true;
    try {
      const result = await request<{ factorId: string; secret: string }>('/api/admin/mfa/enroll', { method: 'POST' });
      factorId = result.factorId;
      mfaEnroll.classList.add('hidden');
      if (mfaSecret) mfaSecret.textContent = `Add this setup key to your authenticator app: ${result.secret}`;
    } catch (error) {
      showMessage(error instanceof Error ? error.message : 'Could not enroll an authenticator.', true);
    } finally {
      mfaEnroll.disabled = false;
    }
  });
  document.querySelector<HTMLFormElement>('[data-admin-mfa-form]')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!(form instanceof HTMLFormElement) || !form.reportValidity()) return;
    if (!factorId) {
      showMessage('Set up an authenticator first.', true);
      return;
    }
    const button = form.querySelector<HTMLButtonElement>('[type="submit"]');
    if (button) button.disabled = true;
    try {
      const session = await request<StaffSession>('/api/admin/mfa/verify', {
        method: 'POST', body: JSON.stringify({ factorId, code: new FormData(form).get('code') }),
      });
      form.reset();
      await advanceSession(session);
      showMessage('Two-factor verification completed.');
    } catch (error) {
      showMessage(error instanceof Error ? error.message : 'Could not verify your code.', true);
    } finally {
      if (button) button.disabled = false;
    }
  });
}

async function initialize(): Promise<void> {
  try {
    const setup = await request<{ setupNeeded: boolean }>('/api/admin/setup-status');
    if (setup.setupNeeded) {
      showSection('setup');
      return;
    }
    try {
      const session = await request<StaffSession>('/api/admin/session');
      await advanceSession(session);
    } catch (error) {
      showSection('login');
      if (error instanceof Error && !error.message.includes('login required')) showMessage(error.message, true);
    }
  } catch (error) {
    showSection('login');
    showMessage(error instanceof Error ? error.message : 'Could not connect to the local order service.', true);
  }
}

document.querySelector<HTMLFormElement>('[data-admin-setup-form]')?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!(form instanceof HTMLFormElement) || !form.reportValidity()) return;
  const values = new FormData(form);
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]');
  if (button) button.disabled = true;
  try {
    const result = await request<{ username: string }>('/api/admin/setup', {
      method: 'POST',
      body: JSON.stringify({
        username: String(values.get('username') ?? ''),
        password: String(values.get('password') ?? ''),
      }),
    });
    form.reset();
    showMessage('Local admin account created. Keep these demo credentials private on this computer.');
    await showDashboard({ username: result.username });
  } catch (error) {
    showMessage(error instanceof Error ? error.message : 'Could not create the local admin.', true);
  } finally {
    if (button) button.disabled = false;
  }
});

document.querySelector<HTMLFormElement>('[data-admin-login-form]')?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!(form instanceof HTMLFormElement) || !form.reportValidity()) return;
  const values = new FormData(form);
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]');
  if (button) button.disabled = true;
  try {
    const result = await request<StaffSession>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({
        username: String(values.get('username') ?? ''),
        password: String(values.get('password') ?? ''),
      }),
    });
    form.reset();
    showMessage(__ARK_PRODUCTION__ ? 'Signed in to the order dashboard.' : 'Signed in to the local order dashboard.');
    await advanceSession(result);
  } catch (error) {
    showMessage(error instanceof Error ? error.message : 'Could not sign in.', true);
  } finally {
    if (button) button.disabled = false;
  }
});

document.querySelector<HTMLButtonElement>('[data-refresh-orders]')?.addEventListener('click', () => {
  loadOrders().then(
    () => showMessage(__ARK_PRODUCTION__ ? 'Orders refreshed.' : 'Demo orders refreshed. Do not send money or use this dashboard for real transactions.'),
    (error: unknown) => showMessage(error instanceof Error ? error.message : 'Could not load orders.', true),
  );
});

document.querySelectorAll<HTMLButtonElement>('[data-admin-logout]').forEach((button) => button.addEventListener('click', async () => {
  try {
    await request('/api/admin/logout', { method: 'POST' });
    window.clearInterval(ordersRefreshTimer);
    showSection('login');
    showMessage('Signed out.');
  } catch (error) {
    showMessage(error instanceof Error ? error.message : 'Could not sign out.', true);
  }
}));

ordersContainer?.addEventListener('click', (event) => {
  const target = event.target instanceof HTMLElement
    ? event.target.closest<HTMLButtonElement>('button[data-order-action]')
    : null;
  const orderCode = target?.dataset.orderCode;
  const action = target?.dataset.orderAction;
  if (!target || !orderCode || !action) return;
  const order = orders.find((entry) => entry.order_code === orderCode);
  if (!order) return;
  if (action === 'edit') {
    openEditor(order);
    return;
  }
  if (!window.confirm(target.dataset.confirmation ?? `Update order ${orderCode}?`)) return;

  target.disabled = true;
  const body = action === 'availability'
    ? JSON.stringify({ available: target.dataset.available === 'true' })
    : action === 'cancel' ? JSON.stringify({ expectedRevision: order.revision }) : undefined;
  request(`/api/admin/orders/${encodeURIComponent(orderCode)}/${encodeURIComponent(action)}`, {
    method: 'POST',
    ...(body ? { body } : {}),
  }).then(
    () => loadOrders().then(
      () => showMessage(action === 'cancel'
        ? `Order ${orderCode} cancelled. Select Cancelled to view or edit it.`
        : `Order ${orderCode} updated to ${action.replaceAll('-', ' ')}.`),
      (error: unknown) => showMessage(error instanceof Error ? error.message : 'The order was updated but the list could not refresh.', true),
    ),
    (error: unknown) => {
      target.disabled = false;
      showMessage(error instanceof Error ? error.message : 'Could not verify this order.', true);
    },
  );
});

void initialize();

export {};
