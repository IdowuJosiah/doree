"use client";

import { CartProvider } from "./Cart";
import { CartDrawer } from "./CartDrawer";
import { ToastProvider } from "./Toast";
import { WishlistProvider } from "./Wishlist";

export function StoreProviders({ children, shopLinks }: { children: React.ReactNode; shopLinks: { href: string; label: string }[] }) {
  return (
    <ToastProvider>
      <WishlistProvider>
        <CartProvider>
          {children}
          <CartDrawer shopLinks={shopLinks} />
        </CartProvider>
      </WishlistProvider>
    </ToastProvider>
  );
}
