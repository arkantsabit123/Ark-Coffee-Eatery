import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';

const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
const privacyHtml = await readFile(new URL('../dist/privacy/index.html', import.meta.url), 'utf8');
const adminHtml = await readFile(new URL('../dist/admin/index.html', import.meta.url), 'utf8');
const orderStatusHtml = await readFile(new URL('../dist/order-status/index.html', import.meta.url), 'utf8');
const buildAssets = await readdir(new URL('../dist/_astro/', import.meta.url));
const builtScripts = await Promise.all(
  buildAssets
    .filter((name) => name.endsWith('.js'))
    .map((name) => readFile(new URL(`../dist/_astro/${name}`, import.meta.url), 'utf8')),
);
const cartDrawer = await readFile(new URL('../src/components/CartDrawer.astro', import.meta.url), 'utf8');
const cartScript = await readFile(new URL('../src/scripts/cart.ts', import.meta.url), 'utf8');
const orderStatusPage = await readFile(new URL('../src/pages/order-status.astro', import.meta.url), 'utf8');
const orderStatusScript = await readFile(new URL('../src/scripts/order-status.ts', import.meta.url), 'utf8');
const adminScript = await readFile(new URL('../src/scripts/admin-orders.ts', import.meta.url), 'utf8');
const menuComponent = await readFile(new URL('../src/components/MenuSection.astro', import.meta.url), 'utf8');
const headerComponent = await readFile(new URL('../src/components/SiteHeader.astro', import.meta.url), 'utf8');

test('renders all 11 page regions in the documented order', () => {
  const regions = [...html.matchAll(/data-page-region="([^"]+)"/g)].map((match) => match[1]);

  assert.deepEqual(regions, [
    'navbar',
    'hero',
    'proof',
    'features',
    'menu',
    'steps',
    'gallery',
    'location',
    'faq',
    'reservation',
    'footer',
  ]);
});

test('makes the skip-link target focusable', () => {
  assert.match(html, /<main id="main-content" tabindex="-1">/i);
});

