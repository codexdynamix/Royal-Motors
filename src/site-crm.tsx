import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowUpRight,
  Box,
  Check,
  ChevronDown,
  CircleAlert,
  ClipboardList,
  LogOut,
  PackagePlus,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import {
  formatStartingPrices,
  productStockLabel,
  starterCatalogue,
  wheelSizes,
  type CatalogueProduct,
} from "./shop-data";

type LeadStatus = "New" | "Contacted" | "Quoted" | "Won" | "Closed";

type EnquiryRecord = {
  id: string;
  createdAt: string;
  name: string;
  phone: string;
  make: string;
  yearModel: string;
  inches: string;
  holes: string;
  tyreSizes: string;
  notes: string;
  status: LeadStatus;
};

type CRMResponse = {
  success?: boolean;
  configured?: boolean;
  authenticated?: boolean;
  csrf?: string;
  user?: { email: string };
  leads?: EnquiryRecord[];
  products?: CatalogueProduct[];
  message?: string;
};

type ProductImageResponse = CRMResponse & { image?: string };

const LEAD_STATUSES: LeadStatus[] = ["New", "Contacted", "Quoted", "Won", "Closed"];
const WHEEL_IMAGES = [
  { value: "/media/slide-1.jpg", label: "Brushed silver deep dish" },
  { value: "/media/slide-2.jpg", label: "Satin bronze Y-spoke" },
  { value: "/media/slide-3.jpg", label: "Silver multi-spoke" },
  { value: "/media/stance.jpg", label: "Luxury SUV fitment" },
];
const DEFAULT_PRODUCT_SIZES: string[] = [...wheelSizes];

async function crmRequest(
  action: string,
  options: { method?: "GET" | "POST"; csrf?: string; body?: Record<string, unknown> } = {},
): Promise<CRMResponse> {
  const method = options.method ?? "GET";
  const response = await fetch(`/api/crm.php?action=${encodeURIComponent(action)}`, {
    method,
    headers: {
      ...(method === "POST" ? { "Content-Type": "application/json" } : {}),
      ...(options.csrf ? { "X-CSRF-Token": options.csrf } : {}),
    },
    body: method === "POST" ? JSON.stringify(options.body ?? {}) : undefined,
    credentials: "same-origin",
  });
  let result: CRMResponse;
  try {
    result = (await response.json()) as CRMResponse;
  } catch {
    throw new Error("The CRM service returned an unreadable response.");
  }
  if (!response.ok || !result.success) {
    throw new Error(result.message || "The CRM request could not be completed.");
  }
  return result;
}

async function uploadProductImage(file: File, csrf: string): Promise<string> {
  const form = new FormData();
  form.append("image", file);
  const response = await fetch("/api/crm.php?action=upload-product-image", {
    method: "POST",
    headers: { "X-CSRF-Token": csrf },
    body: form,
    credentials: "same-origin",
  });
  let result: ProductImageResponse;
  try {
    result = (await response.json()) as ProductImageResponse;
  } catch {
    throw new Error("The photo service returned an unreadable response.");
  }
  if (!response.ok || !result.success || !result.image) {
    throw new Error(result.message || "The product photo could not be uploaded.");
  }
  return result.image;
}

function formatLeadDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en-ZW", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function SiteCRM() {
  const [booting, setBooting] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [csrf, setCsrf] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"enquiries" | "catalogue">("enquiries");
  const [leads, setLeads] = useState<EnquiryRecord[]>([]);
  const [products, setProducts] = useState<CatalogueProduct[]>(starterCatalogue);
  const [search, setSearch] = useState("");
  const [savingId, setSavingId] = useState("");
  const [productFormOpen, setProductFormOpen] = useState(false);
  const [productBusy, setProductBusy] = useState(false);
  const [editingProductId, setEditingProductId] = useState("");
  const [productImageFile, setProductImageFile] = useState<File | null>(null);
  const [productImagePreview, setProductImagePreview] = useState("");
  const [productDraft, setProductDraft] = useState({
    name: "",
    style: "",
    category: "Multi-spoke",
    image: WHEEL_IMAGES[0]!.value,
    alt: "",
    summary: "",
    startingPriceUsd: "",
    startingPriceZwg: "",
    priceIsSample: true,
    stockStatus: "check-availability" as CatalogueProduct["stockStatus"],
    deliveryTime: "Confirm with team",
    sizes: [...DEFAULT_PRODUCT_SIZES],
  });

  useEffect(() => {
    if (!productImageFile) {
      setProductImagePreview("");
      return;
    }
    const preview = URL.createObjectURL(productImageFile);
    setProductImagePreview(preview);
    return () => URL.revokeObjectURL(preview);
  }, [productImageFile]);

  async function loadCRM() {
    const data = await crmRequest("data");
    setLeads(data.leads ?? []);
    setProducts(data.products ?? starterCatalogue);
  }

  useEffect(() => {
    let active = true;
    crmRequest("bootstrap")
      .then(async (result) => {
        if (!active) return;
        setCsrf(result.csrf ?? "");
        setConfigured(Boolean(result.configured));
        if (result.authenticated) {
          await loadCRM();
          if (active) setAuthenticated(true);
        }
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : "CRM service is unavailable.");
      })
      .finally(() => {
        if (active) setBooting(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoginBusy(true);
    setError("");
    try {
      const result = await crmRequest("login", {
        method: "POST",
        csrf,
        body: { email, password },
      });
      setCsrf(result.csrf ?? csrf);
      setPassword("");
      await loadCRM();
      setAuthenticated(true);
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : "Sign-in failed.");
    } finally {
      setLoginBusy(false);
    }
  }

  async function handleLogout() {
    try {
      const result = await crmRequest("logout", { method: "POST", csrf });
      setCsrf(result.csrf ?? "");
      setAuthenticated(false);
      setLeads([]);
      setPassword("");
      setError("");
    } catch (logoutError) {
      setError(logoutError instanceof Error ? logoutError.message : "Could not sign out. Please try again.");
    }
  }

  async function refreshData() {
    setError("");
    try {
      await loadCRM();
    } catch (refreshError) {
      setError(refreshError instanceof Error ? refreshError.message : "Could not refresh CRM data.");
    }
  }

  async function updateLeadStatus(lead: EnquiryRecord, status: LeadStatus) {
    setSavingId(lead.id);
    setError("");
    try {
      await crmRequest("update-lead", {
        method: "POST",
        csrf,
        body: { id: lead.id, status },
      });
      setLeads((current) => current.map((item) => item.id === lead.id ? { ...item, status } : item));
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Could not update enquiry.");
    } finally {
      setSavingId("");
    }
  }

  function resetProductDraft() {
    setProductDraft({
      name: "",
      style: "",
      category: "Multi-spoke",
      image: WHEEL_IMAGES[0]!.value,
      alt: "",
      summary: "",
      startingPriceUsd: "",
      startingPriceZwg: "",
      priceIsSample: true,
      stockStatus: "check-availability",
      deliveryTime: "Confirm with team",
      sizes: [...DEFAULT_PRODUCT_SIZES],
    });
    setProductImageFile(null);
    setEditingProductId("");
  }

  function editProduct(product: CatalogueProduct) {
    setProductDraft({
      name: product.name,
      style: product.style,
      category: product.category,
      image: product.image,
      alt: product.alt,
      summary: product.summary,
      startingPriceUsd: product.startingPriceUsd?.toString() ?? "",
      startingPriceZwg: product.startingPriceZwg?.toString() ?? "",
      priceIsSample: product.priceIsSample ?? false,
      stockStatus: product.stockStatus ?? "check-availability",
      deliveryTime: product.deliveryTime ?? "Confirm with team",
      sizes: [...product.sizes],
    });
    setProductImageFile(null);
    setEditingProductId(product.id);
    setProductFormOpen(true);
    window.requestAnimationFrame(() => {
      document.getElementById("crm-product-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProductBusy(true);
    setError("");
    try {
      const currentProduct = products.find((product) => product.id === editingProductId);
      const image = productImageFile ? await uploadProductImage(productImageFile, csrf) : productDraft.image;
      const result = await crmRequest("save-product", {
        method: "POST",
        csrf,
        body: {
          ...(editingProductId ? { id: editingProductId } : {}),
          ...productDraft,
          image,
          startingPriceUsd: Number(productDraft.startingPriceUsd),
          startingPriceZwg: Number(productDraft.startingPriceZwg),
          sizes: productDraft.sizes,
          active: currentProduct?.active ?? true,
        },
      });
      setProducts(result.products ?? products);
      resetProductDraft();
      setProductFormOpen(false);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save this catalogue item.");
    } finally {
      setProductBusy(false);
    }
  }

  async function toggleProduct(product: CatalogueProduct) {
    setSavingId(product.id);
    setError("");
    try {
      const result = await crmRequest("save-product", {
        method: "POST",
        csrf,
        body: { ...product, active: !product.active },
      });
      setProducts(result.products ?? products);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not update catalogue visibility.");
    } finally {
      setSavingId("");
    }
  }

  const query = search.trim().toLowerCase();
  const filteredLeads = useMemo(
    () => leads.filter((lead) =>
      `${lead.name} ${lead.phone} ${lead.make} ${lead.yearModel} ${lead.inches} ${lead.status}`
        .toLowerCase()
        .includes(query),
    ),
    [leads, query],
  );
  const filteredProducts = useMemo(
    () => products.filter((product) =>
      `${product.name} ${product.style} ${product.category}`.toLowerCase().includes(query),
    ),
    [products, query],
  );

  const newEnquiries = leads.filter((lead) => lead.status === "New").length;
  const workingLeads = leads.filter((lead) => lead.status === "Contacted" || lead.status === "Quoted").length;
  const wonEnquiries = leads.filter((lead) => lead.status === "Won").length;

  if (booting) {
    return <main className="crm-login-wrap"><div className="crm-loading"><RefreshCw size={19} /> Preparing your private workspace…</div></main>;
  }

  if (!authenticated) {
    return (
      <main className="crm-login-wrap">
        <section className="crm-login-card">
          <a className="crm-login-brand" href="/">
            <img src="/logo.png" alt="Royal Motors" />
          </a>
          <span className="crm-login-lock"><ShieldCheck size={19} /> STAFF ACCESS</span>
          <h1>Royal Motors<br /><em>CRM workspace</em></h1>
          <p>Sign in to manage customer fitment enquiries and the public wheel catalogue.</p>
          {!configured && (
            <div className="crm-setup-notice" role="status">
              <CircleAlert size={18} />
              <span>
                <strong>Secure sign-in is not configured yet.</strong>
                Add the Royal Motors admin email and password as GitHub Actions secrets before enabling CRM access.
                No default or shared password is accepted.
              </span>
            </div>
          )}
          {error && <p className="crm-error" role="alert">{error}</p>}
          <form className="crm-login-form" onSubmit={handleLogin}>
            <label>
              <span>Email address</span>
              <input
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            <label>
              <span>Password</span>
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            <button type="submit" className="crm-primary-button" disabled={loginBusy || !csrf || !configured}>
              {loginBusy ? "Signing in…" : "Sign in securely"}
            </button>
          </form>
          <p className="crm-login-security"><ShieldCheck size={14} /> Passwords are checked on the server and never saved in this browser.</p>
        </section>
      </main>
    );
  }

  return (
    <main className="crm-workspace">
      <header className="crm-topbar">
        <a className="crm-header-brand" href="/" aria-label="Royal Motors home">
          <img src="/logo.png" alt="" />
          <span>ROYAL MOTORS<small>CRM WORKSPACE</small></span>
        </a>
        <div className="crm-topbar-actions">
          <div className="crm-account"><span className="crm-account-dot" /> Private workspace <ShieldCheck size={15} /></div>
          <button className="crm-signout-button" type="button" onClick={handleLogout}><LogOut size={15} /> Sign out</button>
        </div>
      </header>
      <div className="crm-dashboard-layout">
        <aside className="crm-rail">
          <p className="crm-rail-label">WORKSPACE</p>
          <button type="button" className={tab === "enquiries" ? "is-current" : ""} onClick={() => setTab("enquiries")}>
            <ClipboardList size={17} /> Enquiries <span>{leads.length}</span>
          </button>
          <button type="button" className={tab === "catalogue" ? "is-current" : ""} onClick={() => setTab("catalogue")}>
            <Box size={17} /> Wheel catalogue <span>{products.filter((item) => item.active).length}</span>
          </button>
          <div className="crm-rail-bottom">
            <a href="/" className="crm-back-to-site">View public website <ArrowUpRight size={15} /></a>
          </div>
        </aside>

        <section className="crm-main crm-content">
          {error && <div className="crm-inline-error" role="alert"><CircleAlert size={17} />{error}</div>}
          <div className="crm-page-heading">
            <div>
              <p className="crm-overline">{tab === "enquiries" ? "CUSTOMER RELATIONSHIPS" : "PUBLIC STORE CONTENT"}</p>
              <h1>{tab === "enquiries" ? "Fitment enquiries" : "Wheel catalogue"}</h1>
              <p>{tab === "enquiries" ? "Keep every customer request moving, from first contact to a confirmed fit." : "Manage product photos, categories, prices, sizes, stock status, and delivery estimates."}</p>
            </div>
            <button className="crm-refresh-button" type="button" onClick={refreshData}><RefreshCw size={15} /> Refresh</button>
          </div>

          <div className="crm-kpi-grid">
            <article><span>ALL ENQUIRIES</span><strong>{leads.length}</strong><small><Users size={14} /> Customer requests received</small></article>
            <article><span>NEW</span><strong>{newEnquiries}</strong><small><ClipboardList size={14} /> Awaiting first response</small></article>
            <article><span>IN PROGRESS</span><strong>{workingLeads}</strong><small><RefreshCw size={14} /> Contacted or quoted</small></article>
            <article><span>WON</span><strong>{wonEnquiries}</strong><small><Check size={14} /> Completed enquiries</small></article>
          </div>

          <div className="crm-section-toolbar">
            <div className="crm-tab-switch" role="tablist" aria-label="CRM workspace">
              <button type="button" role="tab" aria-selected={tab === "enquiries"} onClick={() => setTab("enquiries")}>Enquiries</button>
              <button type="button" role="tab" aria-selected={tab === "catalogue"} onClick={() => setTab("catalogue")}>Catalogue</button>
            </div>
            <label className="crm-search">
              <Search size={16} />
              <input aria-label="Search CRM records" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={tab === "enquiries" ? "Search customers or vehicles" : "Search wheel styles"} />
            </label>
          </div>

          {tab === "enquiries" ? (
            <section className="crm-table-card" aria-label="Customer enquiries">
              <div className="crm-table-heading">
                <div><h2>Customer requests</h2><p>{filteredLeads.length} {filteredLeads.length === 1 ? "enquiry" : "enquiries"}</p></div>
                <span className="crm-private-badge"><ShieldCheck size={14} /> Private customer data</span>
              </div>
              {filteredLeads.length === 0 ? (
                <div className="crm-empty">
                  <ClipboardList size={24} />
                  <h3>{leads.length ? "No enquiries match your search" : "Your enquiry inbox is ready"}</h3>
                  <p>{leads.length ? "Try another customer name, vehicle, or phone number." : "New requests from the website will appear here with the vehicle and wheel details."}</p>
                </div>
              ) : (
                <>
                  <div className="crm-table-scroll">
                    <table className="crm-data-table">
                      <thead><tr><th>Customer</th><th>Vehicle</th><th>Wheel request</th><th>Received</th><th>Status</th></tr></thead>
                      <tbody>
                        {filteredLeads.map((lead) => (
                          <tr key={lead.id}>
                            <td>
                              <strong>{lead.name}</strong>
                              <a href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`}>{lead.phone}</a>
                            </td>
                            <td><strong>{lead.yearModel || "Model not specified"}</strong><span>{lead.make || "Make not specified"}</span></td>
                            <td><strong>{lead.inches || "Size not specified"} · {lead.holes || "Hole count not specified"}</strong><span>{lead.tyreSizes || lead.notes || "No extra notes"}</span></td>
                            <td>{formatLeadDate(lead.createdAt)}</td>
                            <td>
                              <label className={`crm-status-select status-${lead.status.toLowerCase()}`}>
                                <select
                                  aria-label={`Status for ${lead.name}`}
                                  value={lead.status}
                                  disabled={savingId === lead.id}
                                  onChange={(event) => updateLeadStatus(lead, event.target.value as LeadStatus)}
                                >
                                  {LEAD_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                                </select>
                                <ChevronDown size={13} />
                              </label>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="crm-mobile-scroll-hint">Swipe the table horizontally to see the status and remaining details.</p>
                </>
              )}
            </section>
          ) : (
            <section className="crm-table-card" aria-label="Wheel catalogue manager">
              <div className="crm-table-heading">
                <div><h2>Store products</h2><p>{products.filter((item) => item.active).length} currently visible to customers</p></div>
                <button
                  className="crm-primary-button crm-add-button"
                  type="button"
                  onClick={() => {
                    if (productFormOpen) {
                      setProductFormOpen(false);
                      resetProductDraft();
                    } else {
                      resetProductDraft();
                      setProductFormOpen(true);
                    }
                  }}
                >
                  <PackagePlus size={16} /> {productFormOpen ? "Close form" : "Add product"}
                </button>
              </div>
              {productFormOpen && (
                <form id="crm-product-form" className="crm-product-form" onSubmit={saveProduct}>
                  <label><span>Style name</span><input required maxLength={100} value={productDraft.name} onChange={(event) => setProductDraft({ ...productDraft, name: event.target.value })} /></label>
                  <label><span>Category</span><input required maxLength={40} value={productDraft.category} onChange={(event) => setProductDraft({ ...productDraft, category: event.target.value })} /></label>
                  <label><span>Style detail</span><input required maxLength={100} value={productDraft.style} onChange={(event) => setProductDraft({ ...productDraft, style: event.target.value })} /></label>
                  <label>
                    <span>Photo from the catalogue</span>
                    <select value={productDraft.image} onChange={(event) => { setProductImageFile(null); setProductDraft({ ...productDraft, image: event.target.value }); }}>
                      {!WHEEL_IMAGES.some((image) => image.value === productDraft.image) && <option value={productDraft.image}>Current uploaded photo</option>}
                      {WHEEL_IMAGES.map((image) => <option key={image.value} value={image.value}>{image.label}</option>)}
                    </select>
                  </label>
                  <label>
                    <span>Upload a new product photo</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(event) => {
                        const file = event.currentTarget.files?.[0] ?? null;
                        if (file && !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
                          setError("Choose a JPEG, PNG, or WebP product photo.");
                          event.currentTarget.value = "";
                          return;
                        }
                        if (file && file.size > 5 * 1024 * 1024) {
                          setError("Product photos must be 5 MB or smaller.");
                          event.currentTarget.value = "";
                          return;
                        }
                        setError("");
                        setProductImageFile(file);
                      }}
                    />
                    <small className="crm-form-note">JPEG, PNG, or WebP · up to 5 MB. Leave blank to keep the current photo.</small>
                  </label>
                  <div className="crm-product-photo-preview">
                    <img src={productImagePreview || productDraft.image} alt={productDraft.alt || productDraft.name || "Product photo preview"} />
                    <span>Photo preview</span>
                  </div>
                  <label><span>Photo description (alt text)</span><input maxLength={160} value={productDraft.alt} onChange={(event) => setProductDraft({ ...productDraft, alt: event.target.value })} /></label>
                  <label className="crm-product-summary"><span>Customer-facing description</span><textarea required maxLength={240} rows={2} value={productDraft.summary} onChange={(event) => setProductDraft({ ...productDraft, summary: event.target.value })} /></label>
                  <label>
                    <span>Stock status</span>
                    <select value={productDraft.stockStatus} onChange={(event) => setProductDraft({ ...productDraft, stockStatus: event.target.value as CatalogueProduct["stockStatus"] })}>
                      <option value="check-availability">Availability not confirmed</option>
                      <option value="in-stock">In stock</option>
                      <option value="out-of-stock">Out of stock</option>
                    </select>
                  </label>
                  <label><span>Delivery estimate</span><input required maxLength={80} placeholder="e.g. 2–5 business days" value={productDraft.deliveryTime} onChange={(event) => setProductDraft({ ...productDraft, deliveryTime: event.target.value })} /></label>
                  <fieldset className="crm-product-size-options">
                    <legend>Available wheel sizes</legend>
                    <div>
                      {wheelSizes.map((size) => (
                        <label key={size}>
                          <input
                            type="checkbox"
                            checked={productDraft.sizes.includes(size)}
                            onChange={(event) => {
                              const sizes = event.target.checked
                                ? [...productDraft.sizes, size]
                                : productDraft.sizes.filter((item) => item !== size);
                              setProductDraft({ ...productDraft, sizes });
                            }}
                          />
                          {size}″
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <label>
                    <span>Starting price (USD)</span>
                    <input type="number" min="0.01" step="0.01" required value={productDraft.startingPriceUsd} onChange={(event) => setProductDraft({ ...productDraft, startingPriceUsd: event.target.value })} />
                  </label>
                  <label>
                    <span>Starting price (ZWG)</span>
                    <input type="number" min="0.01" step="0.01" required value={productDraft.startingPriceZwg} onChange={(event) => setProductDraft({ ...productDraft, startingPriceZwg: event.target.value })} />
                  </label>
                  <label className="crm-sample-price-toggle">
                    <input type="checkbox" checked={productDraft.priceIsSample} onChange={(event) => setProductDraft({ ...productDraft, priceIsSample: event.target.checked })} />
                    <span>Mark these prices as temporary samples shown to customers</span>
                  </label>
                  <p className="crm-form-note">Products appear on the homepage and in the filtered shop. Keep availability and delivery estimates current; mark sample prices clearly.</p>
                  <div className="crm-product-form-actions">
                    <button className="crm-primary-button" type="submit" disabled={productBusy}>{productBusy ? "Saving…" : editingProductId ? "Save changes" : "Add style"}</button>
                    {editingProductId && (
                      <button className="crm-visibility-button" type="button" onClick={() => { resetProductDraft(); setProductFormOpen(false); }}>
                        Cancel
                      </button>
                    )}
                  </div>
                </form>
              )}
              <div className="crm-product-list">
                {filteredProducts.map((product) => (
                  <article className={`crm-product-row${product.active ? "" : " is-hidden"}`} key={product.id}>
                    <img src={product.image} alt="" />
                    <div className="crm-product-info">
                      <strong>{product.name}</strong>
                      <span>{product.category} · {product.style}</span>
                      <span>{productStockLabel(product.stockStatus ?? "check-availability")} · Delivery: {product.deliveryTime ?? "Confirm with team"}</span>
                      <span className="crm-product-price">{formatStartingPrices(product) ?? "Prices not set"}{product.priceIsSample ? " · Sample" : ""}</span>
                    </div>
                    <div className="crm-product-actions">
                      <span className={`crm-product-state${product.active ? " is-live" : ""}`}>{product.active ? "Visible" : "Hidden"}</span>
                      <button className="crm-visibility-button" type="button" onClick={() => editProduct(product)}>
                        Edit product
                      </button>
                      <button className="crm-visibility-button" type="button" disabled={savingId === product.id} onClick={() => toggleProduct(product)}>
                        {product.active ? "Hide from site" : "Show on site"}
                      </button>
                    </div>
                  </article>
                ))}
                {filteredProducts.length === 0 && <p className="crm-empty-inline">No catalogue styles match your search.</p>}
              </div>
            </section>
          )}
          <p className="crm-data-note"><ShieldCheck size={14} /> Customer details are restricted to authenticated staff. Catalogue changes appear on the public website after refresh.</p>
        </section>
      </div>
    </main>
  );
}
