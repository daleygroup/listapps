import { AppFrame } from "@/components/apps/app-frame";

export default function Layout({ children }: LayoutProps<"/search">) {
  return <AppFrame slug="home">{children}</AppFrame>;
}