test('shows all four menu categories, 14 approved items, and six gallery images', () => {
  for (const name of [
    'Espresso', 'Americano', 'Latte', 'Kopi Susu Gula Aren',
    'Matcha Latte', 'Chocolate', 'Lemon Tea',
    'Nasi Goreng Ark', 'Chicken Sandwich', 'Beef Burger', 'Pasta Aglio Olio',
    'Croissant', 'Cinnamon Roll', 'Banana Bread',
  ]) {
    assert.match(html, new RegExp(name));
  }
  assert.equal((html.match(/id="gallery-photo-/g) ?? []).length, 6);
  assert.equal((html.match(/<img/g) ?? []).length, 22);
});

test('keeps the local cart and payment demo out of the production static build', () => {
  assert.doesNotMatch(html, /data-add-to-cart=|id="cart-dialog"|6250649621|081295709620/i);
  assert.doesNotMatch(adminHtml, /data-admin-setup-form|data-admin-login-form|data-admin-mfa|data-admin-orders/);
  assert.doesNotMatch(orderStatusHtml, /data-order-status-content|payment proof|6250649621|081295709620/i);
  assert.doesNotMatch(builtScripts.join('\n'), /data-admin-setup-form|data-admin-login-form|\/api\/admin\/(setup|mfa)|\/api\/orders|6250649621|081295709620/i);
  assert.match(menuComponent, /import\.meta\.env\.DEV/);
  assert.match(headerComponent, /import\.meta\.env\.DEV/);
  assert.match(cartDrawer, /Customer details/i);
  assert.match(cartDrawer, /Phone number/i);
  assert.match(cartDrawer, /How would you like to order\?/i);
  assert.match(cartDrawer, /Dine in/i);
  assert.match(cartDrawer, /Takeaway/i);
  assert.match(cartDrawer, /Reservation details/i);
  assert.match(cartDrawer, /data-order-status-link/);
  assert.match(cartDrawer, /data-copy-order-status/);
  assert.match(cartScript, /\/api\/orders/);
  assert.match(cartScript, /\/api\/reservations/);
  assert.match(cartScript, /result\.receiptToken/);
  assert.match(orderStatusPage, /data-payment-proof-form/);
  assert.match(orderStatusScript, /BCA transfer: 6250649621/);
  assert.match(orderStatusScript, /GoPay: 081295709620/);
  assert.match(orderStatusScript, /\/payment-proof/);
  assert.match(orderStatusScript, /\/status/);
  assert.match(orderStatusScript, /data-demo-receipt/);
  assert.match(adminScript, /data-order-action/);
  assert.match(cartScript, /phoneDigits = phone\.replace\(/);
  assert.doesNotMatch(cartScript, /simulate-verification|generateDemoOrderCode|payment-notice/);
});

test('uses the approved WhatsApp number and does not activate data collection', () => {
  assert.match(html, /wa\.me\/6281295709620/i);
  assert.doesNotMatch(html, /<form[^>]+(?:action|method)=/i);
  assert.doesNotMatch(html, /gtag\(|googletagmanager/i);
  assert.match(html, /application\/ld\+json/i);
});

test('uses descriptive public metadata and canonical GitHub Pages URL', () => {
  const description = html.match(/<meta name="description" content="([^"]+)"/i)?.[1];

  assert.ok(description);
  assert.ok(description.length >= 120 && description.length <= 160);
  assert.match(html, /<meta name="robots" content="index, follow"/i);
  assert.match(html, /rel="canonical" href="https:\/\/arkantsabit123\.github\.io\/Ark-Coffee-Eatery\/"/i);
});

test('uses the approved About Ark copy', () => {
  assert.match(html, /About Ark Coffee &amp; Eatery/i);
  assert.match(html, /We look forward to welcoming you/i);
  assert.match(html, /Ark Coffee &amp; Eatery is where specialty coffee meets comfort food/i);
  assert.match(html, /Explore the menu, check our opening hours/i);
});

test('shows the approved full-payment reservation policy without a live local demo', () => {
  assert.match(html, /no later than 1 day before arrival/i);
  assert.match(html, /start times are 10:00–20:00/i);
  assert.match(html, /bookings must end by 22:00/i);
  assert.match(html, /pre-order of at least Rp 250\.000 per reservation/i);
  assert.match(html, /full payment is due/i);
  assert.match(html, /manually verifying payment proof within 30 minutes/i);
  assert.match(html, /prices include tax/i);
  assert.match(html, /no-shows after 1 hour without contact forfeit payment/i);
  assert.match(html, /payment is refunded in full/i);
  assert.match(html, /this website does not process or automatically verify payments/i);
  assert.doesNotMatch(html, /Offline reservation prototype/i);
  assert.doesNotMatch(html, /50% down payment/i);
  assert.equal((html.match(/<details class=/g) ?? []).length, 5);
});

test('explains the public privacy policy and local-only prototype handling', () => {
  assert.match(privacyHtml, /public static website does not store reservation data/i);
  assert.match(privacyHtml, /No payment gateway is connected/i);
  assert.match(privacyHtml, /SQLite file on the developer's computer/i);
  assert.match(privacyHtml, /\.local\/orders\.sqlite/);
  assert.match(privacyHtml, /\.local\/payment-proofs/);
  assert.match(privacyHtml, /12 months/i);
});

test('includes public SEO and privacy assets', () => {
  assert.match(html, /<meta property="og:image" content="[^"]+\/og-image\.png"/i);
  assert.match(html, /<meta name="twitter:card" content="summary_large_image"/i);
  assert.match(html, /<link rel="canonical" href="https:\/\/arkantsabit123\.github\.io\/Ark-Coffee-Eatery\/"/i);
  assert.match(html, /href="\/Ark-Coffee-Eatery\/privacy\/"/i);
});
