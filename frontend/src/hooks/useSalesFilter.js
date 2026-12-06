import { useState } from "react";
import { ALL, scopeWords } from "@/data/sales.js";

// Region + category filter shared by every chart on the sales page.
export default function useSalesFilter() {
  const [area, setArea] = useState(ALL);
  const [cat, setCat] = useState(ALL);
  return {
    area, cat, setArea, setCat,
    reset: () => { setArea(ALL); setCat(ALL); },
    filtered: area !== ALL || cat !== ALL,
    scope: scopeWords(area, cat),
  };
}
