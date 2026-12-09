import { CATALOG, POPULAR } from "@/lib/catalog";
import HeaderClient from "./HeaderClient";

/** Server wrapper: hands the slim tool catalogue to the interactive header. */
export default function Header() {
  return <HeaderClient tools={CATALOG} popular={POPULAR} />;
}
