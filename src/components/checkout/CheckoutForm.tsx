"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ShippingSettings } from "@/lib/data/site";
import { formatPrice } from "@/lib/format";
import { qualifiesForFreeShipping, shippingFeeFor } from "@/lib/pricing";
import { US_STATES } from "@/lib/us-states";
import { useCart } from "../store/Cart";
import { load, save } from "../store/storage";
import { SquareCard } from "./SquareCard";

type Order = { orderId: string; number: number; subtotal: number; discount: number; discountCode: string | null; shippingFee: number; total: number };
type SquareConfig = { appId: string; locationId: string; sandbox: boolean };

/** Checkout step number, highlighted in gold. */
function Step({ n }: { n: number }) {
  return (
    <span aria-hidden="true" className="mr-3 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold font-display text-lg font-bold text-ink">
      {n}
    </span>
  );
}

/** Contact and delivery details remembered for next time (never card details). */
type SavedDetails = {
  email: string;
  name: string;
  fulfillment: "ship" | "pickup";
  address: { line1?: string; line2?: string; city?: string; state?: string; postalCode?: string };
};
const DETAILS_KEY = "doree-checkout-details";

function forget() {
  try {
    window.localStorage.removeItem(DETAILS_KEY);
  } catch {
    // Storage unavailable: nothing was saved.
  }
}

function Input({ label, name, type = "text", autoComplete, required = true, defaultValue }: { label: string; name: string; type?: string; autoComplete?: string; required?: boolean; defaultValue?: string }) {
  return (
    <div>
      <label htmlFor={name} className="label mb-1 block">{label}{!required && <span className="ml-1 normal-case tracking-normal opacity-60">(optional)</span>}</label>
      <input id={name} name={name} type={type} autoComplete={autoComplete} required={required} defaultValue={defaultValue} className="field" />
    </div>
  );
}

