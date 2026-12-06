import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  CircleHelp,
  Menu,
  Search,
  ShieldCheck,
  Truck,
  Wrench,
  X,
} from "lucide-react";
import { Enquiry } from "@/components/home/enquiry";
import { Features } from "@/components/home/features";
import { Fitment } from "@/components/home/fitment";
import { Hero } from "@/components/home/hero";
import { Models } from "@/components/home/models";
import { Process } from "@/components/home/process";
import { Reviews } from "@/components/home/reviews";
import { SiteCRM } from "@/site-crm";
import {
  filterCatalogueProducts,
  formatStartingPrices,
  productStockLabel,
  starterCatalogue,
  wheelSizes,
  type CatalogueProduct,
  type CatalogueSortOrder,
  type CatalogueStockFilter,
} from "@/shop-data";
import "./styles.css";
import "./storefront.css";

const navItems = [
  { href: "/", label: "Home" },
  { href: "/shop", label: "Wheels" },
  { href: "/services", label: "Fitment & delivery" },
  { href: "/about", label: "About us" },
  { href: "/contact", label: "Contact" },
];

const pageDetails: Record<string, { title: string; description: string }> = {
  "/": {
    title: "Royal Motors | Premium Alloy Wheels in Harare",
    description: "Explore wheel styles, expert fitment, balancing, and delivery from Royal Motors.",
  },
  "/shop": {
    title: "Shop Wheels | Royal Motors",
    description: "Browse alloy wheel styles and request a fitment check for your vehicle.",
  },
  "/services": {
    title: "Fitment & Delivery | Royal Motors",
    description: "Learn about Royal Motors fitment, balancing, wheel nuts, and nationwide delivery.",
  },
  "/about": {
    title: "About Royal Motors",
    description: "Meet Royal Motors, your Harare wheel and fitment specialists.",
  },
  "/contact": {
    title: "Contact Royal Motors",
    description: "Request wheel options and fitment advice from the Royal Motors workshop.",
  },
  "/admin": {
    title: "Royal Motors CRM",
    description: "Private Royal Motors customer enquiry and catalogue workspace.",
  },
};

function currentPath() {
  const path = window.location.pathname.replace(/\/+$/, "");
  return path || "/";
}

function SiteHeader({ activePath }: { activePath: string }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="site-header">
      <a className="site-brand" href="/" aria-label="Royal Motors home">
        <img src="/logo.png" alt="Royal Motors" />
      </a>
      <button
        className="site-menu-toggle"
        type="button"
        aria-label={menuOpen ? "Close navigation" : "Open navigation"}
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((open) => !open)}
      >
        {menuOpen ? <X size={21} /> : <Menu size={21} />}
      </button>
      <nav className={`site-nav${menuOpen ? " is-open" : ""}`} aria-label="Main navigation">
        {navItems.map((item) => (
          <a
            key={item.href}
            href={item.href}
            aria-current={activePath === item.href ? "page" : undefined}
            onClick={() => setMenuOpen(false)}
          >
            {item.label}
          </a>
        ))}
        <a className="site-nav-cta" href="/shop" onClick={() => setMenuOpen(false)}>
          Browse wheels <ArrowUpRight size={15} />
        </a>
      </nav>
    </header>
  );
}

function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-main">
        <a className="site-footer-brand" href="/">
          <img src="/logo.png" alt="Royal Motors" />
        </a>
        <div>
          <h2>Visit the Harare workshop</h2>
          <p>166A Harare Street, Harare, Zimbabwe</p>
        </div>
        <div className="site-footer-links">
          <a href="/shop">Browse wheels</a>
          <a href="/services">Fitment & delivery</a>
          <a href="/contact">Request options</a>
        </div>
      </div>
      <div className="site-footer-bottom">
        <span>© {new Date().getFullYear()} Royal Motors. All rights reserved.</span>
        <a href="/admin">Staff CRM</a>
      </div>
    </footer>
  );
}

