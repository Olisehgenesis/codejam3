import { createConfig, http } from "wagmi";
import { celo, celoAlfajores } from "wagmi/chains";
import { metaMask } from "wagmi/connectors";

// Celo Sepolia chain configuration
const celoSepolia = {
  id: 11142220,
  name: "Celo Sepolia",
  nativeCurrency: {
    decimals: 18,
    name: "CELO",
    symbol: "CELO",
  },
  rpcUrls: {
    default: {
      http: ["https://forno.celo-sepolia.celo-testnet.org"],
    },
  },
  blockExplorers: {
    default: {
      name: "CeloScan",
      url: "https://celo-sepolia.blockscout.com",
    },
  },
  testnet: true,
} as const;

export const config = createConfig({
  chains: [celoSepolia, celo, celoAlfajores],
  connectors: [metaMask()],
  transports: {
    [celoSepolia.id]: http(),
    [celo.id]: http(),
    [celoAlfajores.id]: http(),
  },
});

declare module "wagmi" {
  interface Register {
    config: typeof config;
  }
}

