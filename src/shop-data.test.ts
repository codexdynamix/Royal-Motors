import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  filterCatalogueProducts,
  formatStartingPrices,
  paginateItems,
  paginateCatalogueProducts,
  productStockLabel,
  starterCatalogue,
} from "./shop-data.ts";

describe("formatStartingPrices", () => {
  it("formats USD and ZWG starting prices together", () => {
    assert.equal(
      formatStartingPrices({ startingPriceUsd: 1234.5, startingPriceZwg: 6000 }),
      "US$1,234.5 / ZWG 6,000",
    );
  });

  it("returns no price label when either currency is unavailable", () => {
    assert.equal(formatStartingPrices({ startingPriceUsd: 100, startingPriceZwg: null }), null);
    assert.equal(formatStartingPrices({ startingPriceUsd: 0, startingPriceZwg: 100 }), null);
  });
});

describe("filterCatalogueProducts", () => {
  it("combines category, size, and stock filters", () => {
    const products = [
      { ...starterCatalogue[0]!, stockStatus: "in-stock" as const, sizes: ["18"] },
      { ...starterCatalogue[1]!, stockStatus: "out-of-stock" as const, sizes: ["18"] },
      { ...starterCatalogue[2]!, stockStatus: "in-stock" as const, sizes: ["20"] },
    ];

    const result = filterCatalogueProducts(products, {
      category: "Deep dish",
      search: "",
      size: "18",
      stock: "in-stock",
      sort: "featured",
    });

    assert.deepEqual(result.map((product) => product.id), ["silver-monoblock"]);
  });

  it("sorts by price while placing products without a price last", () => {
    const products = [
      { ...starterCatalogue[0]!, startingPriceUsd: null },
      { ...starterCatalogue[1]! },
      { ...starterCatalogue[2]! },
    ];
    const result = filterCatalogueProducts(products, {
      category: "All styles",
      search: "",
      size: "",
      stock: "all",
      sort: "price-low",
    });

    assert.deepEqual(result.map((product) => product.id), [
      "silver-multi-spoke",
      "satin-bronze-concave",
      "silver-monoblock",
    ]);
  });

  it("does not show catalogue items hidden by CRM", () => {
    const products = starterCatalogue.map((product) => ({ ...product, active: false }));
    const result = filterCatalogueProducts(products, {
      category: "All styles",
      search: "",
      size: "",
      stock: "all",
      sort: "featured",
    });

    assert.deepEqual(result, []);
  });

  it("does not show products moved to the CRM recycle bin", () => {
    const products = starterCatalogue.map((product, index) => ({
      ...product,
      deletedAt: index === 1 ? "2026-12-06T00:00:00Z" : null,
    }));
    const result = filterCatalogueProducts(products, {
      category: "All styles",
      search: "",
      size: "",
      stock: "all",
      sort: "featured",
    });

    assert.deepEqual(result.map((product) => product.id), ["silver-monoblock", "silver-multi-spoke", "suv-road-presence"]);
  });
});

describe("productStockLabel", () => {
  it("uses clear labels for each public stock state", () => {
    assert.equal(productStockLabel("in-stock"), "In stock");
    assert.equal(productStockLabel("out-of-stock"), "Out of stock");
    assert.equal(productStockLabel("check-availability"), "Check availability");
  });
});

describe("paginateCatalogueProducts", () => {
  it("returns the requested slice and clamps pages beyond the last product", () => {
    const products = Array.from({ length: 12 }, (_, index) => ({
      ...starterCatalogue[index % starterCatalogue.length]!,
      id: `product-${index + 1}`,
    }));

    const page = paginateCatalogueProducts(products, 2, 5);
    assert.equal(page.currentPage, 2);
    assert.equal(page.pageCount, 3);
    assert.equal(page.firstItem, 6);
    assert.equal(page.lastItem, 10);
    assert.deepEqual(page.products.map((product) => product.id), [
      "product-6",
      "product-7",
      "product-8",
      "product-9",
      "product-10",
    ]);

    const lastPage = paginateCatalogueProducts(products, 9, 5);
    assert.equal(lastPage.currentPage, 3);
    assert.equal(lastPage.firstItem, 11);
    assert.equal(lastPage.lastItem, 12);
  });

  describe("paginateItems", () => {
    it("supports paginating other CRM records and clamps invalid pages", () => {
      const records = Array.from({ length: 11 }, (_, index) => `record-${index + 1}`);
      const page = paginateItems(records, 0, 10);

      assert.equal(page.currentPage, 1);
      assert.equal(page.pageCount, 2);
      assert.equal(page.firstItem, 1);
      assert.equal(page.lastItem, 10);
      assert.deepEqual(page.items, records.slice(0, 10));
    });
  });

  it("shows a stable empty page when there are no products", () => {
    assert.deepEqual(paginateCatalogueProducts([], 1, 10), {
      currentPage: 1,
      pageCount: 1,
      firstItem: 0,
      lastItem: 0,
      products: [],
    });
  });
});
