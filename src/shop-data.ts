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
  startingPriceUsd?: number | null;
  startingPriceZwg?: number | null;
  priceIsSample?: boolean;
};

export const wheelSizes = ["15", "16", "17", "18", "20", "21"] as const;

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
    startingPriceUsd: 280,
    startingPriceZwg: 7280,
    priceIsSample: true,
  },
];