function HomePage() {
  useEffect(() => {
    const nodes = document.querySelectorAll(".reveal");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      nodes.forEach((node) => node.classList.add("is-in"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-in");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -5% 0px" },
    );
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <Hero />
      <div className="home-trust-strip">
        <span><ShieldCheck size={17} /> Trusted workshop fitment</span>
        <span><Wrench size={17} /> Free fitment & balancing</span>
        <span><Truck size={17} /> Delivery across Zimbabwe</span>
      </div>
      <FeaturedProducts />
      <Features />
      <Fitment />
      <Models />
      <Reviews />
      <Process />
      <Enquiry />
    </>
  );
}

function ProductCard({
  product,
  selectedSize,
}: {
  product: CatalogueProduct;
  selectedSize: string;
}) {
  const enquiryUrl = `/?product=${encodeURIComponent(product.name)}${selectedSize ? `&size=${selectedSize}` : ""}#enquire`;
  const stockStatus = product.stockStatus ?? "check-availability";
  const availabilityAction = stockStatus === "out-of-stock" ? "Ask about incoming stock" : "Ask about this style";
  const availableSizes = product.sizes.map((size) => `${size}″`).join(" · ") || "Size on request";
  return (
    <article className="catalogue-card">
      <a className="catalogue-card-image" href={enquiryUrl} aria-label={`Ask about ${product.name}`}>
        <img src={product.image} alt={product.alt} loading="lazy" />
        <span className={`catalogue-card-availability is-${stockStatus}`}>{productStockLabel(stockStatus)}</span>
      </a>
      <div className="catalogue-card-body">
        <p className="catalogue-card-category">{product.category} <span>·</span> {product.style}</p>
        <h2>{product.name}</h2>
        <p className="catalogue-card-summary">{product.summary}</p>
        <div className="catalogue-card-price">
          <span>{product.priceIsSample ? "Sample starting price" : "Starting price"}</span>
          <strong>{formatStartingPrices(product) ?? "Ask for price"}</strong>
          <small>Final price varies by size and fitment.</small>
        </div>
        <div className="catalogue-card-meta">
          <span>{selectedSize ? `Asking about ${selectedSize}″` : availableSizes}</span>
          <span>Delivery: {product.deliveryTime || "Confirm with team"}</span>
        </div>
        <a className="catalogue-card-link" href={enquiryUrl}>
          {availabilityAction} <ArrowRight size={16} />
        </a>
      </div>
    </article>
  );
}

function FeaturedProducts() {
  const [products, setProducts] = useState(starterCatalogue);
  const [catalogueNotice, setCatalogueNotice] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/crm.php?action=products")
      .then(async (response) => {
        if (!response.ok) throw new Error("The live catalogue is temporarily unavailable.");
        const result = (await response.json()) as { success?: boolean; products?: CatalogueProduct[] };
        if (!result.success || !Array.isArray(result.products)) {
          throw new Error("The live catalogue returned an invalid response.");
        }
        if (active) setProducts(result.products.filter((item) => item.active));
      })
      .catch(() => {
        if (active) setCatalogueNotice("Showing sample styles until the live catalogue is available.");
      });

    return () => {
      active = false;
    };
  }, []);

  const featuredProducts = products.filter((product) => product.active).slice(0, 4);
  if (featuredProducts.length === 0) return null;

  return (
    <section className="home-products" aria-labelledby="home-products-title">
      <div className="home-products-heading">
        <div>
          <p className="eyebrow">SHOP THE COLLECTION</p>
          <h2 id="home-products-title">Find your next set.</h2>
          <p>Browse wheel styles and see starting prices in USD and ZWG.</p>
        </div>
        <a className="catalogue-button" href="/shop">Browse all wheels <ArrowRight size={16} /></a>
      </div>
      {catalogueNotice && <p className="catalogue-notice" role="status">{catalogueNotice}</p>}
      <div className="catalogue-grid home-products-grid">
        {featuredProducts.map((product) => (
          <ProductCard key={product.id} product={product} selectedSize="" />
        ))}
      </div>
      <p className="home-products-disclaimer">
        Prices marked as samples are temporary placeholders. Confirm current pricing, size and fitment with our team before ordering.
      </p>
    </section>
  );
}

