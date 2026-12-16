/**
 * What the customer app's Menu tab shows. Items and prices come from the design canvas (Cardápio board):
 * confirm them with the shop before launch. There is no stock system yet, so nothing shows "Sold out".
 * `program` says which card the item stamps; it must match a loyalty_programs id.
 */
export type MenuItem = {
  id: string; name: string; description: string; priceEur: number; program: "coffee" | "bowl" | "sandwich"; image: string; alt: string;
};

export const MENU: MenuItem[] = [
  { id: "house-acai", name: "House açaí", description: "Kiwi, strawberry, blueberry, granola", priceEur: 9.9, program: "bowl", image: "/brand/menu/bowl.jpg", alt: "Açaí bowl with kiwi, strawberry and blueberry" },
  { id: "latte", name: "Latte", description: "Double espresso, your choice of milk", priceEur: 4.5, program: "coffee", image: "/brand/menu/coffee.jpg", alt: "Latte in a Roots cup" },
  { id: "granola-bowl", name: "Granola bowl", description: "Blackberry, banana, strawberry", priceEur: 9.9, program: "bowl", image: "/brand/menu/granola.jpg", alt: "Granola bowl with blackberry, banana and strawberry" },
  { id: "hot-sandwich", name: "Hot sandwich", description: "Baked fresh, made to go", priceEur: 12, program: "sandwich", image: "/brand/menu/sandwich.jpg", alt: "Wrapped hot sandwich" },
  { id: "banana-acai", name: "Banana açaí", description: "Almond, goji, blueberry", priceEur: 9.9, program: "bowl", image: "/brand/menu/banana.jpg", alt: "Açaí bowl with banana, almond and goji" },
];

export const MENU_FILTERS = [
  { id: "all", label: "All" },
  { id: "bowl", label: "Bowls" },
  { id: "coffee", label: "Coffee" },
  { id: "sandwich", label: "Sandwiches" },
] as const;

export function euro(amount: number) {
  return new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" }).format(amount);
}

/** "1 bowl stamp": the card an item fills, in the design's words. */
export function stampLabel(program: MenuItem["program"]) {
  return `1 ${program} stamp`;
}
