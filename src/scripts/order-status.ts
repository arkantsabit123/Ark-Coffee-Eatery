interface OrderItem {
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  note: string;
}

interface CustomerOrder {
  order_code: string;
  customer_name: string;
  phone: string;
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
  verified_at: string | null;
  has_payment_proof: boolean;
}

const messageElement = document.querySelector<HTMLElement>('[data-order-status-message]');
const contentElement = document.querySelector<HTMLElement>('[data-order-status-content]');
const statusLabelElement = document.querySelector<HTMLElement>('[data-status-label]');
const statusDescriptionElement = document.querySelector<HTMLElement>('[data-status-description]');
const orderCodeElement = document.querySelector<HTMLElement>('[data-status-order-code]');
const detailsElement = document.querySelector<HTMLElement>('[data-status-details]');
const itemsElement = document.querySelector<HTMLElement>('[data-status-items]');
const totalElement = document.querySelector<HTMLElement>('[data-status-total]');
const paymentControls = document.querySelector<HTMLElement>('[data-payment-controls]');
const paymentInstructions = document.querySelector<HTMLElement>('[data-status-payment-instructions]');
const cashPaymentNote = document.querySelector<HTMLElement>('[data-cash-payment-note]');
const proofForm = document.querySelector<HTMLFormElement>('[data-payment-proof-form]');
const proofInput = proofForm?.querySelector<HTMLInputElement>('input[name="paymentProof"]');
const proofUploadNote = document.querySelector<HTMLElement>('[data-proof-upload-note]');
const receiptSection = document.querySelector<HTMLElement>('[data-demo-receipt]');
const receiptVerifiedAt = document.querySelector<HTMLElement>('[data-receipt-verified-at]');
const refreshButton = document.querySelector<HTMLButtonElement>('[data-refresh-order-status]');

const orderCode = new URLSearchParams(window.location.search).get('code') ?? '';
const receiptToken = window.location.hash.slice(1);
const statusesWithReceipt = new Set(['paid', 'accepted', 'preparing', 'ready', 'completed']);
let currentOrder: CustomerOrder | null = null;
let currentPaymentInstructions: string | null = null;
let refreshTimer: number | undefined;
let requestInProgress = false;

function showMessage(message: string, isError = false): void {
  if (!messageElement) return;
  messageElement.textContent = message;
  messageElement.classList.toggle('border-red-300', isError);
  messageElement.classList.toggle('bg-red-50', isError);
}

function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    awaiting_availability: 'Checking reservation availability',
    reservation_unavailable: 'Reservation time unavailable',
    awaiting_payment: 'Awaiting payment',
    awaiting_verification: 'Payment proof under review',
    awaiting_cash_payment: 'Awaiting cash at café',
    paid: 'Payment verified — order awaiting acceptance',
    accepted: 'Order accepted',
    preparing: 'Being prepared',
    ready: 'Ready',
    completed: 'Completed',
    cancelled: 'Cancelled',
  };
  return labels[status] ?? status.replaceAll('_', ' ');
}

function statusDescription(order: CustomerOrder): string {
  if (__ARK_PRODUCTION__) {
    const productionDescriptions: Record<string, string> = {
      awaiting_availability: 'Staff will check the requested reservation date and time before payment. Do not transfer yet.',
      reservation_unavailable: 'Staff marked the requested reservation time unavailable. No payment is due.',
      awaiting_payment: 'Use the manual-transfer instructions below, then upload the matching proof for staff review.',
      awaiting_verification: 'The proof was uploaded. Authorized staff must verify it manually.',
      paid: 'Payment was verified. Staff still needs to accept the order.',
      accepted: 'Staff accepted this order. The next update will show preparation progress.',
      preparing: 'Your order is being prepared.',
      ready: 'Your order is ready.',
      completed: 'Staff marked this order completed.',
      cancelled: 'Staff cancelled this order.',
    };
    return productionDescriptions[order.status] ?? 'Order status is available below.';
  }
  const descriptions: Record<string, string> = {
    awaiting_availability: 'Staff will check the requested reservation date and time before payment. Do not pay yet.',
    reservation_unavailable: 'Staff marked the requested reservation time unavailable. No payment is due in this local demo.',
    awaiting_payment: 'Choose a payment method below. Transfer proof can be uploaded here; the demo will not process real payments.',
    awaiting_verification: 'The proof file was uploaded. Staff must review it manually in the local admin dashboard.',
    awaiting_cash_payment: 'Show the order code and pay cash at the café. Staff must confirm cash in the local admin dashboard.',
    paid: 'Payment has been marked verified in the demo. Staff still needs to explicitly accept the order.',
    accepted: 'Staff accepted this order. The next update will show preparation progress.',
    preparing: 'Staff marked this order as being prepared.',
    ready: 'Staff marked this order ready. Dine-in and takeaway handoff details are not part of this demo.',
    completed: 'Staff marked this order completed.',
    cancelled: 'Staff cancelled this local demo order. No payment is due.',
  };
  return descriptions[order.status] ?? 'Order status is available below.';
}

