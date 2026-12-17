/**
 * Field types a customer can create, and the built-in deal columns a form can
 * show. Built-in columns are the locked core of a deal (Sisu-style): they are
 * edited in the deal's Details panel; everything else is a custom field.
 */
export const FIELD_TYPES = [
  { value: "text", label: "Short text" },
  { value: "long_text", label: "Long text" },
  { value: "number", label: "Number" },
  { value: "currency", label: "Dollar amount" },
  { value: "percent", label: "Percent" },
  { value: "date", label: "Date" },
  { value: "datetime", label: "Date and time" },
  { value: "time", label: "Time" },
  { value: "yes_no", label: "Yes / No" },
  { value: "select", label: "Pick one from a list" },
  { value: "multi_select", label: "Pick several from a list" },
] as const;

export const FIELD_TYPE_LABEL: Record<string, string> = Object.fromEntries(
  FIELD_TYPES.map((t) => [t.value, t.label]),
);

export const STANDARD_FIELDS: { key: string; label: string }[] = [
  { key: "address_line_1", label: "Address" },
  { key: "address_line_2", label: "Address line 2" },
  { key: "city", label: "City" },
  { key: "state", label: "State" },
  { key: "postal_code", label: "ZIP" },
  { key: "county", label: "County" },
  { key: "transaction_type", label: "Transaction type" },
  { key: "status", label: "Status" },
  { key: "transaction_stage", label: "Stage" },
  { key: "listing_amount", label: "List price" },
  { key: "transaction_amount", label: "Sale price" },
  { key: "gci", label: "GCI" },
  { key: "lead_source", label: "Lead source" },
  { key: "lead_date", label: "Lead date" },
  { key: "f_1st_time_appt_met", label: "1st appointment met" },
  { key: "signed_date", label: "Signed date" },
  { key: "mls_live_date", label: "MLS live date" },
  { key: "under_contract_date", label: "Under contract date" },
  { key: "forecasted_closed_date", label: "Forecasted close date" },
  { key: "closed_settlement_date", label: "Closed / settlement date" },
  { key: "lost_date", label: "Lost date" },
  { key: "lost_reason", label: "Lost reason" },
  { key: "created_date", label: "Created date" },
];

export const STANDARD_LABEL: Record<string, string> = Object.fromEntries(
  STANDARD_FIELDS.map((f) => [f.key, f.label]),
);
