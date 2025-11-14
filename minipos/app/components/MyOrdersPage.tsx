"use client";

import { formatAddress, formatUSD } from "../utils/formatting";
import { useMiniPos, type Order } from "../hooks/useMiniPos";
import { formatUnits } from "viem";

const ORDER_STATUS = ["Pending", "Confirmed", "Processing", "Completed", "Cancelled"];

export function MyOrdersPage() {
  const { customerOrders } = useMiniPos();

  const formatDate = (timestamp: bigint) => {
    return new Date(Number(timestamp) * 1000).toLocaleDateString();
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs uppercase tracking-[0.35em] text-lime-600">My Orders</p>
        <h2 className="text-2xl font-semibold text-gray-900">Order History</h2>
      </div>

      {customerOrders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-lime-300 px-4 py-10 text-center text-sm text-gray-600">
          No orders yet. Place an order to see it here.
        </div>
      ) : (
        <div className="space-y-4">
          {customerOrders.map((order: Order) => (
            <div
              key={order.id.toString()}
              className="rounded-2xl border border-lime-200 bg-white p-6 shadow-sm"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    <h3 className="text-lg font-semibold text-gray-900">
                      Order #{order.id.toString()}
                    </h3>
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                      order.status === 3 ? "bg-lime-100 text-lime-700" :
                      order.status === 4 ? "bg-red-100 text-red-700" :
                      "bg-yellow-100 text-yellow-700"
                    }`}>
                      {ORDER_STATUS[order.status] || "Unknown"}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-gray-600">
                    Created: {formatDate(order.createdAt)}
                  </p>
                  <div className="mt-3 space-y-2">
                    {order.items.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between text-sm">
                        <span className="text-gray-700">
                          Item #{item.itemId.toString()} × {item.quantity.toString()}
                        </span>
                        <span className="text-gray-900">
                          {formatUSD(Number(formatUnits(item.price, 18)) * Number(item.quantity))}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="ml-4 text-right">
                  <p className="text-2xl font-bold text-lime-600">
                    {formatUSD(Number(formatUnits(order.totalAmount, 18)))}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">Total</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

