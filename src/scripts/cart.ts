import { formatMenuPrice, menuConceptItems } from '../data/menu';
import { reservationPolicy } from '../data/reservation';

const storageKey = 'ark-cart-demo-v1';
type CartEntry = { quantity: number; note: string };
type MenuItem = (typeof menuConceptItems)[number];
interface LocalOrderItem {
  itemId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  note: string;
}
interface LocalOrder {
  order_code: string;
  customer_name: string;
  phone: string;
  fulfillment: string;
  reservation_name: string | null;
  reservation_date: string | null;
  reservation_time: string | null;
  party_size: number | null;
  items: LocalOrderItem[];
  total: number;
  payment_method: string;
  status: string;
  created_at: string;
}

const catalog = new Map<string, MenuItem>(
  menuConceptItems.map((item) => [item.id, item]),
);

function loadCart(): Record<string, CartEntry> {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) ?? '{}');
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return {};

    const result: Record<string, CartEntry> = {};
    Object.entries(stored as Record<string, unknown>).forEach(([id, value]) => {
      if (catalog.has(id) && value && typeof value === 'object') {
        const entry = value as { quantity?: unknown; note?: unknown };
        if (
          typeof entry.quantity === 'number'
          && Number.isInteger(entry.quantity)
          && entry.quantity > 0
          && entry.quantity <= 20
        ) {
          result[id] = {
            quantity: entry.quantity,
            note: typeof entry.note === 'string' ? entry.note.slice(0, 500) : '',
          };
        }
      }
    });
    return result;
  } catch {
    return {};
  }
}

let cart = loadCart();

const dialog = document.querySelector<HTMLDialogElement>('#cart-dialog');
const itemsContainer = document.querySelector<HTMLElement>('[data-cart-items]');
const emptyState = document.querySelector<HTMLElement>('[data-cart-empty]');
const subtotalElement = document.querySelector<HTMLElement>('[data-cart-subtotal]');
const itemCountElement = document.querySelector<HTMLElement>('[data-cart-item-count]');
const countElements = document.querySelectorAll<HTMLElement>('[data-cart-count]');
const continueButton = document.querySelector<HTMLButtonElement>('[data-create-reservation]');
const validationElement = document.querySelector<HTMLElement>('[data-cart-validation]');
const reservationForm = document.querySelector<HTMLFormElement>('[data-reservation-demo-form]');
const reservationSection = document.querySelector<HTMLElement>('[data-reservation-section]');
const orderCreatedStep = document.querySelector<HTMLElement>('[data-order-created-step]');
const paymentSummary = document.querySelector<HTMLElement>('[data-checkout-summary]');
const paymentTotal = document.querySelector<HTMLElement>('[data-checkout-total]');
const orderCodeElements = document.querySelectorAll<HTMLElement>('[data-order-code]');
const orderStatusLink = document.querySelector<HTMLAnchorElement>('[data-order-status-link]');
const copyOrderStatusButton = document.querySelector<HTMLButtonElement>('[data-copy-order-status]');
const orderLinkMessage = document.querySelector<HTMLElement>('[data-order-link-message]');
const cartTitle = document.querySelector<HTMLElement>('#cart-title');
let orderCreated = false;
let orderSubmitting = false;
let checkoutError = '';
let checkoutAttempt: { body: string; key: string } | undefined;

function getCartSubtotal(): number {
  return Object.entries(cart).reduce((total, [id, entry]) => {
    const item = catalog.get(id);
    return item ? total + item.price * entry.quantity : total;
  }, 0);
}

function getCartCount(): number {
  return Object.values(cart).reduce((total, entry) => total + entry.quantity, 0);
}

function saveCart(): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(cart));
  } catch {
    // Keep the cart usable for this page session if browser storage is unavailable.
  }
}

function getSelectedFulfillment(): string {
  return reservationForm?.querySelector<HTMLInputElement>('input[name="fulfillment"]:checked')?.value ?? 'dine-in';
}

