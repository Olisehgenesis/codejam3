export const formatAddress = (address: string): string => {
  if (!address) return "";
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
};

export const formatUSD = (value: number): string => {
  return `$${value.toFixed(2)}`;
};