function ShopPage() {
  const [products, setProducts] = useState(starterCatalogue);
  const [category, setCategory] = useState("All styles");
  const [search, setSearch] = useState("");
  const [selectedSize, setSelectedSize] = useState("");
  const [stockFilter, setStockFilter] = useState<CatalogueStockFilter>("all");
  const [sortOrder, setSortOrder] = useState<CatalogueSortOrder>("featured");
  const [catalogueNotice, setCatalogueNotice] = useState("");

  useEffect(() => {
    const querySize = new URLSearchParams(window.location.search).get("size");
    if (querySize && wheelSizes.includes(querySize as (typeof wheelSizes)[number])) {
      setSelectedSize(querySize);
    }

    let active = true;
    fetch("/api/crm.php?action=products")
      .then(async (response) => {
        if (!response.ok) throw new Error("Live catalogue is temporarily unavailable.");
        const result = (await response.json()) as { success?: boolean; products?: CatalogueProduct[] };
        if (!result.success || !Array.isArray(result.products)) {
          throw new Error("The live catalogue returned an invalid response.");
        }
        if (active) setProducts(result.products.filter((item) => item.active));
      })
      .catch(() => {
        if (active) setCatalogueNotice("Showing our style guide. Ask us to confirm current availability and fitment.");
      });

    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(
    () => ["All styles", ...new Set(products.map((product) => product.category))],
    [products],
  );
  const visibleProducts = useMemo(
    () => filterCatalogueProducts(products, { category, search, size: selectedSize, stock: stockFilter, sort: sortOrder }),
    [products, category, search, selectedSize, stockFilter, sortOrder],
  );

  return (
    <main className="store-page">
      <section className="store-page-hero">
        <p className="eyebrow">ROYAL MOTORS · WHEEL COLLECTION</p>
        <h1>Find the look.<br /><em>We’ll confirm the fit.</em></h1>
        <p>Explore a curated range of wheel styles, then tell us your vehicle and preferred size. Our Harare team will confirm the right fit and current availability before you decide.</p>
        <a className="catalogue-button" href="/#enquire">Get a fitment match <ArrowDown size={16} /></a>
      </section>

      <section className="catalogue-browser" aria-label="Wheel catalogue">
        <div className="catalogue-toolbar">
          <div>
            <p className="eyebrow">THE COLLECTION</p>
            <h2>Products</h2>
          </div>
          <label className="catalogue-search">
            <Search size={17} aria-hidden="true" />
            <input aria-label="Search products" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search products" />
          </label>
        </div>
        <div className="catalogue-filters" aria-label="Filter by wheel style">
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              className={category === item ? "is-active" : ""}
              aria-pressed={category === item}
              onClick={() => setCategory(item)}
            >
              {item}
            </button>
          ))}
        </div>
        <div className="catalogue-filter-controls">
          <label className="catalogue-size-note">
            <span>Your preferred size</span>
            <span className="catalogue-size-select">
              <select id="shop-size" value={selectedSize} onChange={(event) => setSelectedSize(event.target.value)}>
                <option value="">Any size</option>
                {wheelSizes.map((size) => <option key={size} value={size}>{size}″</option>)}
              </select>
              <ChevronDown size={15} aria-hidden="true" />
            </span>
          </label>
          <label className="catalogue-size-note">
            <span>Availability</span>
            <span className="catalogue-size-select">
              <select value={stockFilter} onChange={(event) => setStockFilter(event.target.value as CatalogueStockFilter)}>
                <option value="all">Any availability</option>
                <option value="in-stock">In stock</option>
                <option value="out-of-stock">Out of stock</option>
                <option value="check-availability">Check availability</option>
              </select>
              <ChevronDown size={15} aria-hidden="true" />
            </span>
          </label>
          <label className="catalogue-size-note">
            <span>Sort by</span>
            <span className="catalogue-size-select">
              <select value={sortOrder} onChange={(event) => setSortOrder(event.target.value as CatalogueSortOrder)}>
                <option value="featured">Featured</option>
                <option value="price-low">Price: low to high</option>
                <option value="price-high">Price: high to low</option>
                <option value="name">Name</option>
              </select>
              <ChevronDown size={15} aria-hidden="true" />
            </span>
          </label>
        </div>
        <p className="catalogue-result-count">
          {visibleProducts.length} {visibleProducts.length === 1 ? "product" : "products"} · Size and fitment are confirmed with our team.
        </p>
        {catalogueNotice && <p className="catalogue-notice" role="status">{catalogueNotice}</p>}
        {visibleProducts.length > 0 ? (
          <div className="catalogue-grid">
            {visibleProducts.map((product) => (
              <ProductCard key={product.id} product={product} selectedSize={selectedSize} />
            ))}
          </div>
        ) : (
          <div className="catalogue-empty">
            <CircleHelp size={25} />
            <h3>{products.length === 0 ? "No products are currently listed." : "No products match these filters."}</h3>
            <p>{products.length === 0 ? "Please contact the Royal Motors team to ask about current options." : "Try a different search or clear the selected filters."}</p>
            {products.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setCategory("All styles");
                  setSelectedSize("");
                  setStockFilter("all");
                  setSortOrder("featured");
                }}
              >
                Clear filters
              </button>
            )}
          </div>
        )}
        <p className="catalogue-disclaimer">
          Images show style examples. Wheel sizes, bolt pattern, offset, finish and availability vary by vehicle and stock.
          We confirm these details with you before an order is placed.
        </p>
      </section>
    </main>
  );
}

