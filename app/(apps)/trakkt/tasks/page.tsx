import { TasksList } from "@/components/apps/tasks-list";

export const metadata = { title: "Tasks" };

/** Trakkt: every open task, on deals and people. */
export default async function TasksPage({
  searchParams,
}: PageProps<"/trakkt/tasks">) {
  return <TasksList sp={await searchParams} basePath="/trakkt/tasks" />;
}
