import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

const MiniPosFactoryModule = buildModule("MiniPosFactoryModule", (m) => {
  // Token addresses for Celo Sepolia testnet
  // cUSD: https://celo-sepolia.blockscout.com/address/0xEF4d55D6dE8e8d73232827Cd1e9b2F2dBb45bC80
  // USDT: https://celo-sepolia.blockscout.com/address/0xd077A400968890Eacc75cdc901F0356c943e4fDb
  // For Celo Mainnet:
  // cUSD: 0x765DE816845861e75A25fCA122bb6898B8B1282a
  // USDT: 0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e
  const cUSD = m.getParameter("cUSD", "0xEF4d55D6dE8e8d73232827Cd1e9b2F2dBb45bC80");
  const USDT = m.getParameter("USDT", "0xd077A400968890Eacc75cdc901F0356c943e4fDb");

  const miniPosFactory = m.contract("MiniPosFactory", [cUSD, USDT]);

  return { miniPosFactory };
});

export default MiniPosFactoryModule;

