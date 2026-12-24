export function shortAddr(value: string | null | undefined, head = 8, tail = 6): string {
  if (!value) return "—";
  if (value.length <= head + tail + 3) return value;
  return `${value.slice(0, head)}...${value.slice(-tail)}`;
}

export function stroopsToXlm(stroops: string | number | bigint): string {
  const num = Number(stroops) / 1e7;
  if (!Number.isFinite(num)) return "0.00";
  return num.toFixed(2);
}

export function xlmToStroops(xlm: string | number): string {
  const n = Number(xlm);
  if (!Number.isFinite(n) || n <= 0) return "0";
  return BigInt(Math.round(n * 1e7)).toString();
}

export function formatTimestamp(unixSeconds: number): string {
  if (!unixSeconds || unixSeconds <= 0) return "—";
  return new Date(unixSeconds * 1000).toLocaleString();
}
