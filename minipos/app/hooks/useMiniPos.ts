import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { parseUnits, formatUnits } from "viem";
import { readContract } from "@wagmi/core";
import { config } from "../config/wagmi";
import { FACTORY_ADDRESS, PAYMENT_TOKENS } from "../constants";
import MiniPosABI from "../abis/MiniPos.json";
import MiniPosFactoryABI from "../abis/MiniPosFactory.json";

// Types matching contract structs
export type Item = {
  id: bigint;
  name: string;
  description: string;
  price: bigint;
  stock: bigint;
  active: boolean;
  createdAt: bigint;
};

export type OrderItem = {
  itemId: bigint;
  quantity: bigint;
  price: bigint;
};

export type Order = {
  id: bigint;
  customer: `0x${string}`;
  items: OrderItem[];
  totalAmount: bigint;
  status: number; // 0: Pending, 1: Confirmed, 2: Processing, 3: Completed, 4: Cancelled
  createdAt: bigint;
  updatedAt: bigint;
};

export type Receipt = {
  id: bigint;
  orderId: bigint;
  customer: `0x${string}`;
  totalAmount: bigint;
  paidAmount: bigint;
  paymentToken: `0x${string}`;
  createdAt: bigint;
};

export type Invoice = {
  id: bigint;
  orderId: bigint;
  customer: `0x${string}`;
  totalAmount: bigint;
  paid: boolean;
  paymentToken: `0x${string}`;
  dueDate: bigint;
  createdAt: bigint;
};

export type ShopStats = {
  totalItems: bigint;
  activeItems: bigint;
  totalOrders: bigint;
  totalReceipts: bigint;
  totalInvoices: bigint;
};

/**
 * Comprehensive hook for interacting with MiniPos contracts
 */