async function requestLocalApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    const headers = new Headers(init.headers);
    headers.set('Content-Type', 'application/json');
    response = await fetch(path, {
      ...init,
      headers,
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
    const message = body && typeof body === 'object' && 'error' in body && typeof body.error === 'string'
      ? body.error
      : 'The local order request failed.';
    throw new Error(message);
  }
  return body as T;
}

function renderCheckoutSummary(order: LocalOrder): void {
  if (!paymentSummary || !paymentTotal) return;
  paymentSummary.replaceChildren();

  const contact = document.createElement('p');
  contact.className = 'text-stone-600';
  contact.textContent = `${order.customer_name} · ${order.phone}`;
  paymentSummary.append(contact);

  const fulfillmentLine = document.createElement('p');
  fulfillmentLine.className = 'font-semibold text-ark-brown';
  fulfillmentLine.textContent = order.fulfillment === 'reservation'
    ? `Reservation for ${order.reservation_name}, ${order.party_size} ${order.party_size === 1 ? 'guest' : 'guests'}, ${order.reservation_date} at ${order.reservation_time}.`
    : order.fulfillment === 'dine-in' ? 'Dine in' : 'Takeaway';
  paymentSummary.append(fulfillmentLine);

  order.items.forEach((item) => {
    const itemLine = document.createElement('div');
    itemLine.className = 'flex justify-between gap-3 border-t border-ark-brown/10 pt-3';
    const itemDetails = document.createElement('div');
    const itemName = document.createElement('p');
    itemName.textContent = `${item.quantity} × ${item.name}`;
    itemDetails.append(itemName);
    if (item.note) {
      const note = document.createElement('p');
      note.className = 'mt-1 text-xs text-stone-600';
      note.textContent = `Note: ${item.note}`;
      itemDetails.append(note);
    }
    const itemPrice = document.createElement('span');
    itemPrice.className = 'shrink-0';
    itemPrice.textContent = formatMenuPrice(item.lineTotal);
    itemLine.append(itemDetails, itemPrice);
    paymentSummary.append(itemLine);
  });
  paymentTotal.textContent = formatMenuPrice(order.total);
}

function renderCart(): void {
  if (!itemsContainer || !emptyState || !subtotalElement) return;

  itemsContainer.replaceChildren();
  const entries = Object.entries(cart);
  emptyState.hidden = entries.length > 0;

  entries.forEach(([id, entry]) => {
    const item = catalog.get(id);
    if (!item) return;

    const row = document.createElement('article');
    row.className = 'rounded-xl border border-ark-brown/10 bg-white/70 p-3';

    const topRow = document.createElement('div');
    topRow.className = 'flex items-start gap-3';

    const details = document.createElement('div');
    details.className = 'min-w-0 flex-1';
    const name = document.createElement('h3');
    name.className = 'text-sm font-semibold text-ark-brown';
    name.textContent = item.name;
    const price = document.createElement('p');
    price.className = 'mt-1 text-sm text-stone-600';
    price.textContent = formatMenuPrice(item.price);
    details.append(name, price);

    const controls = document.createElement('div');
    controls.className = 'flex shrink-0 items-center gap-1';

    const decrease = document.createElement('button');
    decrease.type = 'button';
    decrease.className = 'inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-ark-brown/20';
    decrease.textContent = '−';
    decrease.setAttribute('aria-label', `Decrease ${item.name}`);
    decrease.dataset.cartDecrease = id;

    const quantityText = document.createElement('span');
    quantityText.className = 'min-w-6 text-center text-sm font-semibold';
    quantityText.textContent = String(entry.quantity);

    const increase = document.createElement('button');
    increase.type = 'button';
    increase.className = 'inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-ark-brown/20';
    increase.textContent = '+';
    increase.setAttribute('aria-label', `Increase ${item.name}`);
    increase.dataset.cartIncrease = id;

    controls.append(decrease, quantityText, increase);
    topRow.append(details, controls);

    const noteLabel = document.createElement('label');
    noteLabel.className = 'mt-3 grid gap-1.5 text-xs font-semibold text-ark-brown';
    noteLabel.append(document.createTextNode(`Note for ${item.name}`));
    const note = document.createElement('input');
    note.type = 'text';
    note.maxLength = 500;
    note.name = `note-${id}`;
    note.className = 'min-h-11 rounded-lg border border-ark-brown/20 bg-white px-3 text-sm font-normal';
    note.placeholder = 'Less sugar, no ice, sauce on the side';
    note.value = entry.note;
    note.dataset.cartNote = id;
    noteLabel.append(note);

    row.append(topRow, noteLabel);
    itemsContainer.append(row);
  });

  const count = getCartCount();
  const subtotal = getCartSubtotal();
  subtotalElement.textContent = formatMenuPrice(subtotal);
  if (itemCountElement) itemCountElement.textContent = `${count} ${count === 1 ? 'item' : 'items'}`;
  countElements.forEach((element) => {
    element.textContent = String(count);
  });

  checkoutError = '';
  updateCheckoutState();
}

