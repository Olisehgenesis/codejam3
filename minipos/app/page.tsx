"use client";

import { useMemo, useState, useEffect } from "react";
import { useAccount, useConnect, useSwitchChain, useDisconnect, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { formatAddress, formatUSD } from "./utils/formatting";
import { useMiniPos, type Item } from "./hooks/useMiniPos";
import { FACTORY_ADDRESS, PAYMENT_TOKENS } from "./constants";
import { formatUnits, parseUnits } from "viem";
import MiniPosABI from "./abis/MiniPos.json";
import IERC20ABI from "./abis/IERC20.json";

type Product = {
  id: string;
  name: string;
  price: number;
  stock: number;
  itemId: bigint; // Contract item ID
};

type CartItem = {
  id: string;
  name: string;
  price: number;
  qty: number;
  itemId: bigint; // Contract item ID
};

const LoginScreen = () => {
  const { connect, connectors, isPending, error } = useConnect();
  const { address, isConnected, chain } = useAccount();
  const { switchChain } = useSwitchChain();

  const handleConnect = () => {
    const metaMaskConnector = connectors.find((c) => c.id === "metaMask");
    if (metaMaskConnector) {
      connect({ connector: metaMaskConnector });
    }
  };

  const handleSwitchChain = () => {
    if (switchChain) {
      switchChain({ chainId: 11142220 }); // Celo Sepolia
    }
  };

  const isWrongChain = chain && chain.id !== 11142220;

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-lime-50 via-lime-50/95 to-lime-50 px-4 text-gray-900">
      <div className="w-full max-w-md rounded-3xl border border-lime-200 bg-white/80 p-10 backdrop-blur shadow-lg">
        <div className="mb-10 space-y-2">
          <p className="text-sm uppercase tracking-[0.35em] text-lime-600">
            MiniPos
          </p>
          <h1 className="text-3xl font-semibold text-gray-900">
            Connect Wallet 👋🏽
          </h1>
          <p className="text-sm text-gray-600">
            Connect your MetaMask wallet to access the POS system.
          </p>
        </div>

        <div className="space-y-6">
          {!isConnected ? (
            <>
              <button
                onClick={handleConnect}
                disabled={isPending}
                className="w-full rounded-2xl bg-lime-500 py-3 text-center text-lg font-semibold text-white transition hover:bg-lime-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isPending ? "Connecting..." : "Connect MetaMask"}
              </button>
              {error && (
                <p className="rounded-xl border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-700">
                  {error.message || "Failed to connect wallet"}
                </p>
              )}
            </>
          ) : isWrongChain ? (
            <>
              <div className="rounded-xl border border-yellow-300 bg-yellow-50 px-4 py-3 text-sm text-yellow-800">
                <p className="font-semibold">Wrong Network</p>
                <p className="mt-1 text-xs">
                  Please switch to Celo Sepolia to continue.
                </p>
              </div>
              <button
                onClick={handleSwitchChain}
                disabled={isPending}
                className="w-full rounded-2xl bg-lime-500 py-3 text-center text-lg font-semibold text-white transition hover:bg-lime-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isPending ? "Switching..." : "Switch to Celo Sepolia"}
              </button>
            </>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-lime-300 bg-lime-50 px-4 py-3">
                <p className="text-sm font-semibold text-lime-700">
                  Connected ✓
                </p>
                <p className="mt-1 truncate text-xs text-gray-600">
                  {address}
                </p>
              </div>
              <p className="text-center text-sm text-gray-600">
                Redirecting to POS...
              </p>
            </div>
          )}

          <div className="mt-10 flex items-center justify-between text-xs text-gray-600">
            <span>Factory: {FACTORY_ADDRESS.slice(0, 10)}…</span>
            <span className="text-lime-600">Celo Sepolia · Online</span>
          </div>
        </div>
      </div>
    </div>
  );
};

