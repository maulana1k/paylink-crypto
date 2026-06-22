import { ogAlt, ogSize, renderCard } from "./_og/card";

// Link-preview card (1200×630), statically generated at build time so it works
// under output: export. Lives at the app root, so it applies to every route
// (including /r). See ./_og/card for the shared render.
export const dynamic = "force-static";
export const size = ogSize;
export const contentType = "image/png";
export const alt = ogAlt;

export default function OpengraphImage() {
  return renderCard();
}
