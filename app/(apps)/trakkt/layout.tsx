import { AppFrame } from "@/components/apps/app-frame";

export default function Layout({ children }: LayoutProps<"/trakkt">) {
  return <AppFrame slug="trakkt">{children}</AppFrame>;
}
