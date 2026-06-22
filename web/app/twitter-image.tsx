import { ogAlt, ogSize, renderCard } from "./_og/card";

// Twitter card image — identical to the Open Graph card.
export const dynamic = "force-static";
export const size = ogSize;
export const contentType = "image/png";
export const alt = ogAlt;

export default function TwitterImage() {
  return renderCard();
}
