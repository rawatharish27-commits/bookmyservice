import { cities, catalog } from "@/lib/catalog";
import Home from "../../page";
import { notFound } from "next/navigation";
type Props = { params: Promise<{ city: string; service: string }> };
export async function generateMetadata({ params }: Props) {
  const p = await params,
    c = cities.find((c) => c.toLowerCase() === p.city);
  if (!c || !Object.hasOwn(catalog, p.service)) notFound();
  return {
    title:
      catalog[p.service as keyof typeof catalog] +
      " in " +
      c +
      " · BookMyService",
  };
}
export default async function Local(p: Props) {
  const m = await generateMetadata(p);
  return (
    <>
      <h1 className="sr">{m.title}</h1>
      <Home />
    </>
  );
}
