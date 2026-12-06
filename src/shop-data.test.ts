import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatStartingPrices } from "./shop-data.ts";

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