function updateCheckoutState(): void {
  const count = getCartCount();
  const subtotal = getCartSubtotal();
  const fulfillment = getSelectedFulfillment();

  if (reservationSection) reservationSection.classList.toggle('hidden', fulfillment !== 'reservation');
  const reservationName = reservationForm?.elements.namedItem('reservationName') as HTMLInputElement | null;
  const reservationDate = reservationForm?.elements.namedItem('reservationDate') as HTMLInputElement | null;
  const reservationTime = reservationForm?.elements.namedItem('reservationTime') as HTMLSelectElement | null;
  const partySize = reservationForm?.elements.namedItem('partySize') as HTMLInputElement | null;
  const customerName = reservationForm?.elements.namedItem('name') as HTMLInputElement | null;
  if (reservationName && customerName && !reservationName.value) {
    reservationName.value = customerName.value;
  }

  const isReservation = fulfillment === 'reservation';
  if (reservationName) reservationName.required = isReservation;
  if (reservationDate) reservationDate.required = isReservation;
  if (reservationTime) reservationTime.required = isReservation;
  if (partySize) partySize.required = isReservation;

  const isReady = count > 0
    && (!isReservation || subtotal >= reservationPolicy.minimumOrderTotal);

  if (continueButton) continueButton.disabled = !isReady || orderSubmitting;
  if (validationElement) {
    if (checkoutError) {
      validationElement.textContent = checkoutError;
    } else if (orderSubmitting) {
      validationElement.textContent = 'Saving your order locally...';
    } else if (count === 0) {
      validationElement.textContent = __ARK_PRODUCTION__
        ? 'Add at least one menu item to continue.'
        : 'Add at least one menu item to continue. This is a local demo.';
    } else if (isReservation && subtotal < reservationPolicy.minimumOrderTotal) {
      const remaining = reservationPolicy.minimumOrderTotal - subtotal;
      validationElement.textContent = `Add ${formatMenuPrice(remaining)} more to meet the reservation minimum.${__ARK_PRODUCTION__ ? '' : ' This is a local demo.'}`;
    } else {
      validationElement.textContent = __ARK_PRODUCTION__
        ? 'Your order is ready. Reservations remain requests until staff confirms availability.'
        : 'Your order is ready for review. No real booking or payment will be made.';
    }
  }
}

function openCart(): void {
  if (!dialog) return;
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
}

function closeCart(): void {
  if (!dialog) return;
  if (typeof dialog.close === 'function') dialog.close();
  else dialog.removeAttribute('open');
}

document.querySelectorAll<HTMLButtonElement>('[data-add-to-cart]').forEach((button) => {
  button.addEventListener('click', () => {
    const id = button.dataset.addToCart;
    if (!id || !catalog.has(id)) return;
    const existing = cart[id];
    cart[id] = {
      quantity: Math.min((existing?.quantity ?? 0) + 1, 20),
      note: existing?.note ?? '',
    };
    saveCart();
    renderCart();
    openCart();
  });
});

