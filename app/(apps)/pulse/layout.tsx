import { AppFrame } from "@/components/apps/app-frame";

export default function Layout({ children }: LayoutProps<"/pulse">) {
  return <AppFrame slug="pulse">{children}</AppFrame>;
}
