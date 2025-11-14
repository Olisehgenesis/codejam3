"use client";

import { formatAddress, formatUSD } from "../utils/formatting";
import { useMiniPos, type Order, type Receipt } from "../hooks/useMiniPos";
import { formatUnits } from "viem";
import { PAYMENT_TOKENS } from "../constants";

const ORDER_STATUS = ["Pending", "Confirmed", "Processing", "Completed", "Cancelled"];

export function MySalesPage() {
  const { allOrders, allReceipts } = useMiniPos();

  const formatDate = (timestamp: bigint) => {
    return new Date(Number(timestamp) * 1000).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getTokenSymbol = (address: string) => {
    const token = PAYMENT_TOKENS.find(t => t.address.toLowerCase() === address.toLowerCase());
    return token?.symbol || "Token";
  };

  const totalSales = allReceipts.reduce(
    (sum, r) => sum + Number(formatUnits(r.paidAmount, 18)),
    0
  );

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs uppercase tracking-[0.35em] text-lime-600">Sales Overview</p>
        <h2 className="text-2xl font-semibold text-gray-900">All Sales & Orders</h2>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-lime-200 bg-white p-4 shadow-sm">
          <p className="text-xs uppercase tracking-[0.35em] text-lime-600">Total Orders</p>
          <p className="mt-2 text-3xl font-semibold text-gray-900">{allOrders.length}</p>
        </div>
        <div className="rounded-2xl border border-lime-200 bg-white p-4 shadow-sm">
          <p className="text-xs uppercase tracking-[0.35em] text-lime-600">Total Receipts</p>
          <p className="mt-2 text-3xl font-semibold text-gray-900">{allReceipts.length}</p>
        </div>
        <div className="rounded-2xl border border-lime-200 bg-white p-4 shadow-sm">
          <p className="text-xs uppercase tracking-[0.35em] text-lime-600">Total Revenue</p>
          <p className="mt-2 text-3xl font-semibold text-lime-600">{formatUSD(totalSales)}</p>
        </div>
      </div>

      <div className="space-y-6">
        <div>
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Recent Orders</h3>
          {allOrders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-lime-300 px-4 py-10 text-center text-sm text-gray-600">
              No orders yet.
            </div>
          ) : (
            <div className="space-y-4">
              {allOrders.slice(0, 10).map((order: Order) => (
                <div
                  key={order.id.toString()}
                  className="rounded-2xl border border-lime-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-3">
                        <span className="font-semibold text-gray-900">
                          Order #{order.id.toString()}
                        </span>
                        <span className={`px-2 py-1 rounded-full text-xs ${
                          order.status === 3 ? "bg-lime-100 text-lime-700" :
                          order.status === 4 ? "bg-red-100 text-red-700" :
                          "bg-yellow-100 text-yellow-700"
                        }`}>
                          {ORDER_STATUS[order.status] || "Unknown"}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-gray-600">
                        Customer: {formatAddress(order.customer)} · {formatDate(order.createdAt)}
                      </p>
                    </div>
                    <p className="text-lg font-semibold text-lime-600">
                      {formatUSD(Number(formatUnits(order.totalAmount, 18)))}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Recent Receipts</h3>
          {allReceipts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-lime-300 px-4 py-10 text-center text-sm text-gray-600">
              No receipts yet.
            </div>
          ) : (
            <div className="space-y-4">
              {allReceipts.slice(0, 10).map((receipt: Receipt) => (
                <div
                  key={receipt.id.toString()}
                  className="rounded-2xl border border-lime-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-3">
                        <span className="font-semibold text-gray-900">
                          Receipt #{receipt.id.toString()}
                        </span>
                        <span className="px-2 py-1 rounded-full text-xs bg-lime-100 text-lime-700">
                          Paid
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-gray-600">
                        Order #{receipt.orderId.toString()} · {getTokenSymbol(receipt.paymentToken)} · {formatDate(receipt.createdAt)}
                      </p>
                    </div>
                    <p className="text-lg font-semibold text-lime-600">
                      {formatUSD(Number(formatUnits(receipt.paidAmount, 18)))}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

