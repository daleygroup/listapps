/**
 * P18: closeout updates on the people in a closed deal (AI Brain doc 02,
 * Closing Out). The buyer's address becomes the home they bought, and each
 * client gets year tags like "Closed 2026" and "Buyer 2026". Nothing is
 * changed until someone clicks Update. Pure functions, unit tested.
 */
export type Addr = {
  address_line1: string | null;
  address_line2?: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
};

export type CloseoutPerson = Addr & { tags: string[] | null };

const norm = (v: string | null | undefined) =>
  (v ?? "").trim().toLowerCase().replace(/\s+/g, " ");

export function sameAddress(a: Addr, b: Addr): boolean {
  return (
    norm(a.address_line1) === norm(b.address_line1) &&
    norm(a.city) === norm(b.city) &&
    norm(a.postal_code) === norm(b.postal_code)
  );
}

/** The year tags a client of this deal should carry. */
export function closeoutTags(
  side: string,
  closedDate: string | null,
): string[] {
  const year = (closedDate ?? "").slice(0, 4);
  if (!/^\d{4}$/.test(year)) return [];
  const tags = [`Closed ${year}`];
  if (side === "buyer") tags.push(`Buyer ${year}`);
  if (side === "seller") tags.push(`Seller ${year}`);
  return tags;
}

/** What is still to do for one person; empty when they are up to date. */
export function closeoutTodo(
  deal: Addr & { side: string; closed_date: string | null },
  person: CloseoutPerson,
): { tags: string[]; address: boolean } {
  const have = new Set((person.tags ?? []).map((t) => norm(t)));
  return {
    tags: closeoutTags(deal.side, deal.closed_date).filter(
      (t) => !have.has(norm(t)),
    ),
    address:
      deal.side === "buyer" &&
      !!deal.address_line1 &&
      !sameAddress(deal, person),
  };
}
