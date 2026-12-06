import LegendKey from "@/components/charts/LegendKey.jsx";
import { T } from "@/lib/tokens.js";

// 2011 is the year in focus (base blue); 2010 is the comparison (context gray).
export default function YearLegend() {
  return <LegendKey items={[{ label: "2011", color: T.base }, { label: "2010", color: T.context }]} />;
}
