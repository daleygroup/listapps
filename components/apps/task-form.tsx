import { addTask } from "@/lib/services/crm-actions";
import { Btn } from "@/components/apps/ui";

type Option = { value: string; label: string };

const field =
  "rounded-control border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary";

/**
 * Add a task. A task can belong to a deal, to a person, or to both, and is
 * assigned to someone on the team. Pages pass a fixed deal or person and,
 * where it makes sense, a list to pick the other from.
 */
export function TaskForm({
  transactionId,
  contactId,
  deals,
  contacts,
  members,
  meId,
  placeholder = "New task",
  personRequired = false,
}: {
  transactionId?: string;
  contactId?: string;
  deals?: Option[];
  contacts?: Option[];
  members: { id: string; name: string }[];
  meId?: string;
  placeholder?: string;
  /** Pulse tasks are always on a person. */
  personRequired?: boolean;
}) {
  return (
    <form action={addTask} className="mb-4 flex flex-wrap gap-2">
      {transactionId ? (
        <input type="hidden" name="transaction_id" value={transactionId} />
      ) : null}
      {contactId ? (
        <input type="hidden" name="contact_id" value={contactId} />
      ) : null}
      <input
        name="name"
        required
        placeholder={placeholder}
        className={`min-w-0 flex-1 basis-56 ${field}`}
      />
      <input name="due_on" type="date" className={field} aria-label="Due" />
      {!transactionId && deals ? (
        <select name="transaction_id" className={field} aria-label="Deal">
          <option value="">No deal</option>
          {deals.map((d) => (
            <option key={d.value} value={d.value}>
              {d.label}
            </option>
          ))}
        </select>
      ) : null}
      {!contactId && contacts ? (
        <select
          name="contact_id"
          className={field}
          aria-label="Person"
          required={personRequired}
          defaultValue=""
        >
          <option value="" disabled={personRequired}>
            {personRequired ? "Pick a person" : "No person"}
          </option>
          {contacts.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      ) : null}
      <select
        name="assignee_user_id"
        defaultValue={meId ?? ""}
        className={field}
        aria-label="Assign to"
      >
        {members.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
      </select>
      <Btn>Add</Btn>
    </form>
  );
}
