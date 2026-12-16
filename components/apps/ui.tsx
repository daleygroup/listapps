import type { ReactNode } from "react";

const input =
  "w-full rounded-control border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary";

export function In({
  label,
  name,
  type = "text",
  defaultValue,
  placeholder,
  required,
}: {
  label: string;
  name: string;
  type?: string;
  defaultValue?: string | number | null;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-xs font-medium text-ink-muted">
        {label}
      </span>
      <input
        name={name}
        type={type}
        defaultValue={defaultValue ?? ""}
        placeholder={placeholder}
        required={required}
        className={input}
      />
    </label>
  );
}

export function Pick({
  label,
  name,
  defaultValue,
  options,
  empty,
}: {
  label: string;
  name: string;
  defaultValue?: string | null;
  options: { value: string; label: string }[];
  empty?: string;
}) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-xs font-medium text-ink-muted">
        {label}
      </span>
      <select name={name} defaultValue={defaultValue ?? ""} className={input}>
        {empty !== undefined ? <option value="">{empty}</option> : null}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Btn({
  children,
  kind = "primary",
}: {
  children: ReactNode;
  kind?: "primary" | "ghost";
}) {
  return (
    <button
      type="submit"
      className={
        kind === "primary"
          ? "rounded-control bg-primary px-4 py-2 text-sm font-semibold text-primary-ink hover:opacity-90"
          : "rounded-control border border-border px-4 py-2 text-sm font-medium hover:bg-surface-muted"
      }
    >
      {children}
    </button>
  );
}

export const SIDE_OPTIONS = [
  { value: "buyer", label: "Buyer" },
  { value: "seller", label: "Seller" },
  { value: "dual", label: "Dual" },
  { value: "referral", label: "Referral" },
  { value: "rental", label: "Rental" },
];

export const CONTACT_STAGES = [
  { value: "lead", label: "Lead" },
  { value: "prospect", label: "Prospect" },
  { value: "client", label: "Client" },
  { value: "past_client", label: "Past client" },
  { value: "sphere", label: "Sphere" },
  { value: "vendor", label: "Vendor" },
];
