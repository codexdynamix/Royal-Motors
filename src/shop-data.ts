export type CatalogueProduct = {
  id: string;
  name: string;
  style: string;
  category: string;
  image: string;
  alt: string;
  summary: string;
  sizes: string[];
  active: boolean;
  stockStatus: ProductStockStatus;
  deliveryTime: string;
  sku?: string;
  quantityOnHand?: number | null;
  supplier?: string;
  reorderLevel?: number;
  startingPriceUsd?: number | null;
  startingPriceZwg?: number | null;
  priceIsSample?: boolean;
  deletedAt?: string | null;
};

export type ProductStockStatus = "in-stock" | "out-of-stock" | "check-availability";
export type CatalogueStockFilter = "all" | ProductStockStatus;
export type CatalogueSortOrder = "featured" | "price-low" | "price-high" | "name";

export type CatalogueFilters = {
  category: string;
  search: string;
  size: string;
  stock: CatalogueStockFilter;
  sort: CatalogueSortOrder;
};

export type CatalogueProductPage = {
  currentPage: number;
  pageCount: number;
  firstItem: number;
  lastItem: number;
  products: CatalogueProduct[];
};

export type PaginatedItems<T> = {
  currentPage: number;
  pageCount: number;
  firstItem: number;
  lastItem: number;
  items: T[];
};

export const wheelSizes = ["15", "16", "17", "18", "20", "21"] as const;

export function productStockLabel(status: ProductStockStatus): string {
  switch (status) {
    case "in-stock":
      return "In stock";
    case "out-of-stock":
      return "Out of stock";
    case "check-availability":
      return "Check availability";
  }
}

export function filterCatalogueProducts(
  products: CatalogueProduct[],
  filters: CatalogueFilters,
): CatalogueProduct[] {
  const query = filters.search.trim().toLowerCase();
  const filtered = products.filter((product) => {
    const matchesCategory = filters.category === "All styles" || product.category === filters.category;
    const matchesSearch =
      !query ||
      `${product.name} ${product.style} ${product.category} ${product.summary}`.toLowerCase().includes(query);
    const matchesSize = !filters.size || product.sizes.includes(filters.size);
    const matchesStock = filters.stock === "all" || (product.stockStatus ?? "check-availability") === filters.stock;
    return product.active && !product.deletedAt && matchesCategory && matchesSearch && matchesSize && matchesStock;
  });

  if (filters.sort === "price-low" || filters.sort === "price-high") {
    filtered.sort((a, b) => {
      const priceA = a.startingPriceUsd ?? null;
      const priceB = b.startingPriceUsd ?? null;
      if (priceA === null) return priceB === null ? 0 : 1;
      if (priceB === null) return -1;
      return filters.sort === "price-low" ? priceA - priceB : priceB - priceA;
    });
  } else if (filters.sort === "name") {
    filtered.sort((a, b) => a.name.localeCompare(b.name));
  }

  return filtered;
}

export function paginateCatalogueProducts(
  products: CatalogueProduct[],
  page: number,
  pageSize: number,
): CatalogueProductPage {
  const { items, ...result } = paginateItems(products, page, pageSize);
  return { ...result, products: items };
}

export function paginateItems<T>(items: T[], page: number, pageSize: number): PaginatedItems<T> {
  if (!Number.isInteger(pageSize) || pageSize < 1) {
    throw new RangeError("Catalogue page size must be a positive integer.");
  }

  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const requestedPage = Number.isFinite(page) ? Math.floor(page) : 1;
  const currentPage = Math.min(Math.max(1, requestedPage), pageCount);
  const startIndex = (currentPage - 1) * pageSize;
  const pageItems = items.slice(startIndex, startIndex + pageSize);

  return {
    currentPage,
    pageCount,
    firstItem: pageItems.length === 0 ? 0 : startIndex + 1,
    lastItem: startIndex + pageItems.length,
    items: pageItems,
  };
}

export function formatStartingPrices(
  product: Pick<CatalogueProduct, "startingPriceUsd" | "startingPriceZwg">,
): string | null {
  const usd = product.startingPriceUsd;
  const zwg = product.startingPriceZwg;
  if (
    typeof usd !== "number" ||
    typeof zwg !== "number" ||
    !Number.isFinite(usd) ||
    !Number.isFinite(zwg) ||
    usd <= 0 ||
    zwg <= 0
  ) {
    return null;
  }

  const formatAmount = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
  return `US$${formatAmount.format(usd)} / ZWG ${formatAmount.format(zwg)}`;
}

export const starterCatalogue: CatalogueProduct[] = [
  {
    id: "silver-monoblock",
    name: "Brushed silver monoblock",
    style: "Deep dish · polished lip",
    category: "Deep dish",
    image: "/media/slide-1.jpg",
    alt: "Brushed silver deep-dish five-spoke alloy wheel",
    summary: "A classic deep-dish profile with a bright, mirror-polished edge.",
    sizes: [...wheelSizes],
    active: true,
    stockStatus: "check-availability",
    deliveryTime: "Confirm with team",
    startingPriceUsd: 180,
    startingPriceZwg: 4680,
    priceIsSample: true,
  },
  {
    id: "satin-bronze-concave",
    name: "Satin bronze concave",
    style: "Y-spoke · performance look",
    category: "Concave",
    image: "/media/slide-2.jpg",
    alt: "Satin bronze concave Y-spoke alloy wheel",
    summary: "Warm bronze colour and a sculpted spoke design for a confident stance.",
    sizes: [...wheelSizes],
    active: true,
    stockStatus: "check-availability",
    deliveryTime: "Confirm with team",
    startingPriceUsd: 220,
    startingPriceZwg: 5720,
    priceIsSample: true,
  },
  {
    id: "silver-multi-spoke",
    name: "Silver multi-spoke",
    style: "Clean lines · everyday luxury",
    category: "Multi-spoke",
    image: "/media/slide-3.jpg",
    alt: "Silver multi-spoke alloy wheels fitted to a luxury sedan",
    summary: "An understated multi-spoke style that works across refined daily drivers.",
    sizes: [...wheelSizes],
    active: true,
    stockStatus: "check-availability",
    deliveryTime: "Confirm with team",
    startingPriceUsd: 195,
    startingPriceZwg: 5070,
    priceIsSample: true,
  },
  {
    id: "suv-road-presence",
    name: "SUV road presence",
    style: "Bold profile · luxury SUV",
    category: "SUV",
    image: "/media/stance.jpg",
    alt: "Multi-spoke alloy wheel fitted to a black luxury SUV",
    summary: "A strong, premium look for SUVs. Confirm offset and clearance before ordering.",
    sizes: [...wheelSizes],
    active: true,
    stockStatus: "check-availability",
    deliveryTime: "Confirm with team",
    startingPriceUsd: 280,
    startingPriceZwg: 7280,
    priceIsSample: true,
  },
];
