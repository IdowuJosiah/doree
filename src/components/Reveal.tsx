"use client";

import { useEffect, useRef } from "react";

/**
 * How an element settles into place as it scrolls into view:
 * up (rises), left / right (slides in from that side), unveil (a photo opens
 * out from its centre while easing back to size).
 */
export type RevealEffect = "up" | "left" | "right" | "unveil";

export function Reveal({
  children,
  className = "",
  effect = "up",
  delay = 0,
  as: Tag = "div",
}: {
  children: React.ReactNode;
  className?: string;
  effect?: RevealEffect;
  /** Milliseconds to wait, so items in a row arrive one after another. */
  delay?: number;
  as?: "div" | "li";
}) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) {
      el.classList.add("is-visible");
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.classList.add("is-visible");
          observer.disconnect();
        }
      },
      // Start once the element is a little way into the screen.
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <Tag
      ref={ref as React.Ref<HTMLDivElement & HTMLLIElement>}
      data-effect={effect}
      className={`reveal ${className}`}
      style={delay ? ({ "--reveal-delay": `${delay}ms` } as React.CSSProperties) : undefined}
    >
      {children}
    </Tag>
  );
}
