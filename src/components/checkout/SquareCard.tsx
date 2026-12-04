"use client";

import { useEffect, useRef, useState } from "react";

type TokenResult = { status: string; token?: string; errors?: { message: string }[] };
type SquareCardInstance = { attach: (selector: string) => Promise<void>; tokenize: () => Promise<TokenResult>; destroy: () => Promise<void> };
type SquareWallet = { attach?: (selector: string, options?: Record<string, unknown>) => Promise<void>; tokenize: () => Promise<TokenResult>; destroy: () => Promise<void> };
type PaymentRequest = unknown;
type SquarePayments = {
  card: () => Promise<SquareCardInstance>;
  paymentRequest: (options: { countryCode: string; currencyCode: string; total: { amount: string; label: string } }) => PaymentRequest;
  googlePay: (request: PaymentRequest) => Promise<SquareWallet>;
  applePay: (request: PaymentRequest) => Promise<SquareWallet>;
};
type SquareGlobal = { payments: (appId: string, locationId: string) => SquarePayments };

declare global {
  interface Window {
    Square?: SquareGlobal;
  }
}

function loadScript(src: string) {
  return new Promise<void>((resolve, reject) => {
    if (window.Square) return resolve();
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    const el = existing ?? document.createElement("script");
    el.addEventListener("load", () => resolve());
    el.addEventListener("error", () => reject(new Error("Could not load the card form.")));
    if (!existing) {
      el.src = src;
      el.async = true;
      document.head.appendChild(el);
    }
  });
}

/** The customer closed the Google Pay or Apple Pay sheet: not an error. */
const cancelled = (r: TokenResult) => r.status === "Cancel" || r.status === "Abort";

/**
 * Square Web Payments: Apple Pay and Google Pay buttons (where the device
 * supports them) above the card field. Card and wallet details never touch
 * this site; each gives a one-time token that the server charges.
 */
export function SquareCard({
  appId,
  locationId,
  sandbox,
  amountCents,
  label,
  onReady,
  onWalletToken,
}: {
  appId: string;
  locationId: string;
  sandbox: boolean;
  /** The order total, shown on the Apple Pay and Google Pay sheet. */
  amountCents: number;
  label: string;
  onReady: (tokenize: () => Promise<string>) => void;
  onWalletToken: (token: string) => void;
}) {
  const [error, setError] = useState("");
  const [apple, setApple] = useState<SquareWallet | null>(null);
  const [google, setGoogle] = useState(false);
  const instances = useRef<{ destroy: () => Promise<void> }[]>([]);
  const walletToken = useRef(onWalletToken);
  walletToken.current = onWalletToken;

  useEffect(() => {
    let stopped = false;
    (async () => {
      try {
        await loadScript(sandbox ? "https://sandbox.web.squarecdn.com/v1/square.js" : "https://web.squarecdn.com/v1/square.js");
        if (stopped || !window.Square) return;
        const payments = window.Square.payments(appId, locationId);

        const card = await payments.card();
        await card.attach("#square-card");
        if (stopped) return void card.destroy();
        instances.current.push(card);
        onReady(async () => {
          const result = await card.tokenize();
          if (result.status !== "OK" || !result.token) throw new Error(result.errors?.[0]?.message ?? "Please check your card details.");
          return result.token;
        });

        const request = payments.paymentRequest({
          countryCode: "US",
          currencyCode: "USD",
          total: { amount: (amountCents / 100).toFixed(2), label },
        });
        // Each wallet throws when this device or browser cannot use it; the
        // button is simply not shown then.
        try {
          const g = await payments.googlePay(request);
          if (stopped) return void g.destroy();
          await g.attach?.("#google-pay", { buttonColor: "black", buttonSizeMode: "fill", buttonType: "pay" });
          instances.current.push(g);
          setGoogle(true);
          document.getElementById("google-pay")?.addEventListener("click", async () => {
            const r = await g.tokenize();
            if (r.status === "OK" && r.token) walletToken.current(r.token);
            else if (!cancelled(r)) setError(r.errors?.[0]?.message ?? "Google Pay did not go through. Please try again or use a card.");
          });
        } catch {
          // Google Pay not available here.
        }
        try {
          const a = await payments.applePay(request);
          if (stopped) return void a.destroy();
          instances.current.push(a);
          setApple(a);
        } catch {
          // Apple Pay not available here (not Safari, no card in Wallet, or the domain is not verified yet).
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not load the card form.");
      }
    })();
    return () => {
      stopped = true;
      for (const i of instances.current) void i.destroy();
      instances.current = [];
    };
  }, [appId, locationId, sandbox, amountCents, label, onReady]);

  return (
    <div>
      <div className="space-y-3">
        {apple && (
          <button
            type="button"
            aria-label="Pay with Apple Pay"
            onClick={async () => {
              setError("");
              // Must run straight from the tap, or Safari blocks the sheet.
              const r = await apple.tokenize();
              if (r.status === "OK" && r.token) onWalletToken(r.token);
              else if (!cancelled(r)) setError(r.errors?.[0]?.message ?? "Apple Pay did not go through. Please try again or use a card.");
            }}
            className="block h-12 w-full rounded"
            style={{ WebkitAppearance: "-apple-pay-button", ["-apple-pay-button-type" as string]: "plain", ["-apple-pay-button-style" as string]: "black" } as React.CSSProperties}
          />
        )}
        <div id="google-pay" className={google ? "h-12" : "hidden"} />
      </div>
      {(apple || google) && (
        <p className="label my-5 flex items-center gap-3 text-xs opacity-70">
          <span className="h-px flex-1 bg-line" />or pay by card<span className="h-px flex-1 bg-line" />
        </p>
      )}
      <div id="square-card" className="min-h-[90px]" />
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
    </div>
  );
}
