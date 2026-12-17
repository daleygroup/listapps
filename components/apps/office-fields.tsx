import { In } from "@/components/apps/ui";

/** The office form fields, shared by add and edit. */
export function OfficeFields({
  o,
  kinds,
}: {
  o?: {
    name: string;
    kind: string | null;
    address_line1: string | null;
    address_line2: string | null;
    city: string | null;
    state: string | null;
    postal_code: string | null;
    office_phone: string | null;
    fax: string | null;
    website: string | null;
    notes: string | null;
  };
  kinds: string[];
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <In label="Office name" name="name" defaultValue={o?.name} required />
      <label className="block text-sm">
        <span className="mb-1 block text-xs font-medium text-ink-muted">
          Type
        </span>
        <input
          name="kind"
          list="office-kinds"
          defaultValue={o?.kind ?? ""}
          placeholder="e.g. Title, Lender"
          className="w-full rounded-control border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary"
        />
        <datalist id="office-kinds">
          {kinds.map((k) => (
            <option key={k} value={k} />
          ))}
        </datalist>
      </label>
      <In
        label="Office phone"
        name="office_phone"
        type="tel"
        defaultValue={o?.office_phone}
      />
      <In label="Fax" name="fax" type="tel" defaultValue={o?.fax} />
      <In
        label="Address"
        name="address_line1"
        defaultValue={o?.address_line1}
      />
      <In
        label="Suite or unit"
        name="address_line2"
        defaultValue={o?.address_line2}
      />
      <In label="City" name="city" defaultValue={o?.city} />
      <div className="grid grid-cols-2 gap-3">
        <In label="State" name="state" defaultValue={o?.state} />
        <In label="ZIP" name="postal_code" defaultValue={o?.postal_code} />
      </div>
      <In label="Website" name="website" defaultValue={o?.website} />
      <label className="block text-sm sm:col-span-2 lg:col-span-3">
        <span className="mb-1 block text-xs font-medium text-ink-muted">
          Notes
        </span>
        <textarea
          name="notes"
          rows={2}
          defaultValue={o?.notes ?? ""}
          className="w-full rounded-control border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary"
        />
      </label>
    </div>
  );
}
