import { TasksList } from "@/components/apps/tasks-list";

export const metadata = { title: "Tasks" };

/** Pulse: open tasks on people only (follow-ups). */
export default async function PulseTasksPage({
  searchParams,
}: PageProps<"/pulse/tasks">) {
  return <TasksList sp={await searchParams} basePath="/pulse/tasks" people />;
}
