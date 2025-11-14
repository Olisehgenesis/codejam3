export type TokenOption = {
  symbol: string;
  address: `0x${string}`;
};

export const FACTORY_ADDRESS =
  "0x5b2d61cc7860ef2350f58d4568c52275d6a0c81e" as `0x${string}`;

export const PAYMENT_TOKENS: TokenOption[] = [
  {
    symbol: "cUSD",
    address: "0xEF4d55D6dE8e8d73232827Cd1e9b2F2dBb45bC80" as `0x${string}`,
  },
  {
    symbol: "USDT",
    address: "0xd077A400968890Eacc75cdc901F0356c943e4fDb" as `0x${string}`,
  },
];

