// Static site settings. Everything Dorée edits (products, stock, shipping
// fees, announcement bar, Instagram handle) lives in the database.
export const siteConfig = {
  name: "Dorée",
  tagline: "She who is golden",
  contactEmail: "hello@shopdoree.co",
  currency: "USD",
  locale: "en-US",
};

// Grouped under "Discover" in the menu, so the menu stays short.
export const discoverLinks = [
  { href: "/lookbook", label: "Lookbook" },
  { href: "/guides", label: "Care and guides" },
  { href: "/about", label: "About" },
];
