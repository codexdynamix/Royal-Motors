import { Fragment, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Activity,
  ArrowUpRight,
  Box,
  Check,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  ClipboardList,
  Download,
  FileText,
  History,
  KeyRound,
  LogOut,
  Mail,
  PackagePlus,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  Truck,
  Users,
} from "lucide-react";
import {
  formatStartingPrices,
  paginateItems,
  paginateCatalogueProducts,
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
  assignedTo?: string;
  followUpAt?: string | null;
  internalNotes?: LeadInternalNote[];
};

type LeadInternalNote = {
  id: string;
  createdAt: string;
  author: string;
  body: string;
};

type SalePayment = {
  id: string;
  createdAt: string;
  amount: number;
  method: "cash" | "bank" | "mobile-money" | "other";
  reference: string;
  notes: string;
};

type SaleRecord = {
  id: string;
  type: "quote" | "order";
  status: string;
  createdAt: string;
  updatedAt: string;
  leadId: string | null;
  customerName: string;
  phone: string;
  productId: string | null;
  itemDescription: string;
  quantity: number;
  currency: "USD" | "ZWG";
  total: number;
  payments: SalePayment[];
  deliveryStatus: "pending" | "preparing" | "ready" | "dispatched" | "delivered";
  trackingReference: string;
  deliveryNotes: string;
  inventoryDeducted?: boolean;
};

type ActivityRecord = {
  id: string;
  createdAt: string;
  action: string;
  description: string;
  recordId: string | null;
};

type SaleDraft = {
  type: "quote" | "order";
  leadId: string;
  customerName: string;
  phone: string;
  productId: string;
  itemDescription: string;
  quantity: string;
  currency: "USD" | "ZWG";
  total: string;
};

type LeadWorkflowDraft = {
  assignedTo: string;
  followUpAt: string;
};

type PaymentDraft = {
  amount: string;
  method: SalePayment["method"];
  reference: string;
  notes: string;
};

type CRMResponse = {
  success?: boolean;
  configured?: boolean;
  authenticated?: boolean;
  csrf?: string;
  resetToken?: string;
  user?: { email: string };
  leads?: EnquiryRecord[];
  products?: CatalogueProduct[];
  sales?: SaleRecord[];
  activity?: ActivityRecord[];
  exportedAt?: string;
  message?: string;
};

type ProductImageResponse = CRMResponse & { image?: string };

const WHEEL_IMAGES = [
  { value: "/media/slide-1.jpg", label: "Brushed silver deep dish" },
  { value: "/media/slide-2.jpg", label: "Satin bronze Y-spoke" },
  { value: "/media/slide-3.jpg", label: "Silver multi-spoke" },
  { value: "/media/stance.jpg", label: "Luxury SUV fitment" },
];
const DEFAULT_PRODUCT_SIZES: string[] = [...wheelSizes];
const PRODUCT_PAGE_SIZE = 10;
const CRM_PAGE_SIZE = 10;
const LEAD_STATUSES: LeadStatus[] = ["New", "Contacted", "Quoted", "Won", "Closed"];
const QUOTE_STATUSES = ["draft", "sent", "accepted", "declined"];
const ORDER_STATUSES = ["open", "confirmed", "cancelled"];

function formatCurrency(value: number, currency: "USD" | "ZWG") {
  const amount = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value);
  return currency === "USD" ? `US$${amount}` : `ZWG ${amount}`;
}

