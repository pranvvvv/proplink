"use client";

import { useMemo, useState } from "react";
import { Slider } from "@astryxdesign/core/Slider";
import { Text } from "@astryxdesign/core/Text";
import { formatINR, formatPriceShort } from "@/lib/listing/format";

export function EmiCalculator({ price }: { price: number }) {
  const [down, setDown] = useState(20);
  const [rate, setRate] = useState(8.5);
  const [years, setYears] = useState(20);
  const loan = price * (1 - down / 100);
  const emi = useMemo(() => {
    const r = rate / 1200, n = years * 12;
    return r === 0 ? loan / n : (loan * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
  }, [loan, rate, years]);
  return (
    <span className="grid gap-6 md:grid-cols-[1fr_auto]">
      <span className="flex flex-col gap-5">
        <Slider label={`Down payment: ${down}% (${formatPriceShort(price * down / 100)})`} value={down} onChange={setDown} min={10} max={90} step={5} />
        <Slider label={`Interest rate: ${rate.toFixed(2)}%`} value={rate} onChange={setRate} min={6} max={14} step={0.05} />
        <Slider label={`Tenure: ${years} years`} value={years} onChange={setYears} min={5} max={30} step={1} />
      </span>
      <span className="flex flex-col justify-center gap-1 rounded-lg bg-accent-muted p-5 text-center md:min-w-56">
        <Text type="supporting" color="secondary">Estimated EMI</Text>
        <span className="text-3xl font-semibold tracking-tight text-primary">{formatINR(emi)}</span>
        <Text type="supporting" color="secondary">/ month on a {formatPriceShort(loan)} loan</Text>
      </span>
    </span>
  );
}