function currency(value: number): string {
  return `Rp ${value.toLocaleString('id-ID')}`;
}

function dateTimeLabel(value: string): string {
  return new Intl.DateTimeFormat('en-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(value)) + ' WIB';
}

function appendDetail(label: string, value: string): void {
  if (!detailsElement) return;
  const row = document.createElement('div');
  row.className = 'grid gap-1';
  const term = document.createElement('dt');
  term.className = 'text-stone-600';
  term.textContent = label;
  const description = document.createElement('dd');
  description.className = 'font-medium text-ark-ink';
  description.textContent = value;
  row.append(term, description);
  detailsElement.append(row);
}

function renderOrder(order: CustomerOrder): void {
  if (!contentElement || !statusLabelElement || !statusDescriptionElement || !orderCodeElement
    || !detailsElement || !itemsElement || !totalElement) return;
  currentOrder = order;
  contentElement.classList.remove('hidden');
  orderCodeElement.textContent = order.order_code;
  statusLabelElement.textContent = statusLabel(order.status);
  statusDescriptionElement.textContent = statusDescription(order);
  detailsElement.replaceChildren();
  appendDetail('Customer', order.customer_name);
  appendDetail('Phone', order.phone);
  appendDetail('Order type', order.fulfillment === 'reservation'
    ? 'Reservation'
    : order.fulfillment === 'dine-in' ? 'Dine in' : 'Takeaway');
  appendDetail('Placed', dateTimeLabel(order.created_at));
  appendDetail('Payment method', order.payment_method.toUpperCase());
  if (order.fulfillment === 'reservation') {
    appendDetail('Reservation name', order.reservation_name ?? '');
    appendDetail('Reservation time', `${order.reservation_date ?? ''} at ${order.reservation_time ?? ''}`);
    appendDetail('Party size', `${order.party_size ?? ''} people`);
  }

  itemsElement.replaceChildren();
  order.items.forEach((item) => {
    const row = document.createElement('div');
    row.className = 'flex justify-between gap-3';
    const description = document.createElement('div');
    const name = document.createElement('p');
    name.className = 'font-medium text-ark-ink';
    name.textContent = `${item.quantity} × ${item.name}`;
    description.append(name);
    if (item.note) {
      const note = document.createElement('p');
      note.className = 'mt-1 text-xs text-stone-600';
      note.textContent = `Note: ${item.note}`;
      description.append(note);
    }
    const price = document.createElement('span');
    price.className = 'shrink-0';
    price.textContent = currency(item.lineTotal);
    row.append(description, price);
    itemsElement.append(row);
  });
  totalElement.textContent = currency(order.total);

  const canChoosePayment = ['awaiting_payment', 'awaiting_cash_payment'].includes(order.status);
  paymentControls?.classList.toggle('hidden', !canChoosePayment);
  document.querySelectorAll<HTMLInputElement>('input[name="status-payment-method"]').forEach((input) => {
    input.checked = input.value === order.payment_method;
    input.disabled = !canChoosePayment || requestInProgress;
  });
  if (paymentInstructions) {
    const instructions: Record<string, string> = __ARK_PRODUCTION__ ? {
      bca: currentPaymentInstructions ?? 'Transfer instructions are temporarily unavailable. Do not transfer; contact us on WhatsApp.',
    } : __ARK_STAGING__ ? {
      bca: 'BCA simulation. Upload a synthetic file to test proof review.',
      gopay: 'GoPay simulation. Upload a synthetic file to test proof review.',
      cash: 'Cash simulation. Staff confirms the test payment from the admin dashboard.',
    } : {
      bca: `BCA transfer: 6250649621. Use ${order.order_code} as the transfer reference. Local demo only—do not send money.`,
      gopay: `GoPay: 081295709620. Keep ${order.order_code} with the transfer proof. Local demo only—do not send money.`,
      cash: `Pay cash at the café counter and show order code ${order.order_code}. This local demo does not record real payments.`,
    };
    paymentInstructions.textContent = instructions[order.payment_method] ?? 'Choose a payment method.';
  }
  cashPaymentNote?.classList.toggle('hidden', order.payment_method !== 'cash' || !canChoosePayment);
  const canUploadProof = order.status === 'awaiting_payment' && order.payment_method !== 'cash';
  proofForm?.classList.toggle('hidden', !canUploadProof);
  if (proofUploadNote) {
    proofUploadNote.textContent = order.has_payment_proof
      ? 'A payment proof has been received and is awaiting staff review.'
      : __ARK_PRODUCTION__
        ? 'Files are private and accessible only to authorized payment staff.'
        : 'Files are accessible only to authorized staff. Upload synthetic files only.';
  }
  receiptSection?.classList.toggle('hidden', !statusesWithReceipt.has(order.status));
  if (receiptVerifiedAt) {
    receiptVerifiedAt.textContent = order.verified_at
      ? `Payment verification recorded: ${dateTimeLabel(order.verified_at)}.`
      : '';
  }
}

async function requestApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${receiptToken}`,
        ...init.headers,
      },
    });
  } catch {
    throw new Error(__ARK_PRODUCTION__
      ? 'Ordering is temporarily unavailable. Please contact us on WhatsApp.'
      : 'Local order service is unavailable. Start npm run dev:order-api in another terminal.');
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error('The local order service returned an invalid response.');
  }
  if (!response.ok) {
    const errorMessage = body && typeof body === 'object' && 'error' in body && typeof body.error === 'string'
      ? body.error
      : 'The local order request failed.';
    throw new Error(errorMessage);
  }
  return body as T;
}

async function refreshOrderStatus(): Promise<void> {
  if (!orderCode || !receiptToken || requestInProgress) return;
  try {
    const result = await requestApi<{ status: string; order: CustomerOrder; paymentInstructions?: string | null }>(
      `/api/orders/${encodeURIComponent(orderCode)}/status`,
    );
    if (!result.order || result.order.order_code !== orderCode || result.order.status !== result.status) {
      throw new Error('The local order service returned an invalid order status.');
    }
    currentPaymentInstructions = result.paymentInstructions ?? null;
    renderOrder(result.order);
    showMessage(`Updated: ${statusLabel(result.status)}.`);
  } catch (error) {
    showMessage(error instanceof Error ? error.message : 'Could not load this order.', true);
  }
}

document.querySelectorAll<HTMLInputElement>('input[name="status-payment-method"]').forEach((input) => {
  input.addEventListener('change', async () => {
    if (!currentOrder || !['awaiting_payment', 'awaiting_cash_payment'].includes(currentOrder.status)) return;
    const previousMethod = currentOrder.payment_method;
    requestInProgress = true;
    try {
      const result = await requestApi<{ status: string; paymentMethod: string }>(
        `/api/orders/${encodeURIComponent(orderCode)}/payment-method`,
        { method: 'PATCH', body: JSON.stringify({ paymentMethod: input.value }) },
      );
      if (currentOrder) {
        currentOrder.payment_method = result.paymentMethod;
        currentOrder.status = result.status;
      }
      showMessage('Payment method updated.');
    } catch (error) {
      const previousInput = document.querySelector<HTMLInputElement>(`input[name="status-payment-method"][value="${previousMethod}"]`);
      if (previousInput) previousInput.checked = true;
      showMessage(error instanceof Error ? error.message : 'Could not update payment method.', true);
    } finally {
      requestInProgress = false;
      if (currentOrder) renderOrder(currentOrder);
    }
  });
});

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

proofForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const file = proofInput?.files?.[0];
  if (!file || !currentOrder || currentOrder.status !== 'awaiting_payment' || currentOrder.payment_method === 'cash') return;
  const maxProofMB = __ARK_STAGING__ ? 3 : 5;
  if (file.size === 0 || file.size > maxProofMB * 1024 * 1024) {
    showMessage(`Choose a non-empty JPEG, PNG, or PDF file up to ${maxProofMB} MB.`, true);
    return;
  }
  if (!['image/jpeg', 'image/png', 'application/pdf'].includes(file.type)) {
    showMessage('Choose a JPEG, PNG, or PDF file.', true);
    return;
  }

  const submitButton = proofForm.querySelector<HTMLButtonElement>('[data-upload-payment-proof]');
  if (submitButton) submitButton.disabled = true;
  requestInProgress = true;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const result = await requestApi<{ status: string }>(
      `/api/orders/${encodeURIComponent(orderCode)}/payment-proof`,
      { method: 'POST', body: JSON.stringify({ fileBase64: toBase64(bytes) }) },
    );
    proofForm.reset();
    currentOrder.status = result.status;
    currentOrder.has_payment_proof = true;
    showMessage(`Payment proof uploaded. Status: ${statusLabel(result.status)}.`);
  } catch (error) {
    showMessage(error instanceof Error ? error.message : 'Could not upload this payment proof.', true);
  } finally {
    requestInProgress = false;
    if (submitButton) submitButton.disabled = false;
    if (currentOrder) renderOrder(currentOrder);
  }
});

refreshButton?.addEventListener('click', () => {
  void refreshOrderStatus();
});

if (!/^ARK-[A-Z0-9-]{8,40}$/.test(orderCode) || !/^[A-Za-z0-9_-]{40,50}$/.test(receiptToken)) {
  showMessage('This private order link is incomplete or invalid. Return to checkout and copy the full link.', true);
} else {
  void refreshOrderStatus();
  refreshTimer = window.setInterval(() => {
    void refreshOrderStatus();
  }, 5000);
}

window.addEventListener('pagehide', () => {
  window.clearInterval(refreshTimer);
});

export {};
