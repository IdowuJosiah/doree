import type { Metadata } from "next";
import Link from "next/link";
import { Reveal } from "@/components/Reveal";
import { stagger } from "@/lib/stagger";
import { Shaped, type Shape } from "@/components/Shaped";
import { getSiteContent } from "@/lib/data/site";

export const metadata: Metadata = { title: "Lookbook" };
export const revalidate = 60;

const shapes: Shape[] = ["rect", "arch", "arch", "quarter", "rect", "quarter-mirror"];

export default async function LookbookPage() {
  const { lookbook } = await getSiteContent();
  return (
    <section className="section container-page">
      <div className="relative mb-12">
        <h1 className="display-xl">Lookbook</h1>
        <p className="script-line mt-3">Worn and loved</p>
      </div>
      {lookbook.photos.length === 0 ? (
        <p>New photos are coming soon.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 lg:grid-cols-3 lg:gap-6">
          {lookbook.photos.map((p, i) => {
            const tile = <Shaped image={{ src: p.url, alt: p.alt, objectPosition: p.position }} shape={shapes[i % shapes.length]} />;
            return (
              <li key={`${p.url}-${i}`}>
                <Reveal effect="unveil" delay={stagger(i, 3, 180)}>
                  {p.productSlug ? (
                    <Link href={`/product/${p.productSlug}`} className="zoom block" aria-label={`${p.alt}, view the piece`}>{tile}</Link>
                  ) : (
                    tile
                  )}
                </Reveal>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