document.querySelectorAll<HTMLButtonElement>('[data-open-cart]').forEach((button) => {
  button.addEventListener('click', openCart);
});

document.querySelectorAll<HTMLButtonElement>('[data-close-cart]').forEach((button) => {
  button.addEventListener('click', closeCart);
});

copyOrderStatusButton?.addEventListener('click', () => {
  if (!orderStatusLink || !orderStatusLink.href || orderStatusLink.getAttribute('href') === '#') return;
  if (!navigator.clipboard?.writeText) {
    if (orderLinkMessage) orderLinkMessage.textContent = 'Copy is unavailable here. Open the link, then copy it from the address bar.';
    return;
  }
  void navigator.clipboard.writeText(orderStatusLink.href).then(
    () => {
      if (orderLinkMessage) orderLinkMessage.textContent = 'Private order link copied. Keep it somewhere safe.';
    },
    () => {
      if (orderLinkMessage) orderLinkMessage.textContent = 'Could not copy automatically. Open the link, then copy it from the address bar.';
    },
  );
});

document.querySelector<HTMLButtonElement>('[data-new-order]')?.addEventListener('click', () => {
  orderCreated = false;
  cart = {};
  saveCart();
  reservationForm?.reset();
  orderCreatedStep?.classList.add('hidden');
  reservationForm?.classList.remove('hidden');
  if (orderStatusLink) {
    orderStatusLink.href = '#';
    orderStatusLink.textContent = 'Open order status';
  }
  if (orderLinkMessage) orderLinkMessage.textContent = '';
  if (cartTitle) cartTitle.textContent = 'Your cart';
  setDefaultReservationDate();
  renderCart();
  closeCart();
});

itemsContainer?.addEventListener('click', (event) => {
  const target = event.target instanceof HTMLElement
    ? event.target.closest<HTMLButtonElement>('button[data-cart-decrease], button[data-cart-increase]')
    : null;
  if (!target) return;

  const decreaseId = target.dataset.cartDecrease;
  const increaseId = target.dataset.cartIncrease;
  const id = decreaseId ?? increaseId;
  if (!id || !cart[id]) return;

  if (decreaseId) {
    cart[id].quantity -= 1;
    if (cart[id].quantity <= 0) delete cart[id];
  } else {
    cart[id].quantity = Math.min(cart[id].quantity + 1, 20);
  }

  saveCart();
  renderCart();
});

itemsContainer?.addEventListener('input', (event) => {
  const target = event.target instanceof HTMLInputElement
    ? event.target.closest<HTMLInputElement>('input[data-cart-note]')
    : null;
  if (!target?.dataset.cartNote) return;
  const id = target.dataset.cartNote;
  if (!cart[id]) return;
  cart[id].note = target.value.slice(0, 500);
  saveCart();
});

reservationForm?.addEventListener('change', (event) => {
  const target = event.target;
  if (target instanceof HTMLInputElement && target.name === 'name') {
    const reservationName = reservationForm.elements.namedItem('reservationName') as HTMLInputElement | null;
    if (reservationName && !reservationName.dataset.userEdited) reservationName.value = target.value;
  }
  checkoutError = '';
  updateCheckoutState();
});

reservationForm?.querySelector<HTMLInputElement>('input[name="reservationName"]')?.addEventListener('input', (event) => {
  if (event.target instanceof HTMLInputElement) event.target.dataset.userEdited = 'true';
});

function setDefaultReservationDate(): void {
  const dateInput = document.querySelector<HTMLInputElement>('[data-reservation-date]');
  if (!dateInput) return;
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + reservationPolicy.minimumLeadDays);
  dateInput.min = [
    tomorrow.getFullYear(),
    String(tomorrow.getMonth() + 1).padStart(2, '0'),
    String(tomorrow.getDate()).padStart(2, '0'),
  ].join('-');
  dateInput.value = dateInput.min;
}
setDefaultReservationDate();

