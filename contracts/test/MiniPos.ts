import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getAddress, parseEther } from "viem";

import { network } from "hardhat";

describe("MiniPos", async function () {
  const { viem } = await network.connect();
  const publicClient = await viem.getPublicClient();
  const [owner, staff, customer1, customer2] = await viem.getWalletClients();

  it("Should deploy MiniPos contract", async function () {
    const miniPos = await viem.deployContract("MiniPos", [
      "Test Shop",
      owner.account.address,
    ]);

    assert.equal(
      await miniPos.read.owner(),
      owner.account.address,
      "Owner should be set correctly"
    );
    assert.equal(
      await miniPos.read.shopName(),
      "Test Shop",
      "Shop name should be set correctly"
    );
  });

  it("Should add items to inventory", async function () {
    const miniPos = await viem.deployContract("MiniPos", [
      "Test Shop",
      owner.account.address,
    ]);

    await miniPos.write.addItem([
      "Laptop",
      "Gaming laptop",
      parseEther("1000"),
      10n,
    ]);

    const item = await miniPos.read.getItem([1n]);
    assert.equal(item.name, "Laptop", "Item name should match");
    assert.equal(item.price, parseEther("1000"), "Item price should match");
    assert.equal(item.stock, 10n, "Item stock should match");
    assert.equal(item.active, true, "Item should be active");

    await viem.assertions.emitWithArgs(
      miniPos.write.addItem(["Mouse", "Wireless mouse", parseEther("25"), 50n]),
      miniPos,
      "ItemAdded",
      [2n, "Mouse", parseEther("25"), 50n]
    );
  });

  it("Should update items", async function () {
    const miniPos = await viem.deployContract("MiniPos", [
      "Test Shop",
      owner.account.address,
    ]);

    await miniPos.write.addItem([
      "Laptop",
      "Gaming laptop",
      parseEther("1000"),
      10n,
    ]);

    await miniPos.write.updateItem([
      1n,
      "Laptop Pro",
      "Professional laptop",
      parseEther("1200"),
      15n,
    ]);

    const item = await miniPos.read.getItem([1n]);
    assert.equal(item.name, "Laptop Pro", "Item name should be updated");
    assert.equal(item.price, parseEther("1200"), "Item price should be updated");
    assert.equal(item.stock, 15n, "Item stock should be updated");
  });

  it("Should deactivate items", async function () {
    const miniPos = await viem.deployContract("MiniPos", [
      "Test Shop",
      owner.account.address,
    ]);

    await miniPos.write.addItem([
      "Laptop",
      "Gaming laptop",
      parseEther("1000"),
      10n,
    ]);

    await miniPos.write.deactivateItem([1n]);

    const item = await miniPos.read.getItem([1n]);
    assert.equal(item.active, false, "Item should be deactivated");
  });

  it("Should add and remove staff", async function () {
    const miniPos = await viem.deployContract("MiniPos", [
      "Test Shop",
      owner.account.address,
    ]);

    await miniPos.write.addStaff([staff.account.address]);
    assert.equal(
      await miniPos.read.staff([staff.account.address]),
      true,
      "Staff should be added"
    );

    await miniPos.write.removeStaff([staff.account.address]);
    assert.equal(
      await miniPos.read.staff([staff.account.address]),
      false,
      "Staff should be removed"
    );
  });

  it("Should create orders", async function () {
    const miniPos = await viem.deployContract("MiniPos", [
      "Test Shop",
      owner.account.address,
    ]);

    await miniPos.write.addItem([
      "Laptop",
      "Gaming laptop",
      parseEther("1000"),
      10n,
    ]);
    await miniPos.write.addItem([
      "Mouse",
      "Wireless mouse",
      parseEther("25"),
      50n,
    ]);

    await miniPos.write.createOrder([
      customer1.account.address,
      [1n, 2n],
      [2n, 5n],
    ]);

    const order = await miniPos.read.getOrder([1n]);
    assert.equal(
      getAddress(order.customer),
      getAddress(customer1.account.address),
      "Customer should match"
    );
    assert.equal(order.items.length, 2n, "Order should have 2 items");
    assert.equal(
      order.totalAmount,
      parseEther("2000") + parseEther("125"),
      "Total amount should be correct"
    );
    assert.equal(order.status, 0n, "Order status should be Pending");

    // Check stock was reduced
    const item1 = await miniPos.read.getItem([1n]);
    assert.equal(item1.stock, 8n, "Stock should be reduced");

    await viem.assertions.emitWithArgs(
      miniPos.write.createOrder([
        customer2.account.address,
        [1n],
        [1n],
      ]),
      miniPos,
      "OrderCreated",
      [2n, customer2.account.address, parseEther("1000")]
    );
  });

  it("Should update order status", async function () {
    const miniPos = await viem.deployContract("MiniPos", [
      "Test Shop",
      owner.account.address,
    ]);

    await miniPos.write.addItem([
      "Laptop",
      "Gaming laptop",
      parseEther("1000"),
      10n,
    ]);

    await miniPos.write.createOrder([
      customer1.account.address,
      [1n],
      [1n],
    ]);

    await miniPos.write.updateOrderStatus([1n, 1n]); // Confirmed
    let order = await miniPos.read.getOrder([1n]);
    assert.equal(order.status, 1n, "Order status should be Confirmed");

    await miniPos.write.updateOrderStatus([1n, 2n]); // Processing
    order = await miniPos.read.getOrder([1n]);
    assert.equal(order.status, 2n, "Order status should be Processing");

    await miniPos.write.updateOrderStatus([1n, 3n]); // Completed
    order = await miniPos.read.getOrder([1n]);
    assert.equal(order.status, 3n, "Order status should be Completed");
  });

  it("Should cancel orders and restore stock", async function () {
    const miniPos = await viem.deployContract("MiniPos", [
      "Test Shop",
      owner.account.address,
    ]);

    await miniPos.write.addItem([
      "Laptop",
      "Gaming laptop",
      parseEther("1000"),
      10n,
    ]);

    await miniPos.write.createOrder([
      customer1.account.address,
      [1n],
      [3n],
    ]);

    let item = await miniPos.read.getItem([1n]);
    assert.equal(item.stock, 7n, "Stock should be reduced");

    await miniPos.write.cancelOrder([1n]);

    item = await miniPos.read.getItem([1n]);
    assert.equal(item.stock, 10n, "Stock should be restored");
    
    const order = await miniPos.read.getOrder([1n]);
    assert.equal(order.status, 4n, "Order status should be Cancelled");
  });

  it("Should generate receipts", async function () {
    const miniPos = await viem.deployContract("MiniPos", [
      "Test Shop",
      owner.account.address,
    ]);

    await miniPos.write.addItem([
      "Laptop",
      "Gaming laptop",
      parseEther("1000"),
      10n,
    ]);

    await miniPos.write.createOrder([
      customer1.account.address,
      [1n],
      [1n],
    ]);

    await miniPos.write.updateOrderStatus([1n, 3n]); // Completed

    await miniPos.write.generateReceipt([1n, parseEther("1000")]);

    const receipt = await miniPos.read.getReceipt([1n]);
    assert.equal(receipt.orderId, 1n, "Receipt order ID should match");
    assert.equal(
      getAddress(receipt.customer),
      getAddress(customer1.account.address),
      "Receipt customer should match"
    );
    assert.equal(
      receipt.totalAmount,
      parseEther("1000"),
      "Receipt total amount should match"
    );
    assert.equal(
      receipt.paidAmount,
      parseEther("1000"),
      "Receipt paid amount should match"
    );
  });

  it("Should generate and pay invoices", async function () {
    const miniPos = await viem.deployContract("MiniPos", [
      "Test Shop",
      owner.account.address,
    ]);

    await miniPos.write.addItem([
      "Laptop",
      "Gaming laptop",
      parseEther("1000"),
      10n,
    ]);

    await miniPos.write.createOrder([
      customer1.account.address,
      [1n],
      [1n],
    ]);

    const futureDate = BigInt(Math.floor(Date.now() / 1000) + 86400); // 1 day from now
    await miniPos.write.generateInvoice([1n, futureDate]);

    let invoice = await miniPos.read.getInvoice([1n]);
    assert.equal(invoice.orderId, 1n, "Invoice order ID should match");
    assert.equal(invoice.paid, false, "Invoice should be unpaid");

    // Pay invoice
    await miniPos.write.payInvoice([1n], {
      value: parseEther("1000"),
    });

    invoice = await miniPos.read.getInvoice([1n]);
    assert.equal(invoice.paid, true, "Invoice should be paid");
  });

  it("Should get customer orders", async function () {
    const miniPos = await viem.deployContract("MiniPos", [
      "Test Shop",
      owner.account.address,
    ]);

    await miniPos.write.addItem([
      "Laptop",
      "Gaming laptop",
      parseEther("1000"),
      10n,
    ]);

    await miniPos.write.createOrder([
      customer1.account.address,
      [1n],
      [1n],
    ]);
    await miniPos.write.createOrder([
      customer1.account.address,
      [1n],
      [1n],
    ]);

    const customerOrders = await miniPos.read.getCustomerOrders([
      customer1.account.address,
    ]);
    assert.equal(customerOrders.length, 2n, "Customer should have 2 orders");
    assert.equal(customerOrders[0], 1n, "First order ID should be 1");
    assert.equal(customerOrders[1], 2n, "Second order ID should be 2");
  });

  it("Should get shop statistics", async function () {
    const miniPos = await viem.deployContract("MiniPos", [
      "Test Shop",
      owner.account.address,
    ]);

    await miniPos.write.addItem([
      "Laptop",
      "Gaming laptop",
      parseEther("1000"),
      10n,
    ]);
    await miniPos.write.addItem([
      "Mouse",
      "Wireless mouse",
      parseEther("25"),
      50n,
    ]);

    await miniPos.write.createOrder([
      customer1.account.address,
      [1n],
      [1n],
    ]);

    await miniPos.write.updateOrderStatus([1n, 3n]); // Completed
    await miniPos.write.generateReceipt([1n, parseEther("1000")]);

    const stats = await miniPos.read.getShopStats();
    assert.equal(stats[0], 2n, "Total items should be 2");
    assert.equal(stats[1], 2n, "Active items should be 2");
    assert.equal(stats[2], 1n, "Total orders should be 1");
    assert.equal(stats[3], 1n, "Total receipts should be 1");
    assert.equal(stats[4], 0n, "Total invoices should be 0");
  });

  it("Should get active items only", async function () {
    const miniPos = await viem.deployContract("MiniPos", [
      "Test Shop",
      owner.account.address,
    ]);

    await miniPos.write.addItem([
      "Laptop",
      "Gaming laptop",
      parseEther("1000"),
      10n,
    ]);
    await miniPos.write.addItem([
      "Mouse",
      "Wireless mouse",
      parseEther("25"),
      50n,
    ]);
    await miniPos.write.deactivateItem([1n]);

    const activeItems = await miniPos.read.getActiveItemIds();
    assert.equal(activeItems.length, 1n, "Should have 1 active item");
    assert.equal(activeItems[0], 2n, "Active item should be ID 2");
  });

  it("Should get unpaid invoices", async function () {
    const miniPos = await viem.deployContract("MiniPos", [
      "Test Shop",
      owner.account.address,
    ]);

    await miniPos.write.addItem([
      "Laptop",
      "Gaming laptop",
      parseEther("1000"),
      10n,
    ]);

    await miniPos.write.createOrder([
      customer1.account.address,
      [1n],
      [1n],
    ]);

    const futureDate = BigInt(Math.floor(Date.now() / 1000) + 86400);
    await miniPos.write.generateInvoice([1n, futureDate]);

    const unpaidInvoices = await miniPos.read.getUnpaidInvoices();
    assert.equal(unpaidInvoices.length, 1n, "Should have 1 unpaid invoice");
    assert.equal(unpaidInvoices[0], 1n, "Unpaid invoice should be ID 1");
  });

  it("Should restrict access to owner-only functions", async function () {
    const miniPos = await viem.deployContract("MiniPos", [
      "Test Shop",
      owner.account.address,
    ]);

    try {
      await miniPos.write.addStaff([staff.account.address], {
        account: staff.account,
      });
      assert.fail("Should have reverted");
    } catch (error: any) {
      assert.ok(
        error.message.includes("caller is not the owner"),
        "Should revert with owner error"
      );
    }
  });

  it("Should allow staff to perform operations", async function () {
    const miniPos = await viem.deployContract("MiniPos", [
      "Test Shop",
      owner.account.address,
    ]);

    await miniPos.write.addStaff([staff.account.address], {
      account: owner.account,
    });

    // Staff should be able to add items
    await miniPos.write.addItem(
      ["Laptop", "Gaming laptop", parseEther("1000"), 10n],
      { account: staff.account }
    );

    const item = await miniPos.read.getItem([1n]);
    assert.equal(item.name, "Laptop", "Staff should be able to add items");
  });
});

