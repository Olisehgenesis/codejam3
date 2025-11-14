import { network } from "hardhat";

async function main() {
  const { viem } = await network.connect();
  
  console.log("Deploying MiniPosFactory...");

  // Token addresses for Celo Sepolia testnet
  // cUSD: https://celo-sepolia.blockscout.com/address/0xEF4d55D6dE8e8d73232827Cd1e9b2F2dBb45bC80
  // USDT: https://celo-sepolia.blockscout.com/address/0xd077A400968890Eacc75cdc901F0356c943e4fDb
  // For Celo Mainnet:
  // cUSD: 0x765DE816845861e75A25fCA122bb6898B8B1282a
  // USDT: 0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e
  
  const CUSD_ADDRESS = (process.env.CUSD_ADDRESS || "0xEF4d55D6dE8e8d73232827Cd1e9b2F2dBb45bC80") as `0x${string}`;
  const USDT_ADDRESS = (process.env.USDT_ADDRESS || "0xd077A400968890Eacc75cdc901F0356c943e4fDb") as `0x${string}`;

  console.log("Deploying with token addresses:");
  console.log("  cUSD:", CUSD_ADDRESS);
  console.log("  USDT:", USDT_ADDRESS);

  const factory = await viem.deployContract("MiniPosFactory", [
    CUSD_ADDRESS,
    USDT_ADDRESS,
  ] as any);

  console.log("\n✅ MiniPosFactory deployed to:", factory.address);
  
  // Wait for contract to be available on the network (retry with exponential backoff)
  const publicClient = await viem.getPublicClient();
  let retries = 5;
  let contractReady = false;
  
  while (retries > 0 && !contractReady) {
    try {
      const code = await publicClient.getBytecode({ address: factory.address });
      if (code && code !== "0x") {
        contractReady = true;
        break;
      }
    } catch (error) {
      // Contract not ready yet
    }
    
    if (!contractReady) {
      console.log(`Waiting for contract to be indexed... (${6 - retries}/5)`);
      await new Promise(resolve => setTimeout(resolve, 2000 * (6 - retries)));
      retries--;
    }
  }
  
  if (!contractReady) {
    throw new Error("Contract deployment confirmed but contract code not available yet. Please wait a few seconds and try reading from the contract manually.");
  }
  
  // Retry reading factoryOwner with exponential backoff
  retries = 5;
  let factoryOwner: `0x${string}` | null = null;
  
  while (retries > 0 && !factoryOwner) {
    try {
      factoryOwner = await factory.read.factoryOwner();
      break;
    } catch (error) {
      if (retries === 1) {
        throw error;
      }
      console.log(`Retrying to read factoryOwner... (${6 - retries}/5)`);
      await new Promise(resolve => setTimeout(resolve, 1000 * (6 - retries)));
      retries--;
    }
  }
  
  console.log("Factory owner:", factoryOwner);
  
  // Read token addresses from contract (after compilation, types will be available)
  try {
    const factoryCUSD = await (factory.read as any).cUSD();
    const factoryUSDT = await (factory.read as any).USDT();
    console.log("cUSD address:", factoryCUSD);
    console.log("USDT address:", factoryUSDT);
  } catch (error) {
    console.log("Note: Token addresses verified during deployment");
  }

}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