reservationForm?.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!reservationForm || !reservationForm.reportValidity() || orderCreated || orderSubmitting) return;

  const fulfillment = getSelectedFulfillment();
  const subtotal = getCartSubtotal();
  if (getCartCount() === 0) return;
  if (fulfillment === 'reservation' && subtotal < reservationPolicy.minimumOrderTotal) return;

  const formData = new FormData(reservationForm);
  const name = String(formData.get('name') ?? '').trim();
  const phone = String(formData.get('phone') ?? '').trim();
  const phoneDigits = phone.replace(/\D/g, '');
  if (name.length < 2 || !/^\d{10,15}$/.test(phoneDigits)) {
    if (validationElement) {
      validationElement.textContent = 'Enter a name of at least 2 characters and a valid phone number (10–15 digits).';
    }
    return;
  }

  let reservationName = '';
  let reservationDate = '';
  let reservationTime = '';
  let partySize = 0;
  if (fulfillment === 'reservation') {
    reservationName = String(formData.get('reservationName') ?? '').trim();
    reservationDate = String(formData.get('reservationDate') ?? '');
    reservationTime = String(formData.get('reservationTime') ?? '');
    partySize = Number(formData.get('partySize'));
    if (reservationName.length < 2 || !reservationDate || !reservationTime
      || !Number.isInteger(partySize) || partySize < 1 || partySize > reservationPolicy.maxPartySize) {
      if (validationElement) validationElement.textContent = 'Complete all reservation details.';
      return;
    }
  }

  checkoutError = '';
  orderSubmitting = true;
  updateCheckoutState();
  const body = JSON.stringify({
      name,
      phone,
      fulfillment,
      reservationName: fulfillment === 'reservation' ? reservationName : undefined,
      reservationDate: fulfillment === 'reservation' ? reservationDate : undefined,
      reservationTime: fulfillment === 'reservation' ? reservationTime : undefined,
      partySize: fulfillment === 'reservation' ? partySize : undefined,
      paymentMethod: 'bca',
      items: Object.entries(cart).map(([itemId, entry]) => ({
        itemId,
        quantity: entry.quantity,
        note: entry.note,
      })),
  });
  if (__ARK_STAGING__ && checkoutAttempt?.body !== body) {
    checkoutAttempt = { body, key: crypto.randomUUID() };
  }
  const checkoutPath = fulfillment === 'reservation' ? '/api/reservations' : '/api/orders';
  void requestLocalApi<{
    orderCode: string;
    receiptToken: string;
    status: string;
    order: LocalOrder;
  }>(checkoutPath, {
    method: 'POST', body,
    headers: __ARK_STAGING__ && checkoutAttempt ? { 'Idempotency-Key': checkoutAttempt.key } : {},
  }).then((result) => {
    checkoutAttempt = undefined;
    orderCreated = true;
    orderCodeElements.forEach((element) => {
      element.textContent = result.order.order_code;
    });
    if (orderStatusLink?.dataset.orderStatusBase) {
      const statusUrl = new URL(orderStatusLink.dataset.orderStatusBase, window.location.origin);
      statusUrl.searchParams.set('code', result.orderCode);
      statusUrl.hash = result.receiptToken;
      orderStatusLink.href = statusUrl.toString();
    }
    if (orderLinkMessage) orderLinkMessage.textContent = 'This private link is required to reopen your order. Do not share it publicly.';
    renderCheckoutSummary(result.order);
    reservationForm.classList.add('hidden');
    orderCreatedStep?.classList.remove('hidden');
    if (cartTitle) cartTitle.textContent = 'Order saved';
    orderCreatedStep?.scrollIntoView({ block: 'start' });
  }).catch((error: unknown) => {
    checkoutError = error instanceof Error ? error.message : 'Could not create the order.';
  }).finally(() => {
    orderSubmitting = false;
    updateCheckoutState();
  });
});

dialog?.addEventListener('click', (event) => {
  if (event.target === dialog) closeCart();
});

renderCart();
