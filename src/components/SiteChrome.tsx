import { listCollections } from "@/lib/data/catalog";
import { getSiteContent } from "@/lib/data/site";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { LaunchGate } from "./LaunchGate";
import { StoreProviders } from "./store/Providers";
import { Teaser } from "./Teaser";

export async function SiteChrome({ children }: { children: React.ReactNode }) {
  const [content, categories] = await Promise.all([getSiteContent(), listCollections("category")]);
  // Product types (Earrings, Rings…) for the menu and the bag's "Keep shopping" links.
  const shopLinks = categories.map((c) => ({ href: `/shop/${c.slug}`, label: c.name }));
  const shop = (
    <>
      <Header announcement={content.announcement.text} shopLinks={shopLinks} />
      <main>{children}</main>
      <Footer instagramUrl={content.instagram.url} />
    </>
  );
  return (
    <StoreProviders shopLinks={shopLinks}>
      {content.teaser.enabled ? (
        <LaunchGate teaser={<Teaser teaser={content.teaser} image={content.teaser.image || content.coming_soon.image}
              imageFrame={content.teaser.image ? content.teaser.imageFrame : content.coming_soon.imageFrame} instagramUrl={content.instagram.url} />}>
          {shop}
        </LaunchGate>
      ) : (
        shop
      )}
    </StoreProviders>
  );
}