function ServicesPage() {
  const serviceItems = [
    { icon: Wrench, title: "Professional fitment", text: "Our Harare workshop checks your vehicle and wheel specifications before fitting." },
    { icon: Check, title: "Wheel balancing", text: "Balancing is included with the complete fitment package for a smoother drive." },
    { icon: ShieldCheck, title: "Correct wheel nuts", text: "We help match the correct wheel nuts to the selected rim and vehicle." },
    { icon: Truck, title: "Delivery across Zimbabwe", text: "Delivery can be arranged beyond Harare. Timing and cost are confirmed for your location." },
  ];

  return (
    <main className="store-page">
      <section className="store-page-hero store-page-hero-services">
        <p className="eyebrow">GOOD WHEELS. PROPERLY FITTED.</p>
        <h1>From our workshop<br /><em>to your road.</em></h1>
        <p>Choose your wheel style with confidence. We’ll confirm the fit, take care of the workshop details and help arrange delivery where you need it.</p>
        <a className="catalogue-button" href="/#enquire">Plan my fitment <ArrowRight size={16} /></a>
      </section>
      <section className="service-content">
        <div className="service-intro">
          <p className="eyebrow">FITMENT & DELIVERY</p>
          <h2>Clear advice.<br /><em>No guesswork.</em></h2>
          <p>Wheel fitment depends on your vehicle’s year, model, bolt pattern and clearance. Share what you know and our team will check the details with you before confirming the right option.</p>
        </div>
        <div className="service-grid">
          {serviceItems.map(({ icon: Icon, title, text }) => (
            <article key={title} className="service-card">
              <Icon size={22} />
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
        <div className="delivery-panel">
          <div>
            <p className="eyebrow">DELIVERY, MADE STRAIGHTFORWARD</p>
            <h2>Know what to expect<br /><em>before we dispatch.</em></h2>
          </div>
          <p>Tell us your town or suburb when you request a quote. We’ll confirm the available delivery option, expected timing and any cost before you place your order. Delivery schedules can vary by destination and carrier.</p>
        </div>
        <div className="service-cta">
          <p>Need help with your vehicle details?</p>
          <a className="catalogue-button" href="/contact">Talk to the team <ArrowRight size={16} /></a>
        </div>
      </section>
    </main>
  );
}

function AboutPage() {
  return (
    <main className="store-page">
      <section className="store-page-hero store-page-hero-about">
        <p className="eyebrow">THE ROYAL MOTORS APPROACH</p>
        <h1>Good advice.<br /><em>A better drive.</em></h1>
        <p>Royal Motors helps drivers find wheel styles that suit their vehicle, their budget and Zimbabwe’s roads—with clear fitment advice from our Harare workshop.</p>
        <a className="catalogue-button" href="/shop">Explore wheel styles <ArrowRight size={16} /></a>
      </section>
      <section className="about-content">
        <div className="about-image">
          <img src="/media/stance.jpg" alt="Alloy wheel fitted to a luxury SUV" loading="lazy" />
          <span>THE ROYAL MOTORS LOOK</span>
        </div>
        <div className="about-copy">
          <p className="eyebrow">BUILT AROUND YOUR VEHICLE</p>
          <h2>Style is personal.<br /><em>Fitment is precise.</em></h2>
          <p>We believe choosing new wheels should feel exciting—not complicated. Start with the style you like. Our team helps verify the details that matter: diameter, bolt pattern, offset, clearance and the right hardware.</p>
          <ul>
            <li><Check size={17} /> Straightforward recommendations</li>
            <li><Check size={17} /> Workshop fitment in Harare</li>
            <li><Check size={17} /> Free fitment and balancing with qualifying wheel purchases</li>
          </ul>
          <a className="text-link" href="/contact">Tell us about your vehicle <ArrowRight size={16} /></a>
        </div>
      </section>
    </main>
  );
}

function ContactPage() {
  return (
    <main className="contact-page">
      <section className="contact-intro">
        <p className="eyebrow">WE’RE HERE TO HELP</p>
        <h1>Let’s find your<br /><em>right fit.</em></h1>
        <p>Share your vehicle details and the wheel size you have in mind. Our Harare workshop team will help you check fitment and current options.</p>
        <div className="contact-address">
          <span className="contact-address-icon"><Wrench size={20} /></span>
          <span><strong>Royal Motors Workshop</strong><small>166A Harare Street, Harare, Zimbabwe</small></span>
        </div>
        <a className="text-link" href="https://maps.google.com/?q=166A+Harare+Street%2C+Harare%2C+Zimbabwe" target="_blank" rel="noreferrer">
          View workshop location <ArrowUpRight size={16} />
        </a>
      </section>
      <Enquiry />
    </main>
  );
}

export function Storefront() {
  const path = currentPath();
  const page = pageDetails[path] ? path : "/";
  const pageInfo = pageDetails[page]!;

  useEffect(() => {
    document.title = pageInfo.title;
    const description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (description) description.content = pageInfo.description;
  }, [pageInfo]);

  let content;
  switch (page) {
    case "/shop":
      content = <ShopPage />;
      break;
    case "/services":
      content = <ServicesPage />;
      break;
    case "/about":
      content = <AboutPage />;
      break;
    case "/contact":
      content = <ContactPage />;
      break;
    case "/admin":
      content = <SiteCRM />;
      break;
    default:
      content = <HomePage />;
  }

  return (
    <div className="storefront">
      {page !== "/admin" && <SiteHeader activePath={page} />}
      {content}
      {page !== "/admin" && <SiteFooter />}
    </div>
  );
}