export function useMiniPos(shopAddress?: `0x${string}`) {
  const { address } = useAccount();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const queryClient = useQueryClient();

  // Get user's shop address from factory
  const { data: ownerShopIds } = useReadContract({
    address: FACTORY_ADDRESS,
    abi: MiniPosFactoryABI,
    functionName: "getOwnerShops",
    args: address ? [address] : undefined,
    query: {
      enabled: !!address,
    },
  });

  // Get shop address if user has shops
  const ownerShopIdsArray = ownerShopIds as bigint[] | undefined;
  const { data: shopData } = useReadContract({
    address: FACTORY_ADDRESS,
    abi: MiniPosFactoryABI,
    functionName: "getShop",
    args: ownerShopIdsArray && ownerShopIdsArray.length > 0 ? [ownerShopIdsArray[0]] : undefined,
    query: {
      enabled: !!ownerShopIdsArray && ownerShopIdsArray.length > 0,
    },
  });

  const activeShopAddress = (shopAddress || (shopData as any)?.shopAddress) as `0x${string}` | undefined;

  // Fetch all active items
  const { data: activeItemIds, refetch: refetchItems } = useReadContract({
    address: activeShopAddress,
    abi: MiniPosABI,
    functionName: "getActiveItemIds",
    query: {
      enabled: !!activeShopAddress,
    },
  });

  // Fetch individual items
  const activeItemIdsArray = activeItemIds as bigint[] | undefined;
  // Convert BigInt array to string array for query key serialization
  const activeItemIdsString = activeItemIdsArray?.map(id => id.toString()) || [];
  const { data: items = [] } = useQuery({
    queryKey: ["items", activeShopAddress, activeItemIdsString],
    queryFn: async () => {
      if (!activeShopAddress || !activeItemIdsArray || activeItemIdsArray.length === 0) return [];
      
      const itemPromises = activeItemIdsArray.map((itemId: bigint) =>
        readContract(config, {
          address: activeShopAddress,
          abi: MiniPosABI,
          functionName: "getItem",
          args: [itemId],
        })
      );
      
      return Promise.all(itemPromises) as Promise<Item[]>;
    },
    enabled: !!activeShopAddress && !!activeItemIdsArray && activeItemIdsArray.length > 0,
  });

  // Fetch shop stats
  const { data: stats, refetch: refetchStats } = useReadContract({
    address: activeShopAddress,
    abi: MiniPosABI,
    functionName: "getShopStats",
    query: {
      enabled: !!activeShopAddress,
    },
  });

  // Fetch unpaid invoices
  const { data: unpaidInvoiceIds } = useReadContract({
    address: activeShopAddress,
    abi: MiniPosABI,
    functionName: "getUnpaidInvoices",
    query: {
      enabled: !!activeShopAddress,
    },
  });

  // Fetch all receipts for today's summary
  const { data: allReceiptIds } = useReadContract({
    address: activeShopAddress,
    abi: MiniPosABI,
    functionName: "getAllReceiptIds",
    query: {
      enabled: !!activeShopAddress,
    },
  });

  // Calculate today's sales from receipts
  const allReceiptIdsArray = allReceiptIds as bigint[] | undefined;
  // Convert BigInt array to string array for query key serialization
  const allReceiptIdsString = allReceiptIdsArray?.map(id => id.toString()) || [];
  const { data: todayStats } = useQuery({
    queryKey: ["todayStats", activeShopAddress, allReceiptIdsString],
    queryFn: async () => {
      if (!activeShopAddress || !allReceiptIdsArray || allReceiptIdsArray.length === 0) {
        return { totalSales: 0, avgTicket: 0 };
      }

      const today = BigInt(Math.floor(Date.now() / 1000 / 86400) * 86400); // Start of today
      const receipts = await Promise.all(
        allReceiptIdsArray.map((id: bigint) =>
          readContract(config, {
            address: activeShopAddress,
            abi: MiniPosABI,
            functionName: "getReceipt",
            args: [id],
          })
        )
      ) as Receipt[];

      const todayReceipts = receipts.filter(
        (r) => r.createdAt >= today
      );

      const totalSales = todayReceipts.reduce(
        (sum, r) => sum + Number(formatUnits(r.paidAmount, 18)),
        0
      );
      const avgTicket = todayReceipts.length > 0 ? totalSales / todayReceipts.length : 0;

      return { totalSales, avgTicket, receiptCount: todayReceipts.length };
    },
    enabled: !!activeShopAddress && !!allReceiptIds,
  });

  // Wait for transaction
  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({
    hash,
  });

  // Fetch customer orders
  const { data: customerOrderIds } = useReadContract({
    address: activeShopAddress,
    abi: MiniPosABI,
    functionName: "getCustomerOrders",
    args: address ? [address] : undefined,
    query: {
      enabled: !!activeShopAddress && !!address,
    },
  });

  // Fetch customer orders details
  const customerOrderIdsArray = customerOrderIds as bigint[] | undefined;
  const customerOrderIdsString = customerOrderIdsArray?.map(id => id.toString()) || [];
  const { data: customerOrders = [] } = useQuery({
    queryKey: ["customerOrders", activeShopAddress, address, customerOrderIdsString],
    queryFn: async () => {
      if (!activeShopAddress || !customerOrderIdsArray || customerOrderIdsArray.length === 0) return [];
      
      const orderPromises = customerOrderIdsArray.map((orderId: bigint) =>
        readContract(config, {
          address: activeShopAddress,
          abi: MiniPosABI,
          functionName: "getOrder",
          args: [orderId],
        })
      );
      
      return Promise.all(orderPromises) as Promise<Order[]>;
    },
    enabled: !!activeShopAddress && !!address && !!customerOrderIdsArray && customerOrderIdsArray.length > 0,
  });

  // Fetch customer receipts
  const { data: customerReceiptIds } = useReadContract({
    address: activeShopAddress,
    abi: MiniPosABI,
    functionName: "getCustomerReceipts",
    args: address ? [address] : undefined,
    query: {
      enabled: !!activeShopAddress && !!address,
    },
  });

  // Fetch customer receipts details
  const customerReceiptIdsArray = customerReceiptIds as bigint[] | undefined;
  const customerReceiptIdsString = customerReceiptIdsArray?.map(id => id.toString()) || [];
  const { data: customerReceipts = [] } = useQuery({
    queryKey: ["customerReceipts", activeShopAddress, address, customerReceiptIdsString],
    queryFn: async () => {
      if (!activeShopAddress || !customerReceiptIdsArray || customerReceiptIdsArray.length === 0) return [];
      
      const receiptPromises = customerReceiptIdsArray.map((receiptId: bigint) =>
        readContract(config, {
          address: activeShopAddress,
          abi: MiniPosABI,
          functionName: "getReceipt",
          args: [receiptId],
        })
      );
      
      return Promise.all(receiptPromises) as Promise<Receipt[]>;
    },
    enabled: !!activeShopAddress && !!address && !!customerReceiptIdsArray && customerReceiptIdsArray.length > 0,
  });

  // Fetch all orders (for shop owner - sales view)
  const { data: allOrderIds } = useReadContract({
    address: activeShopAddress,
    abi: MiniPosABI,
    functionName: "getAllOrderIds",
    query: {
      enabled: !!activeShopAddress,
    },
  });

  // Fetch all orders details
  const allOrderIdsArray = allOrderIds as bigint[] | undefined;
  const allOrderIdsString = allOrderIdsArray?.map(id => id.toString()) || [];
  const { data: allOrders = [] } = useQuery({
    queryKey: ["allOrders", activeShopAddress, allOrderIdsString],
    queryFn: async () => {
      if (!activeShopAddress || !allOrderIdsArray || allOrderIdsArray.length === 0) return [];
      
      const orderPromises = allOrderIdsArray.map((orderId: bigint) =>
        readContract(config, {
          address: activeShopAddress,
          abi: MiniPosABI,
          functionName: "getOrder",
          args: [orderId],
        })
      );
      
      return Promise.all(orderPromises) as Promise<Order[]>;
    },
    enabled: !!activeShopAddress && !!allOrderIdsArray && allOrderIdsArray.length > 0,
  });

  // Fetch all receipts (for shop owner - sales view)
  const allReceiptsArray = allReceiptIdsArray;
  const { data: allReceipts = [] } = useQuery({
    queryKey: ["allReceipts", activeShopAddress, allReceiptIdsString],
    queryFn: async () => {
      if (!activeShopAddress || !allReceiptsArray || allReceiptsArray.length === 0) return [];
      
      const receiptPromises = allReceiptsArray.map((receiptId: bigint) =>
        readContract(config, {
          address: activeShopAddress,
          abi: MiniPosABI,
          functionName: "getReceipt",
          args: [receiptId],
        })
      );
      
      return Promise.all(receiptPromises) as Promise<Receipt[]>;
    },
    enabled: !!activeShopAddress && !!allReceiptsArray && allReceiptsArray.length > 0,
  });

  // Mutations
  const addItemMutation = useMutation({
    mutationFn: async ({
      name,
      description,
      price,
      stock,
    }: {
      name: string;
      description: string;
      price: number;
      stock: number;
    }) => {
      if (!activeShopAddress) throw new Error("No shop address");
      
      return writeContract({
        address: activeShopAddress,
        abi: MiniPosABI,
        functionName: "addItem",
        args: [name, description, parseUnits(price.toString(), 18), BigInt(stock)],
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["items", activeShopAddress] });
      refetchItems();
    },
  });

  const createOrderMutation = useMutation({
    mutationFn: async ({
      customer,
      itemIds,
      quantities,
    }: {
      customer: `0x${string}`;
      itemIds: bigint[];
      quantities: bigint[];
    }) => {
      if (!activeShopAddress) throw new Error("No shop address");
      
      return writeContract({
        address: activeShopAddress,
        abi: MiniPosABI,
        functionName: "createOrder",
        args: [customer, itemIds, quantities],
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders", activeShopAddress] });
      refetchItems(); // Stock changes
      refetchStats();
    },
  });

  const generateReceiptMutation = useMutation({
    mutationFn: async ({
      orderId,
      paidAmount,
      paymentToken,
    }: {
      orderId: bigint;
      paidAmount: number;
      paymentToken: `0x${string}`;
    }) => {
      if (!activeShopAddress) throw new Error("No shop address");
      
      return writeContract({
        address: activeShopAddress,
        abi: MiniPosABI,
        functionName: "generateReceipt",
        args: [orderId, parseUnits(paidAmount.toString(), 18), paymentToken],
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["receipts", activeShopAddress] });
      refetchStats();
    },
  });

  const updateOrderStatusMutation = useMutation({
    mutationFn: async ({
      orderId,
      status,
    }: {
      orderId: bigint;
      status: number;
    }) => {
      if (!activeShopAddress) throw new Error("No shop address");
      
      return writeContract({
        address: activeShopAddress,
        abi: MiniPosABI,
        functionName: "updateOrderStatus",
        args: [orderId, status],
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders", activeShopAddress] });
      refetchStats();
    },
  });

  // Complete order flow: create order, mark as completed, generate receipt with payment
  const completeOrderWithPayment = async ({
    customer,
    itemIds,
    quantities,
    paymentToken,
  }: {
    customer: `0x${string}`;
    itemIds: bigint[];
    quantities: bigint[];
    paymentToken: `0x${string}`;
  }) => {
    if (!activeShopAddress) throw new Error("No shop address");

    // Step 1: Create order
    const orderHash = await writeContract({
      address: activeShopAddress,
      abi: MiniPosABI,
      functionName: "createOrder",
      args: [customer, itemIds, quantities],
    });

    // Wait for order creation
    // Note: In a real app, you'd wait for the transaction receipt
    // For now, we'll need to get the order ID from events or use a different approach
    
    // This is a simplified version - in production you'd:
    // 1. Wait for transaction receipt
    // 2. Parse events to get orderId
    // 3. Update order status to Completed
    // 4. Generate receipt
    // 5. Handle token payment approval and transfer
    
    return orderHash;
  };

  return {
    // Shop info
    shopAddress: activeShopAddress,
    shopData,
    hasShop: !!activeShopAddress,

    // Data
    items: items as Item[],
    stats: stats as ShopStats | undefined,
    unpaidInvoices: unpaidInvoiceIds as bigint[] | undefined,
    todayStats,

    // Customer data
    customerOrders: customerOrders as Order[],
    customerReceipts: customerReceipts as Receipt[],

    // Shop owner data (all sales)
    allOrders: allOrders as Order[],
    allReceipts: allReceipts as Receipt[],

    // Loading states
    isLoading: !activeShopAddress,
    isPending,
    isConfirming,
    isConfirmed,

    // Mutations
    addItem: addItemMutation.mutate,
    createOrder: createOrderMutation.mutate,
    generateReceipt: generateReceiptMutation.mutate,
    updateOrderStatus: updateOrderStatusMutation.mutate,
    completeOrderWithPayment,

    // Refetch
    refetchItems,
    refetchStats,

    // Error
    error,
  };
}

