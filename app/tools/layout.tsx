import { ToolTabs } from '@/components/tool-tabs';

export default function Layout({ children }: { children: React.ReactNode }) {
  return <><ToolTabs />{children}</>;
}
