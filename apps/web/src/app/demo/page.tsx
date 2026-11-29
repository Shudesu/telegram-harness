import { DemoScreen } from "../../components/DemoScreen";

export default async function DemoPage({ searchParams }: { searchParams: Promise<{ state?: string }> }) {
  return <DemoScreen id={(await searchParams).state} />;
}
