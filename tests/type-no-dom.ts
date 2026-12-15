import { truncate, type DOMCompatibleElement } from "../dist/compat.mjs";

truncate("short text", { font: "16px sans-serif", maxWidth: 300 });

export const customElement = {
  nodeType: 1,
  textContent: "short text",
  clientWidth: 300,
} satisfies DOMCompatibleElement;
