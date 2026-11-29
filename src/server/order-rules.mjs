import { menuConceptItems } from '../data/menu.ts';
import { reservationPolicy } from '../data/reservation.ts';

const menuById = new Map(menuConceptItems.map((item) => [item.id, item]));
export const paymentMethods = new Set(['bca', 'gopay', 'cash']);
const fulfillmentTypes = new Set(['dine-in', 'takeaway', 'reservation']);
export const editableStatuses = new Set([
  'awaiting_availability', 'reservation_unavailable', 'awaiting_payment',
  'awaiting_cash_payment', 'awaiting_verification', 'cancelled',
]);

export class LocalOrderError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function jakartaDate(timestamp) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(timestamp));
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function timeInMinutes(value) {
  if (typeof value !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

export function validateOrderDetails(payload, now = Date.now(), existingCancelledDate = null) {
  const customerName = cleanText(payload?.name);
  const phone = cleanText(payload?.phone).replace(/[^\d]/g, '');
  const fulfillment = payload?.fulfillment;
  const paymentMethod = payload?.paymentMethod;
  if (customerName.length < 2 || customerName.length > 80) {
    throw new LocalOrderError('Name must be between 2 and 80 characters.');
  }
  if (!/^\d{10,15}$/.test(phone)) {
    throw new LocalOrderError('Enter a valid phone number.');
  }
  if (!fulfillmentTypes.has(fulfillment)) {
    throw new LocalOrderError('Choose dine in, takeaway, or reservation.');
  }
  if (!paymentMethods.has(paymentMethod)) {
    throw new LocalOrderError('Choose a supported payment method.');
  }
  if (!Array.isArray(payload.items) || payload.items.length < 1 || payload.items.length > menuConceptItems.length) {
    throw new LocalOrderError('Choose at least one menu item.');
  }

  const seen = new Set();
  const items = payload.items.map((entry) => {
    if (!entry || typeof entry !== 'object') throw new LocalOrderError('One or more menu items are invalid.');
    const item = menuById.get(entry.itemId);
    if (!item || seen.has(entry.itemId) || !Number.isInteger(entry.quantity) || entry.quantity < 1 || entry.quantity > 20) {
      throw new LocalOrderError('One or more menu quantities are invalid.');
    }
    if (typeof entry.note !== 'string' || entry.note.length > 500) {
      throw new LocalOrderError('Order notes must be 500 characters or fewer.');
    }
    seen.add(entry.itemId);
    return {
      itemId: item.id,
      name: item.name,
      quantity: entry.quantity,
      unitPrice: item.price,
      lineTotal: item.price * entry.quantity,
      note: entry.note.trim(),
    };
  });
  const total = items.reduce((sum, item) => sum + item.lineTotal, 0);

  let reservation = {
    reservationName: null,
    reservationDate: null,
    reservationTime: null,
    partySize: null,
  };
  if (fulfillment === 'reservation') {
    const reservationName = cleanText(payload.reservationName);
    const reservationDate = payload.reservationDate;
    const reservationTime = payload.reservationTime;
    const partySize = payload.partySize;
    const time = timeInMinutes(reservationTime);
    const earliest = timeInMinutes(reservationPolicy.bookingStartTime);
    const latest = timeInMinutes(reservationPolicy.latestBookingStart);
    const earliestDate = new Date(`${jakartaDate(now)}T00:00:00Z`);
    earliestDate.setUTCDate(earliestDate.getUTCDate() + reservationPolicy.minimumLeadDays);
    const minimumDate = earliestDate.toISOString().slice(0, 10);
    if (reservationName.length < 2 || reservationName.length > 80) {
      throw new LocalOrderError('Enter a reservation name between 2 and 80 characters.');
    }
    if (!validDate(reservationDate) || (reservationDate < minimumDate && reservationDate !== existingCancelledDate)) {
      throw new LocalOrderError('Choose a valid reservation date at least 1 day ahead.');
    }
    if (time === null || time < earliest || time > latest) {
      throw new LocalOrderError('Choose a reservation start time from 10:00 to 20:00.');
    }
    if (!Number.isInteger(partySize) || partySize < 1 || partySize > reservationPolicy.maxPartySize) {
      throw new LocalOrderError(`Party size must be from 1 to ${reservationPolicy.maxPartySize}.`);
    }
    if (total < reservationPolicy.minimumOrderTotal) {
      throw new LocalOrderError(`Reservation orders require at least Rp ${reservationPolicy.minimumOrderTotal.toLocaleString('id-ID')}.`);
    }
    reservation = { reservationName, reservationDate, reservationTime, partySize };
  }

  return { customerName, phone, fulfillment, paymentMethod, items, total, reservation };
}

export function initialOrderStatus(fulfillment, paymentMethod) {
  return fulfillment === 'reservation'
    ? 'awaiting_availability'
    : paymentMethod === 'cash' ? 'awaiting_cash_payment' : 'awaiting_payment';
}
