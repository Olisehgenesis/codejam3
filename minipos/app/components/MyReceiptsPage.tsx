"use client";

import { formatAddress, formatUSD } from "../utils/formatting";
import { useMiniPos, type Receipt } from "../hooks/useMiniPos";
import { formatUnits } from "viem";
import { PAYMENT_TOKENS } from "../constants";

export function MyReceiptsPage() {
  const { customerReceipts } = useMiniPos();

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

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs uppercase tracking-[0.35em] text-lime-600">My Receipts</p>
        <h2 className="text-2xl font-semibold text-gray-900">Payment Receipts</h2>
      </div>

      {customerReceipts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-lime-300 px-4 py-10 text-center text-sm text-gray-600">
          No receipts yet. Complete a purchase to see receipts here.
        </div>
      ) : (
        <div className="space-y-4">
          {customerReceipts.map((receipt: Receipt) => (
            <div
              key={receipt.id.toString()}
              className="rounded-2xl border border-lime-200 bg-white p-6 shadow-sm"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    <h3 className="text-lg font-semibold text-gray-900">
                      Receipt #{receipt.id.toString()}
                    </h3>
                    <span className="px-3 py-1 rounded-full text-xs font-medium bg-lime-100 text-lime-700">
                      Paid
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-gray-600">
                    Order #{receipt.orderId.toString()} · {formatDate(receipt.createdAt)}
                  </p>
                  <div className="mt-3 flex items-center gap-4 text-sm text-gray-600">
                    <span>Payment: {getTokenSymbol(receipt.paymentToken)}</span>
                    <span>Customer: {formatAddress(receipt.customer)}</span>
                  </div>
                </div>
                <div className="ml-4 text-right">
                  <p className="text-2xl font-bold text-lime-600">
                    {formatUSD(Number(formatUnits(receipt.paidAmount, 18)))}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">Paid Amount</p>
                  {receipt.totalAmount !== receipt.paidAmount && (
                    <p className="mt-1 text-xs text-gray-400 line-through">
                      {formatUSD(Number(formatUnits(receipt.totalAmount, 18)))}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

