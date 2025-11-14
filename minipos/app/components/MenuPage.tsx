"use client";

import { useState } from "react";
import { useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseUnits } from "viem";
import { formatUSD } from "../utils/formatting";
import { useMiniPos, type Item } from "../hooks/useMiniPos";
import MiniPosABI from "../abis/MiniPos.json";

export function MenuPage() {
  const { items, shopAddress, refetchItems } = useMiniPos();
  const { writeContract, data: hash, isPending } = useWriteContract();
  const { isLoading: isConfirming } = useWaitForTransactionReceipt({ hash });
  const [showAddModal, setShowAddModal] = useState(false);
  const [newItem, setNewItem] = useState({ name: "", description: "", price: "", stock: "" });

  const handleAddItem = async () => {
    if (!shopAddress || !newItem.name || !newItem.price || !newItem.stock) return;
    
    const price = Number(newItem.price);
    const stock = Number(newItem.stock);
    if (Number.isNaN(price) || price <= 0 || Number.isNaN(stock) || stock < 0) return;

    try {
      await writeContract({
        address: shopAddress,
        abi: MiniPosABI,
        functionName: "addItem",
        args: [
          newItem.name,
          newItem.description || "",
          parseUnits(price.toString(), 18),
          BigInt(stock),
        ],
      });
      setNewItem({ name: "", description: "", price: "", stock: "" });
      setShowAddModal(false);
      refetchItems();
    } catch (err) {
      console.error("Failed to add item:", err);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.35em] text-lime-600">Menu Management</p>
          <h2 className="text-2xl font-semibold text-gray-900">Manage Items</h2>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="rounded-2xl bg-lime-500 px-4 py-2 text-sm font-semibold text-white hover:bg-lime-600 transition"
        >
          + Add Item
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {items.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-dashed border-lime-300 px-4 py-10 text-center text-sm text-gray-600">
            No items in menu. Add your first item to get started.
          </div>
        ) : (
          items.map((item: Item) => (
            <div
              key={item.id.toString()}
              className="rounded-2xl border border-lime-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <h3 className="text-lg font-medium text-gray-900">{item.name}</h3>
                  {item.description && (
                    <p className="mt-1 text-sm text-gray-600">{item.description}</p>
                  )}
                </div>
                <span className="ml-2 text-sm font-semibold text-lime-600">
                  {formatUSD(Number(item.price) / 1e18)}
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between text-xs text-gray-600">
                <span>Stock: {item.stock.toString()}</span>
                <span className={`px-2 py-1 rounded-full ${
                  item.active ? "bg-lime-100 text-lime-700" : "bg-gray-100 text-gray-500"
                }`}>
                  {item.active ? "Active" : "Inactive"}
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      {showAddModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/20 px-4 backdrop-blur">
          <div className="w-full max-w-lg rounded-3xl border border-lime-200 bg-white p-6 text-gray-900 shadow-2xl">
            <div className="mb-6 flex items-center justify-between">
              <h3 className="text-lg font-semibold">Add New Item</h3>
              <button
                className="rounded-full border border-gray-300 px-3 py-1 text-sm text-gray-600 hover:border-gray-400"
                onClick={() => setShowAddModal(false)}
              >
                close
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-xs uppercase tracking-[0.35em] text-lime-600">Item Name</label>
                <input
                  className="mt-1 w-full rounded-2xl border border-lime-300 bg-white px-4 py-3 text-sm text-gray-900 focus:border-lime-500 focus:outline-none"
                  placeholder="e.g. Cappuccino"
                  value={newItem.name}
                  onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
                />
              </div>
              <div>
                <label className="text-xs uppercase tracking-[0.35em] text-lime-600">Description (optional)</label>
                <input
                  className="mt-1 w-full rounded-2xl border border-lime-300 bg-white px-4 py-3 text-sm text-gray-900 focus:border-lime-500 focus:outline-none"
                  placeholder="Item description"
                  value={newItem.description}
                  onChange={(e) => setNewItem({ ...newItem, description: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs uppercase tracking-[0.35em] text-lime-600">Price (USD)</label>
                  <input
                    className="mt-1 w-full rounded-2xl border border-lime-300 bg-white px-4 py-3 text-sm text-gray-900 focus:border-lime-500 focus:outline-none"
                    placeholder="5.00"
                    type="number"
                    step="0.01"
                    value={newItem.price}
                    onChange={(e) => setNewItem({ ...newItem, price: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-xs uppercase tracking-[0.35em] text-lime-600">Stock</label>
                  <input
                    className="mt-1 w-full rounded-2xl border border-lime-300 bg-white px-4 py-3 text-sm text-gray-900 focus:border-lime-500 focus:outline-none"
                    placeholder="10"
                    type="number"
                    value={newItem.stock}
                    onChange={(e) => setNewItem({ ...newItem, stock: e.target.value })}
                  />
                </div>
              </div>
              <button
                className="w-full rounded-2xl bg-lime-500 py-3 text-sm font-semibold text-white hover:bg-lime-600 transition disabled:opacity-50"
                disabled={isPending || isConfirming || !newItem.name || !newItem.price || !newItem.stock}
                onClick={handleAddItem}
              >
                {isPending || isConfirming ? "Adding..." : "Add Item"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