function toLocalDateTimeInput(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function csvCell(value: unknown) {
  const rawText = value == null ? "" : String(value);
  const text = /^\s*[=+\-@]/.test(rawText) ? `'${rawText}` : rawText;
  return `"${text.replace(/"/g, '""')}"`;
}

function downloadCsv(filename: string, headers: string[], rows: unknown[][]) {
  const content = [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([`\uFEFF${content}`], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Pagination({
  ariaLabel,
  noun,
  currentPage,
  pageCount,
  firstItem,
  lastItem,
  total,
  onPageChange,
}: {
  ariaLabel: string;
  noun: string;
  currentPage: number;
  pageCount: number;
  firstItem: number;
  lastItem: number;
  total: number;
  onPageChange: (page: number) => void;
}) {
  return (
    <nav className="crm-pagination" aria-label={ariaLabel}>
      <span aria-live="polite">Showing {firstItem}–{lastItem} of {total} {noun}</span>
      <div className="crm-pagination-controls">
        <button
          className="crm-pagination-button"
          type="button"
          aria-label={`Previous ${noun} page`}
          disabled={currentPage === 1}
          onClick={() => onPageChange(currentPage - 1)}
        >
          <ChevronLeft size={15} /> Previous
        </button>
        <span>Page {currentPage} of {pageCount}</span>
        <button
          className="crm-pagination-button"
          type="button"
          aria-label={`Next ${noun} page`}
          disabled={currentPage === pageCount}
          onClick={() => onPageChange(currentPage + 1)}
        >
          Next <ChevronRight size={15} />
        </button>
      </div>
    </nav>
  );
}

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
  const [adminEmail, setAdminEmail] = useState("");
  const [settingsEmail, setSettingsEmail] = useState("");
  const [emailCurrentPassword, setEmailCurrentPassword] = useState("");
  const [passwordCurrentPassword, setPasswordCurrentPassword] = useState("");
  const [newPasswordDraft, setNewPasswordDraft] = useState("");
  const [confirmPasswordDraft, setConfirmPasswordDraft] = useState("");
  const [settingsMessage, setSettingsMessage] = useState("");
  const [credentialsBusy, setCredentialsBusy] = useState(false);
  const [loginMode, setLoginMode] = useState<"sign-in" | "forgot">("sign-in");
  const [resetEmail, setResetEmail] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [confirmResetPassword, setConfirmResetPassword] = useState("");
  const [resetStage, setResetStage] = useState<"request" | "verify" | "password">("request");
  const [resetToken, setResetToken] = useState("");
  const [resetMessage, setResetMessage] = useState("");
  const [resetBusy, setResetBusy] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"enquiries" | "catalogue" | "sales" | "activity" | "settings">("enquiries");
  const [productView, setProductView] = useState<"catalogue" | "recycle-bin">("catalogue");
  const [leads, setLeads] = useState<EnquiryRecord[]>([]);
  const [products, setProducts] = useState<CatalogueProduct[]>(starterCatalogue);
  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [activity, setActivity] = useState<ActivityRecord[]>([]);
  const [search, setSearch] = useState("");
  const [productPageNumber, setProductPageNumber] = useState(1);
  const [leadPageNumber, setLeadPageNumber] = useState(1);
  const [salesPageNumber, setSalesPageNumber] = useState(1);
  const [activityPageNumber, setActivityPageNumber] = useState(1);
  const [leadStatusFilter, setLeadStatusFilter] = useState<LeadStatus | "all">("all");
  const [leadDateFilter, setLeadDateFilter] = useState<"all" | "7" | "30" | "90">("all");
  const [productCategoryFilter, setProductCategoryFilter] = useState("all");
  const [productStockFilter, setProductStockFilter] = useState<"all" | "low-stock" | CatalogueProduct["stockStatus"]>("all");
  const [salesTypeFilter, setSalesTypeFilter] = useState<"all" | "quote" | "order">("all");
  const [salesStatusFilter, setSalesStatusFilter] = useState("all");
  const [expandedLeadId, setExpandedLeadId] = useState("");
  const [leadWorkflowDraft, setLeadWorkflowDraft] = useState<LeadWorkflowDraft>({ assignedTo: "", followUpAt: "" });
  const [leadNoteDraft, setLeadNoteDraft] = useState("");
  const [saleFormOpen, setSaleFormOpen] = useState(false);
  const [saleBusy, setSaleBusy] = useState(false);
  const [saleDraft, setSaleDraft] = useState<SaleDraft>({
    type: "quote",
    leadId: "",
    customerName: "",
    phone: "",
    productId: "",
    itemDescription: "",
    quantity: "4",
    currency: "USD",
    total: "",
  });
  const [expandedSaleId, setExpandedSaleId] = useState("");
  const [printSaleId, setPrintSaleId] = useState("");
  const [paymentDraft, setPaymentDraft] = useState<PaymentDraft>({
    amount: "",
    method: "cash",
    reference: "",
    notes: "",
  });
  const [saleDeliveryDraft, setSaleDeliveryDraft] = useState({
    deliveryStatus: "pending" as SaleRecord["deliveryStatus"],
    trackingReference: "",
    deliveryNotes: "",
  });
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
    sku: "",
    quantityOnHand: "",
    supplier: "",
    reorderLevel: "0",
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
    setSales(data.sales ?? []);
    setActivity(data.activity ?? []);
  }

  useEffect(() => {
    let active = true;
    crmRequest("bootstrap")
      .then(async (result) => {
        if (!active) return;
        setCsrf(result.csrf ?? "");
        setConfigured(Boolean(result.configured));
        if (result.authenticated) {
          setAdminEmail(result.user?.email ?? "");
          setSettingsEmail(result.user?.email ?? "");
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
      setAdminEmail(result.user?.email ?? email);
      setSettingsEmail(result.user?.email ?? email);
      await loadCRM();
      setAuthenticated(true);
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : "Sign-in failed.");
    } finally {
      setLoginBusy(false);
    }
  }

  async function requestPasswordResetCode() {
    setResetBusy(true);
    setError("");
    setResetMessage("");
    setResetMessage("");
    try {
      const result = await crmRequest("request-password-reset", {
        method: "POST",
        csrf,
        body: { email: resetEmail },
      });
      setResetStage("verify");
      setResetCode("");
      setResetToken("");
      setResetMessage(result.message ?? "If this address matches the CRM admin account, a recovery code will arrive shortly.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not request a recovery code.");
    } finally {
      setResetBusy(false);
    }
  }

  async function handleRequestPasswordReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await requestPasswordResetCode();
  }

  async function handleVerifyPasswordResetCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResetBusy(true);
    setError("");
    try {
      const result = await crmRequest("verify-password-reset-code", {
        method: "POST",
        csrf,
        body: { email: resetEmail, code: resetCode },
      });
      if (!result.resetToken) {
        throw new Error("The recovery confirmation could not be completed. Request a new code and try again.");
      }
      setResetToken(result.resetToken);
      setResetStage("password");
      setResetCode("");
      setResetMessage(result.message ?? "The recovery code is confirmed. Choose a new password.");
    } catch (verificationError) {
      setError(verificationError instanceof Error ? verificationError.message : "Could not confirm the recovery code.");
    } finally {
      setResetBusy(false);
    }
  }

  async function handleResetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (resetPassword !== confirmResetPassword) {
      setError("The new passwords do not match.");
      return;
    }
    setResetBusy(true);
    setError("");
    try {
      const result = await crmRequest("reset-password", {
        method: "POST",
        csrf,
        body: { email: resetEmail, resetToken, newPassword: resetPassword },
      });
      setCsrf(result.csrf ?? csrf);
      setPassword("");
      setEmail(resetEmail);
      setLoginMode("sign-in");
      setResetStage("request");
      setResetToken("");
      setResetCode("");
      setResetPassword("");
      setConfirmResetPassword("");
      setResetMessage(result.message ?? "Your password has been reset. Sign in with your new password.");
    } catch (resetError) {
      setError(resetError instanceof Error ? resetError.message : "Could not reset the password.");
    } finally {
      setResetBusy(false);
    }
  }

  async function updateCredentials(
    event: FormEvent<HTMLFormElement>,
    body: Record<string, unknown>,
    successMessage: string,
  ) {
    event.preventDefault();
    setCredentialsBusy(true);
    setError("");
    setSettingsMessage("");
    try {
      const result = await crmRequest("update-credentials", { method: "POST", csrf, body });
      setCsrf(result.csrf ?? csrf);
      const updatedEmail = result.user?.email ?? adminEmail;
      setAdminEmail(updatedEmail);
      setSettingsEmail(updatedEmail);
      setEmail(updatedEmail);
      setSettingsMessage(successMessage);
      setEmailCurrentPassword("");
      setPasswordCurrentPassword("");
      setNewPasswordDraft("");
      setConfirmPasswordDraft("");
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Could not update your CRM credentials.");
    } finally {
      setCredentialsBusy(false);
    }
  }

  async function handleLogout() {
    try {
      const result = await crmRequest("logout", { method: "POST", csrf });
      setCsrf(result.csrf ?? "");
      setAuthenticated(false);
      setLeads([]);
      setPassword("");
      setAdminEmail("");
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
      const result = await crmRequest("update-lead", {
        method: "POST",
        csrf,
        body: { id: lead.id, status },
      });
      setLeads((current) => current.map((item) => item.id === lead.id ? { ...item, status } : item));
      setActivity(result.activity ?? activity);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Could not update enquiry.");
    } finally {
      setSavingId("");
    }
  }

  async function saveLeadWorkflow(lead: EnquiryRecord) {
    setSavingId(lead.id);
    setError("");
    try {
      const result = await crmRequest("update-lead", {
        method: "POST",
        csrf,
        body: {
          id: lead.id,
          assignedTo: leadWorkflowDraft.assignedTo,
          followUpAt: leadWorkflowDraft.followUpAt
            ? new Date(leadWorkflowDraft.followUpAt).toISOString()
            : null,
        },
      });
      setLeads(result.leads ?? leads);
      setActivity(result.activity ?? activity);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Could not save enquiry follow-up.");
    } finally {
      setSavingId("");
    }
  }

  async function addLeadNote(lead: EnquiryRecord) {
    const body = leadNoteDraft.trim();
    if (!body) return;
    setSavingId(lead.id);
    setError("");
    try {
      const result = await crmRequest("add-lead-note", {
        method: "POST",
        csrf,
        body: { id: lead.id, body },
      });
      setLeads(result.leads ?? leads);
      setActivity(result.activity ?? activity);
      setLeadNoteDraft("");
    } catch (noteError) {
      setError(noteError instanceof Error ? noteError.message : "Could not save the internal note.");
    } finally {
      setSavingId("");
    }
  }

  async function createSale(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaleBusy(true);
    setError("");
    try {
      const result = await crmRequest("create-sale", {
        method: "POST",
        csrf,
        body: {
          ...saleDraft,
          quantity: Number(saleDraft.quantity),
          total: Number(saleDraft.total),
        },
      });
      setSales(result.sales ?? sales);
      setActivity(result.activity ?? activity);
      setProducts(result.products ?? products);
      setSaleFormOpen(false);
      setSaleDraft({
        type: "quote",
        leadId: "",
        customerName: "",
        phone: "",
        productId: "",
        itemDescription: "",
        quantity: "4",
        currency: "USD",
        total: "",
      });
    } catch (saleError) {
      setError(saleError instanceof Error ? saleError.message : "Could not create the quote or order.");
    } finally {
      setSaleBusy(false);
    }
  }

  async function updateSale(sale: SaleRecord, body: Record<string, unknown>) {
    setSavingId(sale.id);
    setError("");
    try {
      const result = await crmRequest("update-sale", {
        method: "POST",
        csrf,
        body: { id: sale.id, ...body },
      });
      setSales(result.sales ?? sales);
      setProducts(result.products ?? products);
      setActivity(result.activity ?? activity);
    } catch (saleError) {
      setError(saleError instanceof Error ? saleError.message : "Could not update this sales record.");
    } finally {
      setSavingId("");
    }
  }

  async function recordSalePayment(sale: SaleRecord) {
    setSavingId(sale.id);
    setError("");
    try {
      const result = await crmRequest("record-payment", {
        method: "POST",
        csrf,
        body: { id: sale.id, ...paymentDraft, amount: Number(paymentDraft.amount) },
      });
      setSales(result.sales ?? sales);
      setActivity(result.activity ?? activity);
      setPaymentDraft({ amount: "", method: "cash", reference: "", notes: "" });
    } catch (paymentError) {
      setError(paymentError instanceof Error ? paymentError.message : "Could not record this payment.");
    } finally {
      setSavingId("");
    }
  }

  async function downloadBackup() {
    setError("");
    try {
      const result = await crmRequest("export");
      const url = URL.createObjectURL(new Blob([JSON.stringify(result, null, 2)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `royal-motors-crm-backup-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (backupError) {
      setError(backupError instanceof Error ? backupError.message : "Could not export a CRM backup.");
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
      sku: "",
      quantityOnHand: "",
      supplier: "",
      reorderLevel: "0",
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
      sku: product.sku ?? "",
      quantityOnHand: product.quantityOnHand?.toString() ?? "",
      supplier: product.supplier ?? "",
      reorderLevel: String(product.reorderLevel ?? 0),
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
          quantityOnHand: productDraft.quantityOnHand === "" ? null : Number(productDraft.quantityOnHand),
          reorderLevel: Number(productDraft.reorderLevel),
          sizes: productDraft.sizes,
          active: currentProduct?.active ?? true,
        },
      });
      const nextProducts = result.products ?? products;
      setProducts(nextProducts);
      setActivity(result.activity ?? activity);
      if (!editingProductId) {
        setSearch("");
        setProductCategoryFilter("all");
        setProductPageNumber(Math.ceil(nextProducts.length / PRODUCT_PAGE_SIZE));
        setLeadPageNumber(1);
      }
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
      setActivity(result.activity ?? activity);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not update catalogue visibility.");
    } finally {
      setSavingId("");
    }
  }

  async function moveProductToRecycleBin(product: CatalogueProduct) {
    setSavingId(product.id);
    setError("");
    try {
      const result = await crmRequest("delete-product", {
        method: "POST",
        csrf,
        body: { id: product.id },
      });
      setProducts(result.products ?? products);
      setActivity(result.activity ?? activity);
      setProductPageNumber(1);
      if (editingProductId === product.id) {
        setProductFormOpen(false);
        resetProductDraft();
      }
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Could not move this product to the recycle bin.");
    } finally {
      setSavingId("");
    }
  }

  async function restoreProduct(product: CatalogueProduct) {
    setSavingId(product.id);
    setError("");
    try {
      const result = await crmRequest("restore-product", {
        method: "POST",
        csrf,
        body: { id: product.id },
      });
      setProducts(result.products ?? products);
      setActivity(result.activity ?? activity);
      setProductPageNumber(1);
    } catch (restoreError) {
      setError(restoreError instanceof Error ? restoreError.message : "Could not restore this product.");
    } finally {
      setSavingId("");
    }
  }

  const query = search.trim().toLowerCase();
  const filteredLeads = useMemo(
    () => leads.filter((lead) => {
      const matchesSearch = `${lead.name} ${lead.phone} ${lead.make} ${lead.yearModel} ${lead.inches} ${lead.status} ${lead.assignedTo ?? ""}`
        .toLowerCase()
        .includes(query);
      const matchesStatus = leadStatusFilter === "all" || lead.status === leadStatusFilter;
      const dateAge = Date.now() - new Date(lead.createdAt).getTime();
      const matchesDate = leadDateFilter === "all" || (Number.isFinite(dateAge) && dateAge <= Number(leadDateFilter) * 86400000);
      return matchesSearch && matchesStatus && matchesDate;
    }),
    [leads, query, leadStatusFilter, leadDateFilter],
  );
  const leadPage = useMemo(
    () => paginateItems(filteredLeads, leadPageNumber, CRM_PAGE_SIZE),
    [filteredLeads, leadPageNumber],
  );
  const productCategories = useMemo(
    () => Array.from(new Set(products.filter((product) => !product.deletedAt).map((product) => product.category.trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b)),
    [products],
  );
  const filteredProducts = useMemo(
    () => products.filter((product) => {
      const matchesView = productView === "recycle-bin" ? Boolean(product.deletedAt) : !product.deletedAt;
      const matchesSearch = `${product.name} ${product.style} ${product.category} ${product.sku ?? ""} ${product.supplier ?? ""}`.toLowerCase().includes(query);
      const matchesCategory = productCategoryFilter === "all" || product.category === productCategoryFilter;
      const matchesStock = productStockFilter === "all"
        || (productStockFilter === "low-stock"
          ? product.quantityOnHand !== null && product.quantityOnHand !== undefined && product.quantityOnHand <= (product.reorderLevel ?? 0)
          : (product.stockStatus ?? "check-availability") === productStockFilter);
      return matchesView && matchesSearch && matchesCategory && matchesStock;
    }),
    [products, productView, query, productCategoryFilter, productStockFilter],
  );
  const productPage = useMemo(
    () => paginateCatalogueProducts(filteredProducts, productPageNumber, PRODUCT_PAGE_SIZE),
    [filteredProducts, productPageNumber],
  );
  const filteredSales = useMemo(
    () => sales.filter((sale) =>
      (salesTypeFilter === "all" || sale.type === salesTypeFilter)
        && (salesStatusFilter === "all" || sale.status === salesStatusFilter)
        && `${sale.customerName} ${sale.phone} ${sale.itemDescription} ${sale.status}`.toLowerCase().includes(query),
    ),
    [sales, salesTypeFilter, salesStatusFilter, query],
  );
  const salesPage = useMemo(
    () => paginateItems(filteredSales, salesPageNumber, CRM_PAGE_SIZE),
    [filteredSales, salesPageNumber],
  );
  const filteredActivity = useMemo(
    () => activity.filter((item) => `${item.action} ${item.description}`.toLowerCase().includes(query)),
    [activity, query],
  );
  const activityPage = useMemo(
    () => paginateItems(filteredActivity, activityPageNumber, CRM_PAGE_SIZE),
    [filteredActivity, activityPageNumber],
  );
  const printSale = sales.find((sale) => sale.id === printSaleId && sale.type === "quote");

  const newEnquiries = leads.filter((lead) => lead.status === "New").length;
  const workingLeads = leads.filter((lead) => lead.status === "Contacted" || lead.status === "Quoted").length;
  const wonEnquiries = leads.filter((lead) => lead.status === "Won").length;
  const totalPaidUsd = sales.filter((sale) => sale.currency === "USD").reduce((sum, sale) => sum + sale.payments.reduce((paid, payment) => paid + payment.amount, 0), 0);
  const totalPaidZwg = sales.filter((sale) => sale.currency === "ZWG").reduce((sum, sale) => sum + sale.payments.reduce((paid, payment) => paid + payment.amount, 0), 0);
  const openQuotes = sales.filter((sale) => sale.type === "quote" && ["draft", "sent", "accepted"].includes(sale.status)).length;
  const activeOrders = sales.filter((sale) => sale.type === "order" && sale.status !== "cancelled" && sale.deliveryStatus !== "delivered").length;
  const lowStockProducts = products.filter((product) =>
    !product.deletedAt
      && product.quantityOnHand !== null
      && product.quantityOnHand !== undefined
      && product.quantityOnHand <= (product.reorderLevel ?? 0),
  ).length;
  const dueFollowUps = leads.filter((lead) =>
    Boolean(lead.followUpAt) &&
    new Date(lead.followUpAt as string).getTime() <= Date.now() &&
    !["Won", "Closed"].includes(lead.status),
  ).length;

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
          {resetMessage && <p className="crm-success" role="status">{resetMessage}</p>}
          {loginMode === "sign-in" ? (
            <>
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
              {configured && (
                <button
                  type="button"
                  className="crm-text-button"
                  onClick={() => {
                    setResetEmail(email);
                    setResetStage("request");
                    setResetToken("");
                    setResetCode("");
                    setResetMessage("");
                    setError("");
                    setLoginMode("forgot");
                  }}
                >
                  Forgot password?
                </button>
              )}
              <p className="crm-login-security"><ShieldCheck size={14} /> Passwords are checked on the server and never saved in this browser.</p>
            </>
          ) : (
            <section className="crm-recovery-panel">
              <h2>{resetStage === "request" ? "Reset your password" : resetStage === "verify" ? "Confirm recovery code" : "Choose a new password"}</h2>
              <p>
                {resetStage === "request"
                  ? "We’ll send a one-time recovery code to the admin email on file."
                  : resetStage === "verify"
                    ? "Enter the six-digit code sent to your admin email to continue."
                    : "Your recovery code is confirmed. Set a new password to finish."}
              </p>
              {resetStage === "password" ? (
                <form className="crm-login-form" onSubmit={handleResetPassword}>
                  <label>
                    <span>Admin email</span>
                    <input type="email" autoComplete="username" readOnly value={resetEmail} />
                  </label>
                  <label>
                    <span>New password</span>
                    <input type="password" autoComplete="new-password" minLength={8} maxLength={1024} required value={resetPassword} onChange={(event) => setResetPassword(event.target.value)} />
                  </label>
                  <label>
                    <span>Confirm new password</span>
                    <input type="password" autoComplete="new-password" minLength={8} maxLength={1024} required value={confirmResetPassword} onChange={(event) => setConfirmResetPassword(event.target.value)} />
                  </label>
                  <button type="submit" className="crm-primary-button" disabled={resetBusy || !csrf}>
                    {resetBusy ? "Updating password…" : "Reset password"}
                  </button>
                </form>
              ) : resetStage === "verify" ? (
                <form className="crm-login-form" onSubmit={handleVerifyPasswordResetCode}>
                  <label>
                    <span>Admin email</span>
                    <input type="email" autoComplete="username" readOnly value={resetEmail} />
                  </label>
                  <label>
                    <span>Six-digit email code</span>
                    <input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={resetCode} onChange={(event) => setResetCode(event.target.value.replace(/\D/g, "").slice(0, 6))} />
                  </label>
                  <button type="submit" className="crm-primary-button" disabled={resetBusy || !csrf || resetCode.length !== 6}>
                    {resetBusy ? "Confirming code…" : "Confirm recovery code"}
                  </button>
                </form>
              ) : (
                <form className="crm-login-form" onSubmit={handleRequestPasswordReset}>
                  <label>
                    <span>Admin email</span>
                    <input type="email" autoComplete="username" required value={resetEmail} onChange={(event) => setResetEmail(event.target.value)} />
                  </label>
                  <button type="submit" className="crm-primary-button" disabled={resetBusy || !csrf || !configured}>
                    {resetBusy ? "Sending code…" : "Send recovery code"}
                  </button>
                </form>
              )}
              {resetStage === "verify" && (
                <button type="button" className="crm-text-button" disabled={resetBusy} onClick={() => void requestPasswordResetCode()}>
                  Send another code
                </button>
              )}
              {resetStage === "password" && (
                <button
                  type="button"
                  className="crm-text-button"
                  onClick={() => {
                    setResetStage("request");
                    setResetToken("");
                    setResetCode("");
                    setResetPassword("");
                    setConfirmResetPassword("");
                    setResetMessage("");
                    setError("");
                  }}
                >
                  Start over with a new code
                </button>
              )}
              <button
                type="button"
                className="crm-text-button"
                onClick={() => {
                  setLoginMode("sign-in");
                  setResetToken("");
                  setResetCode("");
                  setResetPassword("");
                  setConfirmResetPassword("");
                  setResetMessage("");
                  setError("");
                }}
              >
                Back to sign in
              </button>
            </section>
          )}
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
            <Box size={17} /> Wheel catalogue <span>{products.filter((item) => item.active && !item.deletedAt).length}</span>
          </button>
          <button type="button" className={tab === "sales" ? "is-current" : ""} onClick={() => setTab("sales")}>
            <Receipt size={17} /> Quotes & orders <span>{sales.length}</span>
          </button>
          <button type="button" className={tab === "activity" ? "is-current" : ""} onClick={() => setTab("activity")}>
            <History size={17} /> Activity & reports
          </button>
          <button type="button" className={tab === "settings" ? "is-current" : ""} onClick={() => { setTab("settings"); setSettingsEmail(adminEmail); setSettingsMessage(""); setError(""); }}>
            <Settings size={17} /> Settings
          </button>
          <div className="crm-rail-bottom">
            <a href="/" className="crm-back-to-site">View public website <ArrowUpRight size={15} /></a>
          </div>
        </aside>

        <section className="crm-main crm-content">
          {error && <div className="crm-inline-error" role="alert"><CircleAlert size={17} />{error}</div>}
          <div className="crm-page-heading">
            <div>
              <p className="crm-overline">
                {tab === "enquiries" ? "CUSTOMER RELATIONSHIPS" : tab === "catalogue" ? "PUBLIC STORE CONTENT" : tab === "sales" ? "SALES OPERATIONS" : tab === "activity" ? "OPERATIONS OVERVIEW" : "ACCOUNT SECURITY"}
              </p>
              <h1>{tab === "enquiries" ? "Fitment enquiries" : tab === "catalogue" ? productView === "recycle-bin" ? "Product recycle bin" : "Wheel catalogue" : tab === "sales" ? "Quotes & orders" : tab === "activity" ? "Activity & reports" : "Account settings"}</h1>
              <p>
                {tab === "enquiries"
                  ? "Track customer requests, ownership, private notes, and follow-up dates."
                  : tab === "catalogue"
                    ? productView === "recycle-bin"
                      ? "Restore deleted products to return them to the catalogue and their previous visibility."
                      : "Manage product photos, categories, prices, sizes, stock, and suppliers."
                    : tab === "sales"
                      ? "Create quotes, turn accepted quotes into orders, and track manual payments and delivery."
                      : tab === "activity"
                        ? "Review CRM changes and download protected exports and backups."
                        : "Update your admin email and password."}
              </p>
            </div>
            <button className="crm-refresh-button" type="button" onClick={refreshData}><RefreshCw size={15} /> Refresh</button>
          </div>

          {tab === "sales" ? (
            <div className="crm-kpi-grid crm-sales-kpi-grid">
              <article><span>OPEN QUOTES</span><strong>{openQuotes}</strong><small><FileText size={14} /> Draft, sent, or accepted</small></article>
              <article><span>ACTIVE ORDERS</span><strong>{activeOrders}</strong><small><Truck size={14} /> Not yet delivered</small></article>
              <article><span>PAYMENTS RECORDED</span><strong>{formatCurrency(totalPaidUsd, "USD")} / {formatCurrency(totalPaidZwg, "ZWG")}</strong><small><Check size={14} /> Recorded by currency</small></article>
              <article><span>LOW STOCK</span><strong>{lowStockProducts}</strong><small><Box size={14} /> At or below reorder level</small></article>
            </div>
          ) : tab !== "settings" ? (
            <div className="crm-kpi-grid">
              <article><span>ALL ENQUIRIES</span><strong>{leads.length}</strong><small><Users size={14} /> Customer requests received</small></article>
              <article><span>NEW</span><strong>{newEnquiries}</strong><small><ClipboardList size={14} /> Awaiting first response</small></article>
              <article><span>IN PROGRESS</span><strong>{workingLeads}</strong><small><RefreshCw size={14} /> Contacted or quoted</small></article>
              <article><span>WON</span><strong>{wonEnquiries}</strong><small><Check size={14} /> Completed enquiries</small></article>
            </div>
          ) : null}

          {tab === "enquiries" && dueFollowUps > 0 && (
            <div className="crm-follow-up-alert" role="status">
              <CalendarDays size={16} />
              <span><strong>{dueFollowUps} follow-up {dueFollowUps === 1 ? "reminder is" : "reminders are"} due.</strong> Review the enquiry list and contact customers.</span>
            </div>
          )}

          {tab !== "settings" && <div className="crm-section-toolbar">
            <div className="crm-tab-switch" role="tablist" aria-label="CRM workspace">
              <button type="button" role="tab" aria-selected={tab === "enquiries"} onClick={() => setTab("enquiries")}>Enquiries</button>
              <button type="button" role="tab" aria-selected={tab === "catalogue"} onClick={() => setTab("catalogue")}>Catalogue</button>
              <button type="button" role="tab" aria-selected={tab === "sales"} onClick={() => setTab("sales")}>Sales</button>
              <button type="button" role="tab" aria-selected={tab === "activity"} onClick={() => setTab("activity")}>Activity</button>
            </div>
            {tab === "catalogue" && (
              <div className="crm-tab-switch" role="tablist" aria-label="Product management view">
                <button
                  type="button"
                  role="tab"
                  aria-selected={productView === "catalogue"}
                  onClick={() => {
                    setProductView("catalogue");
                    setProductPageNumber(1);
                  }}
                >
                  Products
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={productView === "recycle-bin"}
                  onClick={() => {
                    setProductView("recycle-bin");
                    setProductCategoryFilter("all");
                    setProductStockFilter("all");
                    setProductPageNumber(1);
                    setProductFormOpen(false);
                    resetProductDraft();
                  }}
                >
                  Recycle bin ({products.filter((product) => Boolean(product.deletedAt)).length})
                </button>
              </div>
            )}
            <label className="crm-search">
              <Search size={16} />
              <input
                aria-label="Search CRM records"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setProductPageNumber(1);
                  setLeadPageNumber(1);
                  setSalesPageNumber(1);
                  setActivityPageNumber(1);
                }}
                placeholder={
                  tab === "enquiries" ? "Search customers or vehicles"
                    : tab === "catalogue" ? productView === "recycle-bin" ? "Search deleted products" : "Search products, SKUs, or suppliers"
                      : tab === "sales" ? "Search customers or items"
                        : "Search activity"
                }
              />
            </label>
            {tab === "catalogue" && productView === "catalogue" && (
              <>
                <label className="crm-filter-select-wrap">
                  <span>Category</span>
                  <select className="crm-filter-select" value={productCategoryFilter} onChange={(event) => { setProductCategoryFilter(event.target.value); setProductPageNumber(1); }}>
                    <option value="all">All categories</option>
                    {productCategories.map((category) => <option key={category} value={category}>{category}</option>)}
                  </select>
                </label>
                <label className="crm-filter-select-wrap">
                  <span>Stock</span>
                  <select className="crm-filter-select" value={productStockFilter} onChange={(event) => { setProductStockFilter(event.target.value as typeof productStockFilter); setProductPageNumber(1); }}>
                    <option value="all">All stock</option>
                    <option value="low-stock">At reorder point</option>
                    <option value="in-stock">In stock</option>
                    <option value="out-of-stock">Out of stock</option>
                    <option value="check-availability">Check availability</option>
                  </select>
                </label>
              </>
            )}
            {tab === "sales" && (
              <>
                <label className="crm-filter-select-wrap">
                  <span>Record type</span>
                  <select className="crm-filter-select" value={salesTypeFilter} onChange={(event) => { setSalesTypeFilter(event.target.value as typeof salesTypeFilter); setSalesStatusFilter("all"); setSalesPageNumber(1); }}>
                    <option value="all">Quotes and orders</option>
                    <option value="quote">Quotes</option>
                    <option value="order">Orders</option>
                  </select>
                </label>
                <label className="crm-filter-select-wrap">
                  <span>Status</span>
                  <select className="crm-filter-select" value={salesStatusFilter} onChange={(event) => { setSalesStatusFilter(event.target.value); setSalesPageNumber(1); }}>
                    <option value="all">All statuses</option>
                    {(salesTypeFilter === "order" ? ORDER_STATUSES : salesTypeFilter === "quote" ? QUOTE_STATUSES : [...QUOTE_STATUSES, ...ORDER_STATUSES]).map((status) => <option key={status} value={status}>{status[0]!.toUpperCase() + status.slice(1)}</option>)}
                  </select>
                </label>
              </>
            )}
          </div>}

          {tab === "settings" ? (
            <section className="crm-settings-grid" aria-label="Account settings">
              <article className="crm-settings-card">
                <div className="crm-settings-card-heading">
                  <span><Mail size={17} /></span>
                  <div><h2>Admin email</h2><p>Used to sign in and receive password recovery codes.</p></div>
                </div>
                <p className="crm-settings-current">Current email <strong>{adminEmail}</strong></p>
                <form className="crm-settings-form" onSubmit={(event) => updateCredentials(event, { currentPassword: emailCurrentPassword, newEmail: settingsEmail }, "Admin email updated.")}>
                  <label><span>New email address</span><input type="email" autoComplete="email" required value={settingsEmail} onChange={(event) => setSettingsEmail(event.target.value)} /></label>
                  <label><span>Current password</span><input type="password" autoComplete="current-password" required value={emailCurrentPassword} onChange={(event) => setEmailCurrentPassword(event.target.value)} /></label>
                  <button className="crm-primary-button" type="submit" disabled={credentialsBusy || !settingsEmail.trim() || settingsEmail.trim().toLowerCase() === adminEmail.toLowerCase()}>
                    {credentialsBusy ? "Saving…" : "Update admin email"}
                  </button>
                </form>
              </article>
              <article className="crm-settings-card">
                <div className="crm-settings-card-heading">
                  <span><KeyRound size={17} /></span>
                  <div><h2>Change password</h2><p>Use at least 8 characters. Other active sessions will be signed out.</p></div>
                </div>
                <form className="crm-settings-form" onSubmit={(event) => {
                  if (newPasswordDraft !== confirmPasswordDraft) {
                    event.preventDefault();
                    setError("The new passwords do not match.");
                    return;
                  }
                  void updateCredentials(event, { currentPassword: passwordCurrentPassword, newPassword: newPasswordDraft }, "Password updated. Other CRM sessions have been signed out.");
                }}>
                  <label><span>Current password</span><input type="password" autoComplete="current-password" required value={passwordCurrentPassword} onChange={(event) => setPasswordCurrentPassword(event.target.value)} /></label>
                  <label><span>New password</span><input type="password" autoComplete="new-password" minLength={8} maxLength={1024} required value={newPasswordDraft} onChange={(event) => setNewPasswordDraft(event.target.value)} /></label>
                  <label><span>Confirm new password</span><input type="password" autoComplete="new-password" minLength={8} maxLength={1024} required value={confirmPasswordDraft} onChange={(event) => setConfirmPasswordDraft(event.target.value)} /></label>
                  <button className="crm-primary-button" type="submit" disabled={credentialsBusy}>
                    {credentialsBusy ? "Saving…" : "Update password"}
                  </button>
                </form>
              </article>
              {settingsMessage && <p className="crm-success crm-settings-message" role="status">{settingsMessage}</p>}
            </section>
          ) : tab === "enquiries" ? (
            <section className="crm-table-card" aria-label="Customer enquiries">
              <div className="crm-table-heading">
                <div><h2>Customer requests</h2><p>{filteredLeads.length} {filteredLeads.length === 1 ? "enquiry" : "enquiries"}</p></div>
                <div className="crm-table-actions">
                  <label className="crm-filter-select-wrap">
                    <span>Status</span>
                    <select className="crm-filter-select" value={leadStatusFilter} onChange={(event) => { setLeadStatusFilter(event.target.value as typeof leadStatusFilter); setLeadPageNumber(1); }}>
                      <option value="all">All statuses</option>
                      {LEAD_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                    </select>
                  </label>
                  <label className="crm-filter-select-wrap">
                    <span>Received</span>
                    <select className="crm-filter-select" value={leadDateFilter} onChange={(event) => { setLeadDateFilter(event.target.value as typeof leadDateFilter); setLeadPageNumber(1); }}>
                      <option value="all">Any time</option>
                      <option value="7">Last 7 days</option>
                      <option value="30">Last 30 days</option>
                      <option value="90">Last 90 days</option>
                    </select>
                  </label>
                  <button
                    className="crm-visibility-button crm-export-button"
                    type="button"
                    onClick={() => downloadCsv("royal-motors-enquiries.csv", ["Name", "Phone", "Vehicle", "Wheel request", "Received", "Status", "Assigned to", "Follow-up", "Customer notes"], filteredLeads.map((lead) => [lead.name, lead.phone, `${lead.make} ${lead.yearModel}`, `${lead.inches} ${lead.holes}`, lead.createdAt, lead.status, lead.assignedTo ?? "", lead.followUpAt ?? "", lead.notes]))}
                  >
                    <Download size={14} /> Export CSV
                  </button>
                </div>
              </div>
              {filteredLeads.length === 0 ? (
                <div className="crm-empty">
                  <ClipboardList size={24} />
                  <h3>{leads.length ? "No enquiries match these filters" : "Your enquiry inbox is ready"}</h3>
                  <p>{leads.length ? "Adjust the search, status, or received-date filters." : "New requests from the website will appear here with vehicle and wheel details."}</p>
                </div>
              ) : (
                <>
                  <div className="crm-table-scroll">
                    <table className="crm-data-table">
                      <thead><tr><th>Customer</th><th>Vehicle</th><th>Wheel request</th><th>Received</th><th>Status</th><th>Follow-up</th><th>Manage</th></tr></thead>
                      <tbody>
                        {leadPage.items.map((lead) => (
                          <Fragment key={lead.id}>
                            <tr>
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
                              <td>{lead.followUpAt ? formatLeadDate(lead.followUpAt) : "Not scheduled"}</td>
                              <td>
                                <button
                                  className="crm-visibility-button"
                                  type="button"
                                  aria-expanded={expandedLeadId === lead.id}
                                  onClick={() => {
                                    setExpandedLeadId(expandedLeadId === lead.id ? "" : lead.id);
                                    setLeadWorkflowDraft({ assignedTo: lead.assignedTo ?? "", followUpAt: toLocalDateTimeInput(lead.followUpAt) });
                                    setLeadNoteDraft("");
                                  }}
                                >
                                  {expandedLeadId === lead.id ? "Close" : "Follow-up"}
                                </button>
                              </td>
                            </tr>
                            {expandedLeadId === lead.id && (
                              <tr key={`${lead.id}-details`} className="crm-lead-details-row">
                                <td colSpan={7}>
                                  <div className="crm-lead-details">
                                    <div className="crm-lead-detail-fields">
                                      <label><span>Assigned to</span><input maxLength={100} placeholder="Staff member name" value={leadWorkflowDraft.assignedTo} onChange={(event) => setLeadWorkflowDraft({ ...leadWorkflowDraft, assignedTo: event.target.value })} /></label>
                                      <label><span>Follow-up reminder</span><input type="datetime-local" value={leadWorkflowDraft.followUpAt} onChange={(event) => setLeadWorkflowDraft({ ...leadWorkflowDraft, followUpAt: event.target.value })} /></label>
                                      <button className="crm-primary-button" type="button" disabled={savingId === lead.id} onClick={() => saveLeadWorkflow(lead)}>Save follow-up</button>
                                    </div>
                                    <div className="crm-internal-notes">
                                      <h3>Internal notes</h3>
                                      {(lead.internalNotes ?? []).length === 0 ? <p>No internal notes yet.</p> : (
                                        <ul>{lead.internalNotes?.map((note) => <li key={note.id}><strong>{note.author} · {formatLeadDate(note.createdAt)}</strong><span>{note.body}</span></li>)}</ul>
                                      )}
                                      <form onSubmit={(event) => { event.preventDefault(); addLeadNote(lead); }}>
                                        <label><span>Add a private note</span><textarea required maxLength={1000} rows={2} value={leadNoteDraft} onChange={(event) => setLeadNoteDraft(event.target.value)} /></label>
                                        <button className="crm-visibility-button" type="submit" disabled={savingId === lead.id || !leadNoteDraft.trim()}><FileText size={14} /> Save note</button>
                                      </form>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="crm-mobile-scroll-hint">Swipe the table horizontally to see all enquiry details.</p>
                </>
              )}
              <Pagination ariaLabel="Enquiry pages" noun="enquiries" currentPage={leadPage.currentPage} pageCount={leadPage.pageCount} firstItem={leadPage.firstItem} lastItem={leadPage.lastItem} total={filteredLeads.length} onPageChange={setLeadPageNumber} />
            </section>
          ) : tab === "catalogue" ? (
            <section className="crm-table-card" aria-label="Wheel catalogue manager">
              <div className="crm-table-heading">
                <div>
                  <h2>{productView === "recycle-bin" ? "Product recycle bin" : "Store products"}</h2>
                  <p>
                    {productView === "recycle-bin"
                      ? `${products.filter((product) => Boolean(product.deletedAt)).length} deleted products · restore any product to return it to its previous visibility`
                      : `${products.filter((item) => item.active && !item.deletedAt).length} currently visible to customers`}
                  </p>
                </div>
                {productView === "catalogue" && (
                  <div className="crm-table-actions">
                    <button className="crm-visibility-button crm-export-button" type="button" onClick={() => downloadCsv("royal-motors-inventory.csv", ["Name", "SKU", "Category", "Quantity on hand", "Reorder level", "Supplier", "Stock status", "Delivery estimate", "USD price", "ZWG price", "Visible"], filteredProducts.map((product) => [product.name, product.sku ?? "", product.category, product.quantityOnHand ?? "", product.reorderLevel ?? 0, product.supplier ?? "", product.stockStatus, product.deliveryTime, product.startingPriceUsd ?? "", product.startingPriceZwg ?? "", product.active ? "Yes" : "No"]))}>
                      <Download size={14} /> Export inventory
                    </button>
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
                )}
              </div>
              {productFormOpen && (
                <form id="crm-product-form" className="crm-product-form" onSubmit={saveProduct}>
                  <label><span>Style name</span><input required maxLength={100} value={productDraft.name} onChange={(event) => setProductDraft({ ...productDraft, name: event.target.value })} /></label>
                  <label>
                    <span>Category</span>
                    <input required maxLength={40} list="crm-category-options" value={productDraft.category} onChange={(event) => setProductDraft({ ...productDraft, category: event.target.value })} />
                    <datalist id="crm-category-options">{productCategories.map((category) => <option key={category} value={category} />)}</datalist>
                  </label>
                  <label><span>Style detail</span><input required maxLength={100} value={productDraft.style} onChange={(event) => setProductDraft({ ...productDraft, style: event.target.value })} /></label>
                  <label><span>SKU</span><input maxLength={50} placeholder="Optional stock code" value={productDraft.sku} onChange={(event) => setProductDraft({ ...productDraft, sku: event.target.value })} /></label>
                  <label>
                    <span>Quantity on hand</span>
                    <input
                      type="number"
                      min="0"
                      max="100000000"
                      step="1"
                      placeholder="Blank means untracked"
                      value={productDraft.quantityOnHand}
                      onChange={(event) => {
                        const quantityOnHand = event.target.value;
                        setProductDraft({
                          ...productDraft,
                          quantityOnHand,
                          ...(quantityOnHand !== "" ? { stockStatus: Number(quantityOnHand) > 0 ? "in-stock" : "out-of-stock" } : {}),
                        });
                      }}
                    />
                  </label>
                  <label><span>Supplier</span><input maxLength={120} value={productDraft.supplier} onChange={(event) => setProductDraft({ ...productDraft, supplier: event.target.value })} /></label>
                  <label><span>Reorder alert at</span><input type="number" min="0" max="100000000" step="1" value={productDraft.reorderLevel} onChange={(event) => setProductDraft({ ...productDraft, reorderLevel: event.target.value })} /></label>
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
                    <select disabled={productDraft.quantityOnHand !== ""} value={productDraft.stockStatus} onChange={(event) => setProductDraft({ ...productDraft, stockStatus: event.target.value as CatalogueProduct["stockStatus"] })}>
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
                {productPage.products.map((product) => (
                  <article className={`crm-product-row${product.active ? "" : " is-hidden"}`} key={product.id}>
                    <img src={product.image} alt="" />
                    <div className="crm-product-info">
                      <strong>{product.name}</strong>
                      <span>{product.category} · {product.style}{product.sku ? ` · SKU ${product.sku}` : ""}</span>
                      <span>
                        {productStockLabel(product.stockStatus ?? "check-availability")}
                        {product.quantityOnHand !== null && product.quantityOnHand !== undefined ? ` · ${product.quantityOnHand} on hand` : " · Quantity untracked"}
                        {product.supplier ? ` · Supplier: ${product.supplier}` : ""}
                      </span>
                      <span>Delivery: {product.deliveryTime ?? "Confirm with team"}</span>
                      {product.quantityOnHand !== null && product.quantityOnHand !== undefined && product.quantityOnHand <= (product.reorderLevel ?? 0) && (
                        <span className="crm-stock-warning">Reorder point reached ({product.reorderLevel ?? 0})</span>
                      )}
                      <span className="crm-product-price">{formatStartingPrices(product) ?? "Prices not set"}{product.priceIsSample ? " · Sample" : ""}</span>
                      {product.deletedAt && <span>Deleted: {formatLeadDate(product.deletedAt)}</span>}
                    </div>
                    <div className="crm-product-actions">
                      {productView === "recycle-bin" ? (
                        <>
                          <span className="crm-product-state">In recycle bin</span>
                          <button className="crm-visibility-button" type="button" disabled={savingId === product.id} onClick={() => void restoreProduct(product)}>
                            <RotateCcw size={13} /> Restore
                          </button>
                        </>
                      ) : (
                        <>
                          <span className={`crm-product-state${product.active ? " is-live" : ""}`}>{product.active ? "Visible" : "Hidden"}</span>
                          <button className="crm-visibility-button" type="button" onClick={() => editProduct(product)}>
                            Edit product
                          </button>
                          <button className="crm-visibility-button" type="button" disabled={savingId === product.id} onClick={() => toggleProduct(product)}>
                            {product.active ? "Hide from site" : "Show on site"}
                          </button>
                          <button className="crm-visibility-button" type="button" disabled={savingId === product.id} onClick={() => void moveProductToRecycleBin(product)}>
                            <Trash2 size={13} /> Move to bin
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                ))}
                {filteredProducts.length === 0 && (
                  <p className="crm-empty-inline">
                    {productView === "recycle-bin" ? "The recycle bin is empty." : "No catalogue styles match your search."}
                  </p>
                )}
              </div>
              <Pagination ariaLabel="Product list pages" noun="products" currentPage={productPage.currentPage} pageCount={productPage.pageCount} firstItem={productPage.firstItem} lastItem={productPage.lastItem} total={filteredProducts.length} onPageChange={setProductPageNumber} />
            </section>
          ) : tab === "sales" ? (
            <section className="crm-table-card" aria-label="Quotes and orders">
              <div className="crm-table-heading">
                <div><h2>Quotes & orders</h2><p>{filteredSales.length} sales records · {lowStockProducts} products at or below reorder level</p></div>
                <div className="crm-table-actions">
                  <button
                    className="crm-visibility-button crm-export-button"
                    type="button"
                    onClick={() => downloadCsv("royal-motors-sales.csv", ["Type", "Status", "Customer", "Phone", "Item", "Quantity", "Currency", "Total", "Paid", "Balance", "Delivery status", "Tracking reference", "Created"], filteredSales.map((sale) => {
                      const paid = sale.payments.reduce((sum, payment) => sum + payment.amount, 0);
                      return [sale.type, sale.status, sale.customerName, sale.phone, sale.itemDescription, sale.quantity, sale.currency, sale.total, paid, Math.max(0, sale.total - paid), sale.deliveryStatus, sale.trackingReference, sale.createdAt];
                    }))}
                  >
                    <Download size={14} /> Export CSV
                  </button>
                  <button className="crm-primary-button" type="button" onClick={() => setSaleFormOpen(!saleFormOpen)}>
                    <Receipt size={15} /> {saleFormOpen ? "Close form" : "New quote / order"}
                  </button>
                </div>
              </div>
              {saleFormOpen && (
                <form className="crm-product-form crm-sale-form" onSubmit={createSale}>
                  <label>
                    <span>Record type</span>
                    <select value={saleDraft.type} onChange={(event) => setSaleDraft({ ...saleDraft, type: event.target.value as SaleDraft["type"] })}>
                      <option value="quote">Quote</option>
                      <option value="order">Order</option>
                    </select>
                  </label>
                  <label>
                    <span>Link enquiry (optional)</span>
                    <select value={saleDraft.leadId} onChange={(event) => {
                      const lead = leads.find((item) => item.id === event.target.value);
                      setSaleDraft({ ...saleDraft, leadId: event.target.value, customerName: lead?.name ?? saleDraft.customerName, phone: lead?.phone ?? saleDraft.phone });
                    }}>
                      <option value="">Manual customer</option>
                      {leads.map((lead) => <option key={lead.id} value={lead.id}>{lead.name} · {lead.phone}</option>)}
                    </select>
                  </label>
                  <label><span>Customer name</span><input required maxLength={120} value={saleDraft.customerName} onChange={(event) => setSaleDraft({ ...saleDraft, customerName: event.target.value })} /></label>
                  <label><span>Phone / WhatsApp</span><input required maxLength={50} value={saleDraft.phone} onChange={(event) => setSaleDraft({ ...saleDraft, phone: event.target.value })} /></label>
                  <label>
                    <span>Catalogue product (optional)</span>
                    <select value={saleDraft.productId} onChange={(event) => {
                      const product = products.find((item) => item.id === event.target.value);
                      const price = product?.priceIsSample
                        ? null
                        : saleDraft.currency === "USD" ? product?.startingPriceUsd : product?.startingPriceZwg;
                      setSaleDraft({
                        ...saleDraft,
                        productId: event.target.value,
                        itemDescription: product?.name ?? "",
                        total: typeof price === "number" ? String(price * Number(saleDraft.quantity || 1)) : "",
                      });
                    }}>
                      <option value="">Custom / multiple items</option>
                      {products.filter((product) => !product.deletedAt).map((product) => <option key={product.id} value={product.id}>{product.name}{product.quantityOnHand !== null && product.quantityOnHand !== undefined ? ` · ${product.quantityOnHand} available` : " · untracked stock"}</option>)}
                    </select>
                  </label>
                  <label><span>Item / work description</span><input required maxLength={240} value={saleDraft.itemDescription} onChange={(event) => setSaleDraft({ ...saleDraft, itemDescription: event.target.value })} /></label>
                  <label><span>Quantity</span><input type="number" min="1" step="1" required value={saleDraft.quantity} onChange={(event) => {
                    const quantity = event.target.value;
                    const product = products.find((item) => item.id === saleDraft.productId);
                    const unitPrice = product?.priceIsSample
                      ? null
                      : saleDraft.currency === "USD" ? product?.startingPriceUsd : product?.startingPriceZwg;
                    setSaleDraft({ ...saleDraft, quantity, total: typeof unitPrice === "number" ? String(unitPrice * Number(quantity || 1)) : saleDraft.total });
                  }} /></label>
                  <label>
                    <span>Currency</span>
                    <select value={saleDraft.currency} onChange={(event) => {
                      const currency = event.target.value as SaleDraft["currency"];
                      const product = products.find((item) => item.id === saleDraft.productId);
                      const price = product?.priceIsSample
                        ? null
                        : currency === "USD" ? product?.startingPriceUsd : product?.startingPriceZwg;
                      setSaleDraft({ ...saleDraft, currency, total: typeof price === "number" ? String(price * Number(saleDraft.quantity || 1)) : "" });
                    }}>
                      <option value="USD">USD</option><option value="ZWG">ZWG</option>
                    </select>
                  </label>
                  <label><span>Total amount</span><input type="number" min="0.01" step="0.01" required value={saleDraft.total} onChange={(event) => setSaleDraft({ ...saleDraft, total: event.target.value })} /></label>
                  <p className="crm-form-note">Creating an order or converting an accepted quote reserves tracked stock. Cancelling before dispatch returns it to stock. Payments are recorded manually.</p>
                  {products.find((item) => item.id === saleDraft.productId)?.priceIsSample && <p className="crm-form-note">This catalogue product has sample pricing; enter the confirmed quote total manually.</p>}
                  <div className="crm-product-form-actions">
                    <button className="crm-primary-button" type="submit" disabled={saleBusy}>{saleBusy ? "Saving…" : `Create ${saleDraft.type}`}</button>
                  </div>
                </form>
              )}
              {filteredSales.length === 0 ? (
                <div className="crm-empty">
                  <Receipt size={24} />
                  <h3>{sales.length ? "No sales records match your search" : "No quotes or orders yet"}</h3>
                  <p>Create a quote from an enquiry or enter a manual customer record. Payments are logged as they are received.</p>
                </div>
              ) : (
                <div className="crm-sales-list">
                  {salesPage.items.map((sale) => {
                    const paid = sale.payments.reduce((sum, payment) => sum + payment.amount, 0);
                    return (
                      <article className="crm-sale-row" key={sale.id}>
                        <div className="crm-sale-summary">
                          <div>
                            <span className={`crm-sale-type is-${sale.type}`}>{sale.type === "quote" ? "QUOTE" : "ORDER"}</span>
                            <strong>{sale.customerName}</strong>
                            <a href={`tel:${sale.phone.replace(/[^\d+]/g, "")}`}>{sale.phone}</a>
                            <span>{sale.itemDescription} · Qty {sale.quantity}</span>
                            {sale.productId && sale.inventoryDeducted && <span className="crm-stock-note">Stock reserved against catalogue quantity.</span>}
                          </div>
                          <div className="crm-sale-total">
                            <strong>{formatCurrency(sale.total, sale.currency)}</strong>
                            <span>Paid {formatCurrency(paid, sale.currency)}</span>
                            <span>Balance {formatCurrency(Math.max(0, sale.total - paid), sale.currency)}</span>
                          </div>
                        </div>
                        <div className="crm-sale-controls">
                          <label className="crm-filter-select-wrap">
                            <span>{sale.type === "quote" ? "Quote status" : "Order status"}</span>
                            <select className="crm-filter-select" value={sale.status} disabled={savingId === sale.id} onChange={(event) => updateSale(sale, { status: event.target.value })}>
                              {(sale.type === "quote" ? QUOTE_STATUSES : ORDER_STATUSES).map((status) => <option key={status} value={status}>{status[0]!.toUpperCase() + status.slice(1)}</option>)}
                            </select>
                          </label>
                          {sale.type === "quote" && sale.status === "accepted" && (
                            <button className="crm-primary-button" type="button" disabled={savingId === sale.id} onClick={() => updateSale(sale, { convertToOrder: true })}>Convert to order</button>
                          )}
                          {sale.type === "quote" && (
                            <button className="crm-visibility-button" type="button" onClick={() => {
                              setPrintSaleId(sale.id);
                              window.requestAnimationFrame(() => {
                                window.print();
                                setPrintSaleId("");
                              });
                            }}>
                              <FileText size={14} /> Print quote
                            </button>
                          )}
                          <button
                            className="crm-visibility-button"
                            type="button"
                            aria-expanded={expandedSaleId === sale.id}
                            onClick={() => {
                              setExpandedSaleId(expandedSaleId === sale.id ? "" : sale.id);
                              setSaleDeliveryDraft({ deliveryStatus: sale.deliveryStatus, trackingReference: sale.trackingReference, deliveryNotes: sale.deliveryNotes });
                              setPaymentDraft({ amount: "", method: "cash", reference: "", notes: "" });
                            }}
                          >
                            {expandedSaleId === sale.id ? "Close details" : "Payments & delivery"}
                          </button>
                        </div>
                        {expandedSaleId === sale.id && (
                          <div className="crm-sale-details">
                            <section>
                              <h3>Manual payments</h3>
                              {(sale.payments ?? []).length === 0 ? <p>No payments recorded yet.</p> : (
                                <ul className="crm-payment-list">
                                  {sale.payments.map((payment) => <li key={payment.id}><strong>{formatCurrency(payment.amount, sale.currency)} · {payment.method}</strong><span>{formatLeadDate(payment.createdAt)}{payment.reference ? ` · Ref: ${payment.reference}` : ""}</span>{payment.notes && <small>{payment.notes}</small>}</li>)}
                                </ul>
                              )}
                              <form className="crm-payment-form" onSubmit={(event) => { event.preventDefault(); recordSalePayment(sale); }}>
                                <label><span>Amount received ({sale.currency})</span><input type="number" min="0.01" step="0.01" required value={paymentDraft.amount} onChange={(event) => setPaymentDraft({ ...paymentDraft, amount: event.target.value })} /></label>
                                <label><span>Method</span><select value={paymentDraft.method} onChange={(event) => setPaymentDraft({ ...paymentDraft, method: event.target.value as SalePayment["method"] })}><option value="cash">Cash</option><option value="bank">Bank transfer</option><option value="mobile-money">Mobile money</option><option value="other">Other</option></select></label>
                                <label><span>Reference</span><input maxLength={100} value={paymentDraft.reference} onChange={(event) => setPaymentDraft({ ...paymentDraft, reference: event.target.value })} /></label>
                                <label><span>Payment note</span><input maxLength={300} value={paymentDraft.notes} onChange={(event) => setPaymentDraft({ ...paymentDraft, notes: event.target.value })} /></label>
                                <button className="crm-primary-button" type="submit" disabled={savingId === sale.id}>Record payment</button>
                              </form>
                            </section>
                            {sale.type === "order" && (
                              <section className="crm-delivery-panel">
                                <h3>Delivery tracking</h3>
                                <label><span>Delivery status</span><select value={saleDeliveryDraft.deliveryStatus} onChange={(event) => setSaleDeliveryDraft({ ...saleDeliveryDraft, deliveryStatus: event.target.value as SaleRecord["deliveryStatus"] })}><option value="pending">Pending</option><option value="preparing">Preparing</option><option value="ready">Ready for collection</option><option value="dispatched">Dispatched</option><option value="delivered">Delivered</option></select></label>
                                <label><span>Tracking / delivery reference</span><input maxLength={100} value={saleDeliveryDraft.trackingReference} onChange={(event) => setSaleDeliveryDraft({ ...saleDeliveryDraft, trackingReference: event.target.value })} /></label>
                                <label><span>Delivery notes</span><textarea maxLength={500} rows={3} value={saleDeliveryDraft.deliveryNotes} onChange={(event) => setSaleDeliveryDraft({ ...saleDeliveryDraft, deliveryNotes: event.target.value })} /></label>
                                <button className="crm-primary-button" type="button" disabled={savingId === sale.id} onClick={() => updateSale(sale, saleDeliveryDraft)}>Save delivery</button>
                                {sale.inventoryDeducted && <p className="crm-form-note">Stock was reserved when this order was opened. It is returned only if cancelled before dispatch.</p>}
                              </section>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
              <Pagination ariaLabel="Quote and order pages" noun="records" currentPage={salesPage.currentPage} pageCount={salesPage.pageCount} firstItem={salesPage.firstItem} lastItem={salesPage.lastItem} total={filteredSales.length} onPageChange={setSalesPageNumber} />
            </section>
          ) : (
            <section className="crm-table-card" aria-label="CRM activity and reports">
              <div className="crm-table-heading">
                <div><h2>Recent activity</h2><p>{activity.length} recorded events · latest {Math.min(activity.length, 1000)} retained</p></div>
                <div className="crm-table-actions">
                  <button className="crm-visibility-button crm-export-button" type="button" onClick={() => downloadCsv("royal-motors-crm-activity.csv", ["Date", "Action", "Description", "Record ID"], filteredActivity.map((item) => [item.createdAt, item.action, item.description, item.recordId ?? ""]))}>
                    <Download size={14} /> Export activity
                  </button>
                  <button className="crm-primary-button" type="button" onClick={downloadBackup}><Download size={15} /> Download full backup</button>
                </div>
              </div>
              <div className="crm-activity-list">
                {activityPage.items.length === 0 ? (
                  <div className="crm-empty"><Activity size={24} /><h3>No activity yet</h3><p>CRM changes, payments, and new enquiries will be logged here.</p></div>
                ) : activityPage.items.map((item) => (
                  <article className="crm-activity-item" key={item.id}>
                    <span className="crm-activity-icon"><History size={16} /></span>
                    <div><strong>{item.description}</strong><span>{formatLeadDate(item.createdAt)} · {item.action.replace(/_/g, " ")}</span></div>
                  </article>
                ))}
              </div>
              <Pagination ariaLabel="Activity pages" noun="events" currentPage={activityPage.currentPage} pageCount={activityPage.pageCount} firstItem={activityPage.firstItem} lastItem={activityPage.lastItem} total={filteredActivity.length} onPageChange={setActivityPageNumber} />
            </section>
          )}
          <p className="crm-data-note">
            <ShieldCheck size={14} />
            {tab === "settings"
              ? "Account changes are saved securely. Changing your password signs out other active CRM sessions."
              : tab === "sales"
              ? "Payments are recorded manually; verify funds separately. Confirm order stock and delivery details before dispatch."
              : tab === "activity"
                ? "The JSON backup contains customer and sales information and should be stored securely."
                : "Customer details are restricted to authenticated staff. Catalogue changes appear on the public website after refresh."}
          </p>
          {printSale && (
            <article className="crm-print-quote">
              <header>
                <img src="/logo.png" alt="Royal Motors" />
                <span>ROYAL MOTORS · CUSTOMER QUOTE</span>
              </header>
              <h1>Fitment quote</h1>
              <p>Reference {printSale.id} · Prepared {formatLeadDate(printSale.createdAt)}</p>
              <section>
                <h2>Prepared for</h2>
                <strong>{printSale.customerName}</strong>
                <span>{printSale.phone}</span>
              </section>
              <table>
                <thead><tr><th>Item / work</th><th>Qty</th><th>Total</th></tr></thead>
                <tbody><tr><td>{printSale.itemDescription}</td><td>{printSale.quantity}</td><td>{formatCurrency(printSale.total, printSale.currency)}</td></tr></tbody>
              </table>
              <p className="crm-print-total">Quote total <strong>{formatCurrency(printSale.total, printSale.currency)}</strong></p>
              <p>Confirm wheel size, stud pattern, offset, and vehicle clearance with Royal Motors before confirming the order.</p>
            </article>
          )}
        </section>
      </div>
    </main>
  );
}
