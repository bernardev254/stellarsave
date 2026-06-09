export function shortAddress(address = "") {
  return address ? `${address.slice(0, 6)}...${address.slice(-4)}` : "";
}

export function parseTokenAmount(value, decimals = 7) {
  const raw = String(value || "").trim();
  if (!raw || Number(raw) <= 0) return 0n;
  const [whole, fraction = ""] = raw.split(".");
  const padded = `${fraction}${"0".repeat(decimals)}`.slice(0, decimals);
  return BigInt(whole || "0") * 10n ** BigInt(decimals) + BigInt(padded || "0");
}

export function formatTokenAmount(value, decimals = 7, symbol = "XLM") {
  const amount = BigInt(value || 0);
  const base = 10n ** BigInt(decimals);
  const whole = amount / base;
  const fraction = String(amount % base).padStart(decimals, "0").replace(/0+$/, "");
  return `${whole}${fraction ? `.${fraction.slice(0, 4)}` : ""} ${symbol}`;
}

export function formatDate(seconds) {
  if (!seconds) return "Not set";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(Number(seconds) * 1000));
}

export function basisPointsToPercent(bps) {
  return `${(Number(bps || 0) / 100).toFixed(Number(bps) % 100 === 0 ? 0 : 2)}%`;
}
