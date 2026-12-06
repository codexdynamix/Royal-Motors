import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Storefront } from "../src/site-app";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Storefront root element was not found");
}

createRoot(rootElement).render(
  <StrictMode>
    <Storefront />
  </StrictMode>,
);