export function CheckoutForm({ shipping, square }: { shipping: ShippingSettings; square: SquareConfig }) {
  const { items, subtotal, ready, clear } = useCart();
  const router = useRouter();
  const [state, setState] = useState("");
  const [method, setMethod] = useState<"ship" | "pickup">("ship");
  const pickup = method === "pickup";
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [tokenize, setTokenize] = useState<(() => Promise<string>) | null>(null);
  const onCardReady = useCallback((fn: () => Promise<string>) => setTokenize(() => fn), []);
  // Details from this device or, for a signed-in customer, their last order.
  const [details, setDetails] = useState<SavedDetails | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [remember, setRemember] = useState(true);
  const typed = useRef(false);
  const submitted = useRef<SavedDetails | null>(null);

  useEffect(() => {
    const apply = (d: SavedDetails) => {
      if (typed.current) return; // never overwrite what the customer is typing
      setDetails(d);
      setMethod(d.fulfillment === "pickup" && shipping.pickupEnabled ? "pickup" : "ship");
      setState(d.address.state ?? "");
      setFormKey((k) => k + 1);
    };
    const local = load<SavedDetails | null>(DETAILS_KEY, null);
    if (local?.email) return apply(local);
    let cancelled = false;
    fetch("/api/checkout/details", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!cancelled && j?.details) apply(j.details as SavedDetails);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [shipping.pickupEnabled]);

  if (!ready) return <div className="h-96 animate-pulse bg-cream-deep" aria-hidden="true" />;
  if (items.length === 0 && !order) {
    return (
      <div className="py-12 text-center">
        <p className="font-statement text-2xl font-normal">Your bag is empty.</p>
        <Link href="/shop" className="btn-outline mt-6">Shop now</Link>
      </div>
    );
  }

  // Before the order is created this is an estimate; a discount code can bring
  // the order back under the free-shipping amount.
  const freeShipping = qualifiesForFreeShipping(subtotal, shipping);
  const estimateFee = pickup || freeShipping ? 0 : state ? shippingFeeFor(state, shipping) : null;
  const toFree = shipping.freeShippingMin !== null && !pickup && !freeShipping ? shipping.freeShippingMin - subtotal : 0;
  const shown = order ?? { subtotal, discount: 0, discountCode: null, shippingFee: estimateFee ?? 0, total: subtotal + (estimateFee ?? 0) };
  const paymentsConfigured = Boolean(square.appId && square.locationId);

  // Step 1: the server checks stock, recalculates every price and the
  // shipping fee from the database, and creates the order as pending.
  async function createOrder(form: HTMLFormElement) {
    const f = new FormData(form);
    const body = {
      email: f.get("email"),
      name: f.get("name"),
      fulfillment: method,
      address: pickup
        ? { postalCode: f.get("postalCode") }
        : { line1: f.get("line1"), line2: f.get("line2") || undefined, city: f.get("city"), state: f.get("state"), postalCode: f.get("postalCode") },
      discountCode: String(f.get("discountCode") ?? "").trim() || undefined,
      items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
    };
    const res = await fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error ?? "Something went wrong. Please try again.");
    submitted.current = { email: String(body.email ?? ""), name: String(body.name ?? ""), fulfillment: method, address: body.address as SavedDetails["address"] };
    setOrder(json);
  }

  // Step 2: Square charges the total stored on the order.
  // Card: tokenized here. Apple Pay / Google Pay: the wallet gives the token.
  async function pay(walletToken?: string) {
    if (!order || (!walletToken && !tokenize)) return;
    const sourceId = walletToken ?? (await tokenize!());
    const res = await fetch("/api/checkout/pay", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId: order.orderId, sourceId }) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error ?? "Payment failed. Please try again.");
    // Checked out: remember the details for next time, or forget them.
    if (remember && submitted.current) save(DETAILS_KEY, submitted.current);
    else forget();
    clear();
    router.push(`/order-confirmation?order=${order.orderId}`);
  }

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-12 lg:grid-cols-[1fr_380px] lg:gap-16">
      {/* Order summary: above the form on mobile, beside it on desktop. */}
      <aside className="order-first lg:order-last" aria-label="Order summary">
        <div className="border border-line p-6 lg:sticky lg:top-28">
          <h2 className="font-display text-2xl">Order summary</h2>
          <ul className="mt-4 divide-y divide-line text-sm">
            {items.map((i) => (
              <li key={i.variantId} className="flex justify-between gap-4 py-3">
                <span>{i.name}{i.variantLabel !== "One size" && ` (${i.variantLabel})`} × {i.quantity}</span>
                <span>{formatPrice(i.price * i.quantity)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-1 border-t border-line pt-4 text-sm">
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatPrice(shown.subtotal)}</dd></div>
            {shown.discount > 0 && (
              <div className="flex justify-between text-gold-text"><dt>Discount ({shown.discountCode})</dt><dd>−{formatPrice(shown.discount)}</dd></div>
            )}
            <div className="flex justify-between">
              <dt>{pickup ? "Local pickup" : "Shipping"}</dt>
              <dd>{pickup || ((order || estimateFee !== null) && shown.shippingFee === 0) ? "Free" : order || estimateFee !== null ? formatPrice(shown.shippingFee) : "Choose your state"}</dd>
            </div>
            {!order && toFree > 0 && (
              <p className="text-xs text-gold-text">Add {formatPrice(toFree)} more for free shipping.</p>
            )}
            <div className="flex justify-between pt-2 text-base font-medium"><dt>Total</dt><dd>{formatPrice(shown.total)}</dd></div>
          </dl>
        </div>
      </aside>

      <div>
        {details && !order && (
          <p className="mb-6 text-sm">
            Welcome back. We filled in your details from last time.{" "}
            <button
              type="button"
              className="text-link"
              onClick={() => {
                forget();
                setDetails(null);
                setRemember(false);
                setMethod("ship");
                setState("");
                setFormKey((k) => k + 1);
              }}
            >
              Not you? Clear them
            </button>
          </p>
        )}
        <form
          key={formKey}
          onInput={() => {
            typed.current = true;
          }}
          onSubmit={(e) => {
            e.preventDefault();
            void run(() => createOrder(e.currentTarget));
          }}
        >
          <fieldset disabled={Boolean(order) || busy} className="space-y-8">
            <div className="space-y-4">
              <legend className="flex items-center font-display text-2xl text-gold-heading"><Step n={1} />Contact</legend>
              <Input label="Email" name="email" type="email" autoComplete="email" defaultValue={details?.email} />
            </div>
            <div className="space-y-4">
              <h2 className="flex items-center font-display text-2xl"><Step n={2} />{shipping.pickupEnabled ? "Delivery" : "Shipping address"}</h2>
              {shipping.pickupEnabled && (
                <div role="radiogroup" aria-label="Delivery method" className="grid gap-3 sm:grid-cols-2">
                  {(["ship", "pickup"] as const).map((m) => (
                    <label key={m} className={`flex min-h-[44px] cursor-pointer items-start gap-3 border p-4 ${method === m ? "border-gold bg-cream-deep" : "border-line"}`}>
                      <input type="radio" name="fulfillment" value={m} checked={method === m} onChange={() => setMethod(m)} className="mt-1 h-4 w-4 accent-[var(--gold-text)]" />
                      <span>
                        <span className="block font-medium">{m === "ship" ? "Ship to me" : "Local pickup (Free)"}</span>
                        <span className="block text-sm opacity-80">{m === "ship" ? "Delivered by USPS." : "Katy and Richmond area."}</span>
                      </span>
                    </label>
                  ))}
                </div>
              )}
              {pickup && (
                <div className="border-l-2 border-gold bg-cream-deep p-4 text-sm leading-relaxed">
                  <p>{shipping.pickupNote}</p>
                  <p className="mt-2">
                    See the <Link href="/policies/shipping#local-pickup" target="_blank" className="text-link">Local Pickup policy</Link> on our Shipping Policy page.
                  </p>
                </div>
              )}
              <Input label="Full name" name="name" autoComplete="name" defaultValue={details?.name} />
              {pickup ? (
                <div className="max-w-xs">
                  <Input label="Your ZIP code" name="postalCode" autoComplete="postal-code" defaultValue={details?.address.postalCode} />
                  <p className="mt-1 text-xs opacity-70">Pickup is for ZIP codes {shipping.pickupZips.join(", ")}.</p>
                </div>
              ) : (
                <>
                  <Input label="Address" name="line1" autoComplete="address-line1" defaultValue={details?.address.line1} />
                  <Input label="Apartment, suite" name="line2" autoComplete="address-line2" required={false} defaultValue={details?.address.line2} />
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Input label="City" name="city" autoComplete="address-level2" defaultValue={details?.address.city} />
                    <div>
                      <label htmlFor="state" className="label mb-1 block">State</label>
                      <select id="state" name="state" required autoComplete="address-level1" value={state} onChange={(e) => setState(e.target.value)} className="field">
                        <option value="" disabled>Choose…</option>
                        {US_STATES.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
                      </select>
                    </div>
                    <Input label="ZIP code" name="postalCode" autoComplete="postal-code" defaultValue={details?.address.postalCode} />
                  </div>
                </>
              )}
            </div>
            <div className="max-w-xs">
              <label htmlFor="discountCode" className="label mb-1 block">Discount code<span className="ml-1 normal-case tracking-normal opacity-60">(optional)</span></label>
              <input id="discountCode" name="discountCode" autoComplete="off" autoCapitalize="characters" spellCheck={false} className="field uppercase" />
            </div>
            <label className="flex min-h-[44px] items-center gap-3 text-sm">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4 accent-[var(--gold-text)]" />
              Save my details on this device for next time
            </label>
            {!order && <button type="submit" className="btn-primary w-full sm:w-auto">{busy ? "Checking…" : "Continue to payment"}</button>}
          </fieldset>
        </form>

        {order && (
          <div className="mt-10 space-y-4">
            <div className="flex items-baseline justify-between">
              <h2 className="flex items-center font-display text-2xl"><Step n={3} />Payment</h2>
              <button type="button" className="text-link text-sm" onClick={() => { setOrder(null); setTokenize(null); }}>Edit details</button>
            </div>
            {paymentsConfigured ? (
              <>
                <SquareCard
                  appId={square.appId}
                  locationId={square.locationId}
                  sandbox={square.sandbox}
                  amountCents={order.total}
                  label="Dorée"
                  onReady={onCardReady}
                  onWalletToken={(token) => void run(() => pay(token))}
                />
                <button type="button" disabled={!tokenize || busy} onClick={() => void run(() => pay())} className="btn-primary w-full">
                  {busy ? "Processing…" : `Pay ${formatPrice(order.total)}`}
                </button>
                <p className="text-xs opacity-70">Payments are processed securely by Square.</p>
              </>
            ) : (
              <p role="alert" className="text-sm text-red-800">Card payments are not set up yet.</p>
            )}
          </div>
        )}

        {error && <p role="alert" className="mt-4 text-sm text-red-800">{error}</p>}
      </div>
    </div>
  );
}
