import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  filterCatalogueProducts,
  formatStartingPrices,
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
});

describe("productStockLabel", () => {
  it("uses clear labels for each public stock state", () => {
    assert.equal(productStockLabel("in-stock"), "In stock");
    assert.equal(productStockLabel("out-of-stock"), "Out of stock");
    assert.equal(productStockLabel("check-availability"), "Check availability");
  });
});