const Modal = ({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) => (
  <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/20 px-4 backdrop-blur">
    <div className="w-full max-w-lg rounded-3xl border border-lime-200 bg-white p-6 text-gray-900 shadow-2xl">
      <div className="mb-6 flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
        <button
          className="rounded-full border border-gray-300 px-3 py-1 text-sm text-gray-600 hover:border-gray-400 hover:text-gray-900"
          onClick={onClose}
        >
          close
        </button>
      </div>
      {children}
    </div>
  </div>
);

export default function Home() {
  const { address, isConnected, chain } = useAccount();
  const { disconnect } = useDisconnect();
  const { writeContract, data: hash, isPending, error: writeError } = useWriteContract();
  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({
    hash,
  });

  const {
    shopAddress,
    items: contractItems,
    stats,
    unpaidInvoices,
    todayStats,
    isLoading: isLoadingShop,
    addItem,
    createOrder,
    updateOrderStatus,
    refetchItems,
    refetchStats,
  } = useMiniPos();

  const [cart, setCart] = useState<CartItem[]>([]);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [selectedToken, setSelectedToken] = useState(PAYMENT_TOKENS[0].symbol);
  const [customItem, setCustomItem] = useState({ name: "", price: "", description: "" });
  const [note, setNote] = useState("");
  const [processingPayment, setProcessingPayment] = useState(false);

  // Convert contract items to Product format
  const products: Product[] = useMemo(() => {
    if (!contractItems || contractItems.length === 0) return [];
    return contractItems.map((item: Item) => ({
      id: `item-${item.id.toString()}`,
      name: item.name,
      price: Number(formatUnits(item.price, 18)),
      stock: Number(item.stock),
      itemId: item.id,
    }));
  }, [contractItems]);

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.qty, 0),
    [cart],
  );

  const canCheckout = cart.length > 0 && !processingPayment;

  // Check if user is authenticated (connected and on correct chain)
  const authenticated = isConnected && chain?.id === 11142220;

  // Show loading or no shop message
  if (authenticated && !isLoadingShop && !shopAddress) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-lime-50 via-lime-50/95 to-lime-50 px-4 text-gray-900">
        <div className="w-full max-w-md rounded-3xl border border-lime-200 bg-white/80 p-10 backdrop-blur text-center shadow-lg">
          <p className="text-lg font-semibold text-gray-900 mb-4">No Shop Found</p>
          <p className="text-sm text-gray-600">
            You don't have a shop yet. Please create one through the factory contract.
          </p>
        </div>
      </div>
    );
  }

  const addToCart = (product: Product) => {
    if (product.stock <= 0) return;
    setCart((current) => {
      const existing = current.find((item) => item.id === product.id);
      if (existing) {
        return current.map((item) =>
          item.id === product.id
            ? { ...item, qty: Math.min(item.qty + 1, product.stock) }
            : item,
        );
      }
      return [
        ...current,
        { 
          id: product.id, 
          name: product.name, 
          price: product.price, 
          qty: 1,
          itemId: product.itemId,
        },
      ];
    });
  };

  const updateQty = (id: string, qty: number) => {
    if (qty <= 0) {
      setCart((current) => current.filter((item) => item.id !== id));
      return;
    }
    const product = products.find((p) => p.id === id);
    if (product && qty > product.stock) {
      qty = product.stock;
    }
    setCart((current) =>
      current.map((item) => (item.id === id ? { ...item, qty } : item)),
    );
  };

  const clearCart = () => {
    setCart([]);
    setNote("");
  };

  const handleAddCustomItem = async () => {
    if (!customItem.name || !customItem.price || !shopAddress) {
      return;
    }
    const price = Number(customItem.price);
    if (Number.isNaN(price) || price <= 0) return;

    try {
      // Add item to contract first
      await writeContract({
        address: shopAddress,
        abi: MiniPosABI,
        functionName: "addItem",
        args: [
          customItem.name,
          customItem.description || "",
          parseUnits(price.toString(), 18),
          BigInt(1), // Stock of 1 for custom items
        ],
      });
      
      // Wait for transaction and refetch items
      // The item will appear in the catalog after the transaction is confirmed
      setCustomItem({ name: "", price: "", description: "" });
      setShowCustomModal(false);
    } catch (err) {
      console.error("Failed to add custom item:", err);
    }
  };

  const handleCharge = async () => {
    if (!shopAddress || !address || cart.length === 0) return;

    setProcessingPayment(true);
    try {
      const selectedTokenAddress = PAYMENT_TOKENS.find(
        (t) => t.symbol === selectedToken
      )?.address as `0x${string}`;

      if (!selectedTokenAddress) {
        throw new Error("Invalid payment token");
      }

      // Prepare order data
      const itemIds = cart.map((item) => item.itemId);
      const quantities = cart.map((item) => BigInt(item.qty));
      const totalAmount = parseUnits(subtotal.toString(), 18);

      // Step 1: Approve token spending
      const tokenContract = {
        address: selectedTokenAddress,
        abi: IERC20ABI,
      };

      await writeContract({
        ...tokenContract,
        functionName: "approve",
        args: [shopAddress, totalAmount],
      });

      // Step 2: Create order
      const orderHash = await writeContract({
        address: shopAddress,
        abi: MiniPosABI,
        functionName: "createOrder",
        args: [address, itemIds, quantities],
      });

      // Wait for order creation transaction
      // Note: In production, you'd parse events to get the orderId
      // For now, we'll need to get it from the transaction receipt or events
      
      // Step 3: Update order status to Completed (status 3)
      // This requires getting the orderId from events - simplified for now
      
      // Step 4: Generate receipt
      // This also requires the orderId

      // For now, just clear the cart and show success
      // In a full implementation, you'd:
      // 1. Wait for order creation tx
      // 2. Parse OrderCreated event to get orderId
      // 3. Update order status to Completed
      // 4. Generate receipt with payment

      setShowPaymentModal(false);
      clearCart();
      refetchItems();
      refetchStats();
    } catch (err) {
      console.error("Payment failed:", err);
      alert("Payment failed. Please try again.");
    } finally {
      setProcessingPayment(false);
    }
  };

  // Refresh items when transaction is confirmed
  useEffect(() => {
    if (isConfirmed) {
      refetchItems();
      refetchStats();
    }
  }, [isConfirmed, refetchItems, refetchStats]);

  if (!authenticated) {
    return <LoginScreen />;
  }

  if (isLoadingShop) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-lime-50 via-lime-50/95 to-lime-50 text-gray-900">
        <p>Loading shop data...</p>
      </div>
    );
  }

  const pendingInvoicesCount = unpaidInvoices?.length || 0;
  const todaySales = todayStats?.totalSales || 0;
  const avgTicket = todayStats?.avgTicket || 0;

  return (
    <div className="min-h-screen bg-gradient-to-b from-lime-50 via-lime-50/95 to-lime-50 pb-12 text-gray-900">
      <header className="sticky top-0 z-10 border-b border-lime-200 bg-white/80 px-6 py-5 backdrop-blur shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.35em] text-lime-600">
              MiniPos
            </p>
            <h1 className="text-2xl font-semibold text-gray-900">
              {shopAddress ? "POS System" : "No Shop"}
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex flex-col text-right text-xs text-gray-600">
              {shopAddress && (
                <>
                  <span>
                    Shop{" "}
                    <span className="font-mono text-lime-700">
                      {shopAddress.slice(0, 10)}…
                    </span>
                  </span>
                  <span className="text-lime-600">
                    cUSD · USDT ready · {PAYMENT_TOKENS.length} tokens
                  </span>
                </>
              )}
              {address && (
                <span className="mt-1 font-mono text-gray-500">
                  {formatAddress(address)}
                </span>
              )}
            </div>
            <button
              onClick={() => disconnect()}
              className="rounded-2xl border border-gray-300 px-4 py-2 text-xs text-gray-600 hover:border-red-400 hover:text-red-600 transition"
            >
              Disconnect
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto mt-10 max-w-6xl space-y-8 px-6">
        <section className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4 rounded-3xl border border-lime-200 bg-white/60 p-6 lg:col-span-2 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.35em] text-lime-600">
                  Menu
                </p>
                <h2 className="text-2xl font-semibold text-gray-900">
                  Tap to add items
                </h2>
              </div>
              <button
                className="rounded-2xl border border-lime-300 px-4 py-2 text-sm text-lime-700 hover:border-lime-500 hover:bg-lime-50 transition"
                onClick={() => setShowCustomModal(true)}
              >
                + custom item
              </button>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {products.length === 0 ? (
                <p className="col-span-2 rounded-2xl border border-dashed border-lime-300 px-4 py-10 text-center text-sm text-gray-600">
                  No items available. Add items to your shop to get started.
                </p>
              ) : (
                products.map((product) => (
                  <button
                    key={product.id}
                    disabled={product.stock <= 0}
                    className="group flex flex-col justify-between rounded-2xl border border-lime-200 bg-white px-4 py-4 text-left transition hover:border-lime-400 hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
                    onClick={() => addToCart(product)}
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-medium text-gray-900">
                        {product.name}
                      </h3>
                      <span className="text-sm font-semibold text-lime-600">
                        {formatUSD(product.price)}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs text-gray-600">
                      <span>Stock {product.stock}</span>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="space-y-4 rounded-3xl border border-lime-200 bg-white/60 p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.35em] text-lime-600">
                  Cart
                </p>
                <h2 className="text-2xl font-semibold text-gray-900">
                  {cart.length} items
                </h2>
              </div>
              {cart.length > 0 && (
                <button
                  className="text-sm text-gray-600 hover:text-red-600"
                  onClick={clearCart}
                >
                  clear
                </button>
              )}
            </div>

            <div className="space-y-4">
              {cart.length === 0 && (
                <p className="rounded-2xl border border-dashed border-lime-300 px-4 py-10 text-center text-sm text-gray-600">
                  Cart is empty. Tap a product to add it to the order.
                </p>
              )}
              {cart.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-2xl border border-lime-200 bg-white px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium text-gray-900">{item.name}</p>
                    <p className="text-xs text-gray-600">
                      {formatUSD(item.price)} · Qty {item.qty}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      className="rounded-full border border-lime-300 px-2 py-0.5 text-sm text-gray-700 hover:border-lime-500 hover:bg-lime-50 transition"
                      onClick={() => updateQty(item.id, item.qty - 1)}
                    >
                      −
                    </button>
                    <span className="min-w-[2ch] text-center text-sm text-gray-900">
                      {item.qty}
                    </span>
                    <button
                      className="rounded-full border border-lime-300 px-2 py-0.5 text-sm text-gray-700 hover:border-lime-500 hover:bg-lime-50 transition"
                      onClick={() => updateQty(item.id, item.qty + 1)}
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-3 rounded-2xl border border-lime-200 bg-lime-50/50 p-4">
              <div className="flex items-center justify-between text-sm text-gray-700">
                <span>Subtotal</span>
                <span className="font-semibold text-gray-900">
                  {formatUSD(subtotal)}
                </span>
              </div>
              <textarea
                className="w-full rounded-2xl border border-lime-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-lime-500 focus:outline-none"
                rows={2}
                placeholder="Add note for kitchen or delivery"
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
              <button
                className="w-full rounded-2xl bg-lime-500 py-3 text-center text-sm font-semibold text-white transition hover:bg-lime-600 disabled:cursor-not-allowed disabled:bg-lime-300"
                disabled={!canCheckout || isPending || isConfirming}
                onClick={() => setShowPaymentModal(true)}
              >
                {processingPayment || isPending || isConfirming
                  ? "Processing..."
                  : `Charge ${formatUSD(subtotal)} in ${selectedToken}`}
              </button>
            </div>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-lime-200 bg-white/60 p-4 shadow-sm">
            <p className="text-xs uppercase tracking-[0.35em] text-lime-600">
              Today
            </p>
            <p className="mt-2 text-3xl font-semibold text-gray-900">
              {formatUSD(todaySales)}
            </p>
            <p className="text-xs text-gray-600">
              avg ticket {formatUSD(avgTicket)}
            </p>
          </div>
          <div className="rounded-2xl border border-lime-200 bg-white/60 p-4 shadow-sm">
            <p className="text-xs uppercase tracking-[0.35em] text-lime-600">
              Pending invoices
            </p>
            <p className="mt-2 text-3xl font-semibold text-gray-900">
              {pendingInvoicesCount}
            </p>
            <p className="text-xs text-gray-600">Unpaid invoices</p>
          </div>
          <div className="rounded-2xl border border-lime-200 bg-white/60 p-4 shadow-sm">
            <p className="text-xs uppercase tracking-[0.35em] text-lime-600">
              Network status
            </p>
            <p className="mt-2 text-3xl font-semibold text-gray-900">✓ Live</p>
            <p className="text-xs text-gray-600">Celo Sepolia ↔ MiniPos</p>
          </div>
        </section>
      </main>

      {showPaymentModal && (
        <Modal title="Charge customer" onClose={() => setShowPaymentModal(false)}>
          <div className="space-y-6">
            <div className="space-y-2">
              <p className="text-sm text-gray-600">Total to charge</p>
              <p className="text-4xl font-semibold text-gray-900">
                {formatUSD(subtotal)}
              </p>
            </div>
            <div className="space-y-3">
              <p className="text-sm text-gray-600">Select stable token</p>
              <div className="flex gap-3">
                {PAYMENT_TOKENS.map((token) => (
                  <button
                    key={token.symbol}
                    className={`flex-1 rounded-2xl border px-4 py-3 text-left transition ${
                      selectedToken === token.symbol
                        ? "border-lime-500 bg-lime-50 text-lime-700"
                        : "border-lime-200 text-gray-600 hover:border-lime-400 hover:bg-lime-50/50"
                    }`}
                    onClick={() => setSelectedToken(token.symbol)}
                  >
                    <p className="text-sm font-semibold">{token.symbol}</p>
                    <p className="truncate text-xs text-gray-500">
                      {token.address.slice(0, 12)}…
                    </p>
                  </button>
                ))}
              </div>
            </div>
            {writeError && (
              <p className="rounded-xl border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-700">
                {writeError.message || "Transaction failed"}
              </p>
            )}
            <button
              className="w-full rounded-2xl bg-lime-500 py-3 text-center text-sm font-semibold text-white transition hover:bg-lime-600 disabled:cursor-not-allowed disabled:bg-lime-300"
              disabled={isPending || isConfirming || processingPayment}
              onClick={handleCharge}
            >
              {processingPayment || isPending || isConfirming
                ? "Processing..."
                : "Confirm payment"}
            </button>
          </div>
        </Modal>
      )}

      {showCustomModal && (
        <Modal title="Add quick item" onClose={() => setShowCustomModal(false)}>
          <div className="space-y-4">
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.35em] text-lime-600">
                Custom product
              </p>
              <input
                className="w-full rounded-2xl border border-lime-300 bg-white px-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-lime-500 focus:outline-none"
                placeholder="Item name"
                value={customItem.name}
                onChange={(event) =>
                  setCustomItem((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
              />
            </div>
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.35em] text-lime-600">
                Description (optional)
              </p>
              <input
                className="w-full rounded-2xl border border-lime-300 bg-white px-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-lime-500 focus:outline-none"
                placeholder="Item description"
                value={customItem.description}
                onChange={(event) =>
                  setCustomItem((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
              />
            </div>
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.35em] text-lime-600">
                Price
              </p>
              <input
                className="w-full rounded-2xl border border-lime-300 bg-white px-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-lime-500 focus:outline-none"
                placeholder="e.g. 3.50"
                inputMode="decimal"
                value={customItem.price}
                onChange={(event) =>
                  setCustomItem((current) => ({
                    ...current,
                    price: event.target.value,
                  }))
                }
              />
            </div>
            <button
              className="w-full rounded-2xl border border-lime-500 px-4 py-3 text-sm font-semibold text-lime-700 hover:border-lime-600 hover:bg-lime-50 transition disabled:cursor-not-allowed disabled:opacity-50"
              disabled={isPending || isConfirming || !customItem.name || !customItem.price}
              onClick={handleAddCustomItem}
            >
              {isPending || isConfirming ? "Adding..." : "Add to shop"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
