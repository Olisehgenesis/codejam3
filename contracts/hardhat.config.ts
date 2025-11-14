import hardhatToolboxViemPlugin from "@nomicfoundation/hardhat-toolbox-viem";
import { configVariable, defineConfig } from "hardhat/config";

const CELO_SEPOLIA_RPC_URL =
  process.env.CELO_SEPOLIA_RPC_URL ?? "https://forno.celo-sepolia.celo-testnet.org";
const CELO_MAINNET_RPC_URL =
  process.env.CELO_MAINNET_RPC_URL ?? "https://forno.celo.org";

export default defineConfig({
  plugins: [hardhatToolboxViemPlugin],
  solidity: {
    profiles: {
      default: {
        version: "0.8.28",
        settings: {
          optimizer: {
            enabled: true,
            runs: 200,
          },
        },
      },
      production: {
        version: "0.8.28",
        settings: {
          optimizer: {
            enabled: true,
            runs: 200,
          },
        },
      },
    },
  },
  networks: {
    hardhatMainnet: {
      type: "edr-simulated",
      chainType: "l1",
    },
    hardhatOp: {
      type: "edr-simulated",
      chainType: "op",
    },
    sepolia: {
      type: "http",
      chainType: "l1",
      url: configVariable("SEPOLIA_RPC_URL"),
      accounts: [configVariable("PRIVATE_KEY")],
    },
    celoSepolia: {
      type: "http",
      chainType: "l1",
      url: CELO_SEPOLIA_RPC_URL,
      chainId: 11142220,
      accounts: [configVariable("PRIVATE_KEY")],
    },
    celo: {
      type: "http",
      chainType: "l1",
      url: CELO_MAINNET_RPC_URL,
      chainId: 42220,
      accounts: [configVariable("CELO_PRIVATE_KEY")],
    },
  },
});
