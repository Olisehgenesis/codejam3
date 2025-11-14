import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getAddress } from "viem";

import { network } from "hardhat";

describe("MiniPosFactory", async function () {
  const { viem } = await network.connect();
  const publicClient = await viem.getPublicClient();
  const [factoryOwner, shopOwner1, shopOwner2] = await viem.getWalletClients();

  it("Should deploy MiniPosFactory contract", async function () {
    const factory = await viem.deployContract("MiniPosFactory");

    assert.equal(
      await factory.read.factoryOwner(),
      factoryOwner.account.address,
      "Factory owner should be set correctly"
    );
  });

  it("Should create a new shop", async function () {
    const factory = await viem.deployContract("MiniPosFactory");

    const result = await factory.write.createShop([
      "My Shop",
      shopOwner1.account.address,
    ]);

    const shopId = (await factory.read.shopIds([0n])) as bigint;
    const shop = (await factory.read.getShop([shopId])) as {
      shopAddress: `0x${string}`;
      owner: `0x${string}`;
      shopName: string;
      createdAt: bigint;
      active: boolean;
    };

    assert.equal(shop.shopName, "My Shop", "Shop name should match");
    assert.equal(
      getAddress(shop.owner),
      getAddress(shopOwner1.account.address),
      "Shop owner should match"
    );
    assert.equal(shop.active, true, "Shop should be active");
    assert.ok(shop.shopAddress !== getAddress("0x0"), "Shop address should be set");

    await viem.assertions.emitWithArgs(
      factory.write.createShop(["Another Shop", shopOwner2.account.address]),
      factory,
      "ShopCreated",
      [2n, shop.shopAddress, shopOwner2.account.address, "Another Shop"]
    );
  });

  it("Should create shop for self", async function () {
    const factory = await viem.deployContract("MiniPosFactory");

    const result = await factory.write.createShopForSelf(["My Own Shop"], {
      account: shopOwner1.account,
    });

    const shopId = (await factory.read.shopIds([0n])) as bigint;
    const shop = (await factory.read.getShop([shopId])) as {
      shopAddress: `0x${string}`;
      owner: `0x${string}`;
      shopName: string;
      createdAt: bigint;
      active: boolean;
    };

    assert.equal(shop.shopName, "My Own Shop", "Shop name should match");
    assert.equal(
      getAddress(shop.owner),
      getAddress(shopOwner1.account.address),
      "Shop owner should be msg.sender"
    );
  });

  it("Should track owner shops", async function () {
    const factory = await viem.deployContract("MiniPosFactory");

    await factory.write.createShop([
      "Shop 1",
      shopOwner1.account.address,
    ]);
    await factory.write.createShop([
      "Shop 2",
      shopOwner1.account.address,
    ]);
    await factory.write.createShop([
      "Shop 3",
      shopOwner2.account.address,
    ]);

    const owner1Shops = (await factory.read.getOwnerShops([
      shopOwner1.account.address,
    ])) as bigint[];
    assert.equal(owner1Shops.length, 2n, "Owner 1 should have 2 shops");

    const owner2Shops = (await factory.read.getOwnerShops([
      shopOwner2.account.address,
    ])) as bigint[];
    assert.equal(owner2Shops.length, 1n, "Owner 2 should have 1 shop");
  });

  it("Should get all shops", async function () {
    const factory = await viem.deployContract("MiniPosFactory");

    await factory.write.createShop([
      "Shop 1",
      shopOwner1.account.address,
    ]);
    await factory.write.createShop([
      "Shop 2",
      shopOwner1.account.address,
    ]);

    const allShopIds = (await factory.read.getAllShopIds()) as bigint[];
    assert.equal(allShopIds.length, 2n, "Should have 2 shops");
  });

  it("Should get active shops only", async function () {
    const factory = await viem.deployContract("MiniPosFactory");

    await factory.write.createShop([
      "Shop 1",
      shopOwner1.account.address,
    ]);
    await factory.write.createShop([
      "Shop 2",
      shopOwner1.account.address,
    ]);

    const shopId1 = (await factory.read.shopIds([0n])) as bigint;
    await factory.write.deactivateShop([shopId1], {
      account: factoryOwner.account,
    });

    const activeShops = (await factory.read.getActiveShopIds()) as bigint[];
    assert.equal(activeShops.length, 1n, "Should have 1 active shop");
    assert.equal(activeShops[0], shopId1 + 1n, "Active shop should be ID 2");
  });

  it("Should reactivate shops", async function () {
    const factory = await viem.deployContract("MiniPosFactory");

    await factory.write.createShop([
      "Shop 1",
      shopOwner1.account.address,
    ]);

    const shopId = (await factory.read.shopIds([0n])) as bigint;
    await factory.write.deactivateShop([shopId], {
      account: factoryOwner.account,
    });

    let shop = (await factory.read.getShop([shopId])) as {
      shopAddress: `0x${string}`;
      owner: `0x${string}`;
      shopName: string;
      createdAt: bigint;
      active: boolean;
    };
    assert.equal(shop.active, false, "Shop should be deactivated");

    await factory.write.reactivateShop([shopId], {
      account: factoryOwner.account,
    });

    shop = (await factory.read.getShop([shopId])) as {
      shopAddress: `0x${string}`;
      owner: `0x${string}`;
      shopName: string;
      createdAt: bigint;
      active: boolean;
    };
    assert.equal(shop.active, true, "Shop should be reactivated");
  });

  it("Should check if address is a deployed shop", async function () {
    const factory = await viem.deployContract("MiniPosFactory");

    const result = await factory.write.createShop([
      "My Shop",
      shopOwner1.account.address,
    ]);

    const shopId = (await factory.read.shopIds([0n])) as bigint;
    const shop = (await factory.read.getShop([shopId])) as {
      shopAddress: `0x${string}`;
      owner: `0x${string}`;
      shopName: string;
      createdAt: bigint;
      active: boolean;
    };

    const isShop = (await factory.read.isDeployedShop([shop.shopAddress])) as boolean;
    assert.equal(isShop, true, "Address should be recognized as a shop");

    const isNotShop = await factory.read.isDeployedShop([
      shopOwner1.account.address,
    ]);
    assert.equal(isNotShop, false, "Address should not be recognized as a shop");
  });

  it("Should get factory statistics", async function () {
    const factory = await viem.deployContract("MiniPosFactory");

    await factory.write.createShop([
      "Shop 1",
      shopOwner1.account.address,
    ]);
    await factory.write.createShop([
      "Shop 2",
      shopOwner1.account.address,
    ]);

    const shopId1 = (await factory.read.shopIds([0n])) as bigint;
    await factory.write.deactivateShop([shopId1], {
      account: factoryOwner.account,
    });

    const stats = (await factory.read.getFactoryStats()) as [bigint, bigint];
    assert.equal(stats[0], 2n, "Total shops should be 2");
    assert.equal(stats[1], 1n, "Active shops should be 1");
  });

  it("Should get shop address by ID", async function () {
    const factory = await viem.deployContract("MiniPosFactory");

    await factory.write.createShop([
      "My Shop",
      shopOwner1.account.address,
    ]);

    const shopId = (await factory.read.shopIds([0n])) as bigint;
    const shopAddress = (await factory.read.getShopAddress([shopId])) as `0x${string}`;

    const shop = (await factory.read.getShop([shopId])) as {
      shopAddress: `0x${string}`;
      owner: `0x${string}`;
      shopName: string;
      createdAt: bigint;
      active: boolean;
    };
    assert.equal(
      getAddress(shopAddress),
      getAddress(shop.shopAddress),
      "Shop address should match"
    );
  });

  it("Should restrict factory owner functions", async function () {
    const factory = await viem.deployContract("MiniPosFactory");

    await factory.write.createShop([
      "My Shop",
      shopOwner1.account.address,
    ]);

    const shopId = await factory.read.shopIds([0n]);

    try {
      await factory.write.deactivateShop([shopId], {
        account: shopOwner1.account,
      });
      assert.fail("Should have reverted");
    } catch (error: any) {
      assert.ok(
        error.message.includes("caller is not the factory owner"),
        "Should revert with factory owner error"
      );
    }
  });

  it("Should transfer factory ownership", async function () {
    const factory = await viem.deployContract("MiniPosFactory");

    await factory.write.transferFactoryOwnership([shopOwner1.account.address], {
      account: factoryOwner.account,
    });

    assert.equal(
      await factory.read.factoryOwner(),
      shopOwner1.account.address,
      "Factory owner should be transferred"
    );
  });

  it("Should create shop and interact with it", async function () {
    const factory = await viem.deployContract("MiniPosFactory");

    await factory.write.createShop([
      "My Shop",
      shopOwner1.account.address,
    ]);

    const shopId = (await factory.read.shopIds([0n])) as bigint;
    const shopAddress = (await factory.read.getShopAddress([shopId])) as `0x${string}`;

    // Get the MiniPos contract instance
    const miniPos = await viem.getContractAt("MiniPos", shopAddress);

    // Verify shop was created correctly
    assert.equal(
      await miniPos.read.owner(),
      shopOwner1.account.address,
      "Shop owner should match"
    );
    assert.equal(
      await miniPos.read.shopName(),
      "My Shop",
      "Shop name should match"
    );

    // Add an item to the shop
    await miniPos.write.addItem(
      ["Laptop", "Gaming laptop", 1000000000000000000n, 10n],
      { account: shopOwner1.account }
    );

    const item = (await miniPos.read.getItem([1n])) as {
      id: bigint;
      name: string;
      description: string;
      price: bigint;
      stock: bigint;
      active: boolean;
      createdAt: bigint;
    };
    assert.equal(item.name, "Laptop", "Item should be added to shop");
  });
});

