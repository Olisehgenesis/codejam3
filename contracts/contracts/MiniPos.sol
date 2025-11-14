// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.28;

/**
 * @title IERC20
 * @notice Minimal ERC20 interface for token transfers
 */
interface IERC20 {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function balanceOf(address account) external view returns (uint256);
    function allowance(address owner, address spender) external view returns (uint256);
}

/**
 * @title MiniPos
 * @notice A Point of Sale smart contract for managing items, orders, receipts, and invoices
 * @dev All prices and amounts are in USD (using 18 decimals, same as cUSD/USDT)
 * @dev Only accepts cUSD and USDT as payment methods
 */
contract MiniPos {
    // ============ STRUCTS ============
    
    struct Item {
        uint256 id;
        string name;
        string description;
        uint256 price; // Price in USD (18 decimals, e.g., 1 USD = 1e18)
        uint256 stock;
        bool active;
        uint256 createdAt;
    }
    
    struct OrderItem {
        uint256 itemId;
        uint256 quantity;
        uint256 price; // price at time of order
    }
    
    struct Order {
        uint256 id;
        address customer;
        OrderItem[] items;
        uint256 totalAmount;
        OrderStatus status;
        uint256 createdAt;
        uint256 updatedAt;
    }
    
    struct Receipt {
        uint256 id;
        uint256 orderId;
        address customer;
        uint256 totalAmount; // Amount in USD (18 decimals)
        uint256 paidAmount; // Amount paid in USD (18 decimals)
        address paymentToken; // Token used for payment (cUSD or USDT)
        uint256 createdAt;
    }
    
    struct Invoice {
        uint256 id;
        uint256 orderId;
        address customer;
        uint256 totalAmount; // Amount in USD (18 decimals)
        bool paid;
        address paymentToken; // Token used for payment (cUSD or USDT), set when paid
        uint256 dueDate;
        uint256 createdAt;
    }
    
    enum OrderStatus {
        Pending,
        Confirmed,
        Processing,
        Completed,
        Cancelled
    }
    
    // ============ STATE VARIABLES ============
    
    address public owner;
    string public shopName;
    
    // Accepted payment tokens (cUSD and USDT)
    address public cUSD;
    address public USDT;
    
    uint256 private _itemCounter;
    uint256 private _orderCounter;
    uint256 private _receiptCounter;
    uint256 private _invoiceCounter;
    
    mapping(uint256 => Item) public items;
    mapping(uint256 => Order) public orders;
    mapping(uint256 => Receipt) public receipts;
    mapping(uint256 => Invoice) public invoices;
    
    // Indexes for easy querying
    uint256[] public itemIds;
    uint256[] public orderIds;
    uint256[] public receiptIds;
    uint256[] public invoiceIds;
    
    // User management
    mapping(address => bool) public staff;
    mapping(address => uint256[]) public customerOrders;
    mapping(address => uint256[]) public customerReceipts;
    mapping(address => uint256[]) public customerInvoices;
    
    // ============ EVENTS ============
    
    event ItemAdded(uint256 indexed itemId, string name, uint256 price, uint256 stock);
    event ItemUpdated(uint256 indexed itemId, string name, uint256 price, uint256 stock);
    event ItemDeactivated(uint256 indexed itemId);
    
    event OrderCreated(uint256 indexed orderId, address indexed customer, uint256 totalAmount);
    event OrderStatusUpdated(uint256 indexed orderId, OrderStatus status);
    event OrderCancelled(uint256 indexed orderId);
    
    event ReceiptGenerated(uint256 indexed receiptId, uint256 indexed orderId, address indexed customer, uint256 amount, address paymentToken);
    event InvoiceGenerated(uint256 indexed invoiceId, uint256 indexed orderId, address indexed customer, uint256 amount);
    event InvoicePaid(uint256 indexed invoiceId, uint256 amount, address indexed paymentToken);
    
    event PaymentTokensSet(address indexed cUSD, address indexed USDT);
    
    event StaffAdded(address indexed staff);
    event StaffRemoved(address indexed staff);
    
    // ============ MODIFIERS ============
    
    modifier onlyOwner() {
        require(msg.sender == owner, "MiniPos: caller is not the owner");
        _;
    }
    
    modifier onlyOwnerOrStaff() {
        require(msg.sender == owner || staff[msg.sender], "MiniPos: caller is not authorized");
        _;
    }
    
    modifier validItem(uint256 itemId) {
        require(items[itemId].id != 0, "MiniPos: item does not exist");
        require(items[itemId].active, "MiniPos: item is not active");
        _;
    }
    
    modifier validPaymentToken(address token) {
        require(token == cUSD || token == USDT, "MiniPos: invalid payment token");
        require(token != address(0), "MiniPos: payment token not set");
        _;
    }
    
    // ============ CONSTRUCTOR ============
    
    constructor(string memory _shopName, address _owner, address _cUSD, address _USDT) {
        require(_owner != address(0), "MiniPos: owner cannot be zero address");
        require(_cUSD != address(0), "MiniPos: cUSD address cannot be zero");
        require(_USDT != address(0), "MiniPos: USDT address cannot be zero");
        
        owner = _owner;
        shopName = _shopName;
        cUSD = _cUSD;
        USDT = _USDT;
        _itemCounter = 1;
        _orderCounter = 1;
        _receiptCounter = 1;
        _invoiceCounter = 1;
    }
    
    // ============ ITEM MANAGEMENT ============
    
    /**
     * @notice Add a new item to the inventory
     * @param name Item name
     * @param description Item description
     * @param price Item price in USD (18 decimals, e.g., 1 USD = 1e18)
     * @param stock Initial stock quantity
     */
    function addItem(
        string memory name,
        string memory description,
        uint256 price,
        uint256 stock
    ) external onlyOwnerOrStaff {
        require(bytes(name).length > 0, "MiniPos: name cannot be empty");
        require(price > 0, "MiniPos: price must be greater than zero");
        
        uint256 itemId = _itemCounter++;
        items[itemId] = Item({
            id: itemId,
            name: name,
            description: description,
            price: price,
            stock: stock,
            active: true,
            createdAt: block.timestamp
        });
        
        itemIds.push(itemId);
        emit ItemAdded(itemId, name, price, stock);
    }
    
    /**
     * @notice Update an existing item
     * @param itemId Item ID to update
     * @param name New item name
     * @param description New item description
     * @param price New item price
     * @param stock New stock quantity
     */
    function updateItem(
        uint256 itemId,
        string memory name,
        string memory description,
        uint256 price,
        uint256 stock
    ) external onlyOwnerOrStaff {
        require(items[itemId].id != 0, "MiniPos: item does not exist");
        require(bytes(name).length > 0, "MiniPos: name cannot be empty");
        require(price > 0, "MiniPos: price must be greater than zero");
        
        items[itemId].name = name;
        items[itemId].description = description;
        items[itemId].price = price;
        items[itemId].stock = stock;
        
        emit ItemUpdated(itemId, name, price, stock);
    }
    
    /**
     * @notice Deactivate an item (soft delete)
     * @param itemId Item ID to deactivate
     */
    function deactivateItem(uint256 itemId) external onlyOwnerOrStaff {
        require(items[itemId].id != 0, "MiniPos: item does not exist");
        items[itemId].active = false;
        emit ItemDeactivated(itemId);
    }
    
    /**
     * @notice Restock an item
     * @param itemId Item ID to restock
     * @param quantity Quantity to add
     */
    function restockItem(uint256 itemId, uint256 quantity) external onlyOwnerOrStaff {
        require(items[itemId].id != 0, "MiniPos: item does not exist");
        require(quantity > 0, "MiniPos: quantity must be greater than zero");
        items[itemId].stock += quantity;
    }
    
    // ============ ORDER MANAGEMENT ============
    
    /**
     * @notice Create a new order
     * @param customer Customer address
     * @param orderItemIds Array of item IDs
     * @param quantities Array of quantities for each item
     */
    function createOrder(
        address customer,
        uint256[] memory orderItemIds,
        uint256[] memory quantities
    ) external onlyOwnerOrStaff {
        require(customer != address(0), "MiniPos: customer cannot be zero address");
        require(orderItemIds.length == quantities.length, "MiniPos: arrays length mismatch");
        require(orderItemIds.length > 0, "MiniPos: order must have at least one item");
        
        uint256 orderId = _orderCounter++;
        Order storage order = orders[orderId];
        order.id = orderId;
        order.customer = customer;
        order.status = OrderStatus.Pending;
        order.createdAt = block.timestamp;
        order.updatedAt = block.timestamp;
        
        uint256 totalAmount = 0;
        
        for (uint256 i = 0; i < orderItemIds.length; i++) {
            uint256 itemId = orderItemIds[i];
            uint256 quantity = quantities[i];
            
            require(items[itemId].id != 0, "MiniPos: item does not exist");
            require(items[itemId].active, "MiniPos: item is not active");
            require(items[itemId].stock >= quantity, "MiniPos: insufficient stock");
            require(quantity > 0, "MiniPos: quantity must be greater than zero");
            
            uint256 itemPrice = items[itemId].price;
            uint256 itemTotal = itemPrice * quantity;
            totalAmount += itemTotal;
            
            order.items.push(OrderItem({
                itemId: itemId,
                quantity: quantity,
                price: itemPrice
            }));
            
            // Update stock
            items[itemId].stock -= quantity;
        }
        
        order.totalAmount = totalAmount;
        orderIds.push(orderId);
        customerOrders[customer].push(orderId);
        
        emit OrderCreated(orderId, customer, totalAmount);
    }
    
    /**
     * @notice Update order status
     * @param orderId Order ID
     * @param status New status
     */
    function updateOrderStatus(uint256 orderId, OrderStatus status) external onlyOwnerOrStaff {
        require(orders[orderId].id != 0, "MiniPos: order does not exist");
        orders[orderId].status = status;
        orders[orderId].updatedAt = block.timestamp;
        emit OrderStatusUpdated(orderId, status);
    }
    
    /**
     * @notice Cancel an order and restore stock
     * @param orderId Order ID to cancel
     */
    function cancelOrder(uint256 orderId) external onlyOwnerOrStaff {
        require(orders[orderId].id != 0, "MiniPos: order does not exist");
        require(
            orders[orderId].status == OrderStatus.Pending || 
            orders[orderId].status == OrderStatus.Confirmed,
            "MiniPos: cannot cancel order in current status"
        );
        
        // Restore stock
        Order storage order = orders[orderId];
        for (uint256 i = 0; i < order.items.length; i++) {
            items[order.items[i].itemId].stock += order.items[i].quantity;
        }
        
        order.status = OrderStatus.Cancelled;
        order.updatedAt = block.timestamp;
        emit OrderCancelled(orderId);
    }
    
    // ============ RECEIPT MANAGEMENT ============
    
    /**
     * @notice Generate a receipt for a completed order
     * @param orderId Order ID
     * @param paidAmount Amount paid in USD (18 decimals)
     * @param paymentToken Token used for payment (cUSD or USDT)
     */
    function generateReceipt(
        uint256 orderId,
        uint256 paidAmount,
        address paymentToken
    ) external onlyOwnerOrStaff validPaymentToken(paymentToken) {
        require(orders[orderId].id != 0, "MiniPos: order does not exist");
        require(
            orders[orderId].status == OrderStatus.Completed,
            "MiniPos: order must be completed to generate receipt"
        );
        require(paidAmount > 0, "MiniPos: paid amount must be greater than zero");
        
        Order storage order = orders[orderId];
        
        uint256 receiptId = _receiptCounter++;
        receipts[receiptId] = Receipt({
            id: receiptId,
            orderId: orderId,
            customer: order.customer,
            totalAmount: order.totalAmount,
            paidAmount: paidAmount,
            paymentToken: paymentToken,
            createdAt: block.timestamp
        });
        
        receiptIds.push(receiptId);
        customerReceipts[order.customer].push(receiptId);
        
        emit ReceiptGenerated(receiptId, orderId, order.customer, paidAmount, paymentToken);
    }
    
    // ============ INVOICE MANAGEMENT ============
    
    /**
     * @notice Generate an invoice for an order
     * @param orderId Order ID
     * @param dueDate Invoice due date (timestamp)
     */
    function generateInvoice(uint256 orderId, uint256 dueDate) external onlyOwnerOrStaff {
        require(orders[orderId].id != 0, "MiniPos: order does not exist");
        require(dueDate > block.timestamp, "MiniPos: due date must be in the future");
        
        Order storage order = orders[orderId];
        
        uint256 invoiceId = _invoiceCounter++;
        invoices[invoiceId] = Invoice({
            id: invoiceId,
            orderId: orderId,
            customer: order.customer,
            totalAmount: order.totalAmount,
            paid: false,
            paymentToken: address(0), // Set when paid
            dueDate: dueDate,
            createdAt: block.timestamp
        });
        
        invoiceIds.push(invoiceId);
        customerInvoices[order.customer].push(invoiceId);
        
        emit InvoiceGenerated(invoiceId, orderId, order.customer, order.totalAmount);
    }
    
    /**
     * @notice Pay an invoice using cUSD or USDT
     * @param invoiceId Invoice ID
     * @param paymentToken Token to use for payment (cUSD or USDT)
     */
    function payInvoice(uint256 invoiceId, address paymentToken) external validPaymentToken(paymentToken) {
        require(invoices[invoiceId].id != 0, "MiniPos: invoice does not exist");
        require(!invoices[invoiceId].paid, "MiniPos: invoice already paid");
        
        Invoice storage invoice = invoices[invoiceId];
        uint256 amount = invoice.totalAmount;
        
        IERC20 token = IERC20(paymentToken);
        require(
            token.balanceOf(msg.sender) >= amount,
            "MiniPos: insufficient token balance"
        );
        require(
            token.allowance(msg.sender, address(this)) >= amount,
            "MiniPos: insufficient token allowance"
        );
        
        // Transfer tokens from customer to contract
        require(
            token.transferFrom(msg.sender, address(this), amount),
            "MiniPos: token transfer failed"
        );
        
        invoice.paid = true;
        invoice.paymentToken = paymentToken;
        
        emit InvoicePaid(invoiceId, amount, paymentToken);
    }
    
    // ============ USER MANAGEMENT ============
    
    /**
     * @notice Add a staff member
     * @param staffAddress Address of the staff member
     */
    function addStaff(address staffAddress) external onlyOwner {
        require(staffAddress != address(0), "MiniPos: staff address cannot be zero");
        require(!staff[staffAddress], "MiniPos: already a staff member");
        staff[staffAddress] = true;
        emit StaffAdded(staffAddress);
    }
    
    /**
     * @notice Remove a staff member
     * @param staffAddress Address of the staff member
     */
    function removeStaff(address staffAddress) external onlyOwner {
        require(staff[staffAddress], "MiniPos: not a staff member");
        staff[staffAddress] = false;
        emit StaffRemoved(staffAddress);
    }
    
    /**
     * @notice Transfer ownership
     * @param newOwner Address of the new owner
     */
    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "MiniPos: new owner cannot be zero address");
        owner = newOwner;
    }
    
    /**
     * @notice Set payment token addresses (only owner, can be updated)
     * @param _cUSD cUSD token address
     * @param _USDT USDT token address
     */
    function setPaymentTokens(address _cUSD, address _USDT) external onlyOwner {
        require(_cUSD != address(0), "MiniPos: cUSD address cannot be zero");
        require(_USDT != address(0), "MiniPos: USDT address cannot be zero");
        cUSD = _cUSD;
        USDT = _USDT;
        emit PaymentTokensSet(_cUSD, _USDT);
    }
    
    // ============ VIEW FUNCTIONS ============
    
    /**
     * @notice Get all item IDs
     * @return Array of item IDs
     */
    function getAllItemIds() external view returns (uint256[] memory) {
        return itemIds;
    }
    
    /**
     * @notice Get active item IDs
     * @return Array of active item IDs
     */
    function getActiveItemIds() external view returns (uint256[] memory) {
        uint256[] memory activeIds = new uint256[](itemIds.length);
        uint256 count = 0;
        
        for (uint256 i = 0; i < itemIds.length; i++) {
            if (items[itemIds[i]].active) {
                activeIds[count] = itemIds[i];
                count++;
            }
        }
        
        // Resize array
        uint256[] memory result = new uint256[](count);
        for (uint256 i = 0; i < count; i++) {
            result[i] = activeIds[i];
        }
        
        return result;
    }
    
    /**
     * @notice Get item details
     * @param itemId Item ID
     * @return Item struct
     */
    function getItem(uint256 itemId) external view returns (Item memory) {
        require(items[itemId].id != 0, "MiniPos: item does not exist");
        return items[itemId];
    }
    
    /**
     * @notice Get all order IDs
     * @return Array of order IDs
     */
    function getAllOrderIds() external view returns (uint256[] memory) {
        return orderIds;
    }
    
    /**
     * @notice Get order details with items
     * @param orderId Order ID
     * @return Order struct with items array
     */
    function getOrder(uint256 orderId) external view returns (Order memory) {
        require(orders[orderId].id != 0, "MiniPos: order does not exist");
        return orders[orderId];
    }
    
    /**
     * @notice Get orders by customer
     * @param customer Customer address
     * @return Array of order IDs
     */
    function getCustomerOrders(address customer) external view returns (uint256[] memory) {
        return customerOrders[customer];
    }
    
    /**
     * @notice Get all receipt IDs
     * @return Array of receipt IDs
     */
    function getAllReceiptIds() external view returns (uint256[] memory) {
        return receiptIds;
    }
    
    /**
     * @notice Get receipt details
     * @param receiptId Receipt ID
     * @return Receipt struct
     */
    function getReceipt(uint256 receiptId) external view returns (Receipt memory) {
        require(receipts[receiptId].id != 0, "MiniPos: receipt does not exist");
        return receipts[receiptId];
    }
    
    /**
     * @notice Get receipts by customer
     * @param customer Customer address
     * @return Array of receipt IDs
     */
    function getCustomerReceipts(address customer) external view returns (uint256[] memory) {
        return customerReceipts[customer];
    }
    
    /**
     * @notice Get all invoice IDs
     * @return Array of invoice IDs
     */
    function getAllInvoiceIds() external view returns (uint256[] memory) {
        return invoiceIds;
    }
    
    /**
     * @notice Get invoice details
     * @param invoiceId Invoice ID
     * @return Invoice struct
     */
    function getInvoice(uint256 invoiceId) external view returns (Invoice memory) {
        require(invoices[invoiceId].id != 0, "MiniPos: invoice does not exist");
        return invoices[invoiceId];
    }
    
    /**
     * @notice Get invoices by customer
     * @param customer Customer address
     * @return Array of invoice IDs
     */
    function getCustomerInvoices(address customer) external view returns (uint256[] memory) {
        return customerInvoices[customer];
    }
    
    /**
     * @notice Get unpaid invoices
     * @return Array of unpaid invoice IDs
     */
    function getUnpaidInvoices() external view returns (uint256[] memory) {
        uint256[] memory unpaidIds = new uint256[](invoiceIds.length);
        uint256 count = 0;
        
        for (uint256 i = 0; i < invoiceIds.length; i++) {
            if (!invoices[invoiceIds[i]].paid) {
                unpaidIds[count] = invoiceIds[i];
                count++;
            }
        }
        
        uint256[] memory result = new uint256[](count);
        for (uint256 i = 0; i < count; i++) {
            result[i] = unpaidIds[i];
        }
        
        return result;
    }
    
    /**
     * @notice Get shop statistics
     * @return totalItems Total number of items
     * @return activeItems Number of active items
     * @return totalOrders Total number of orders
     * @return totalReceipts Total number of receipts
     * @return totalInvoices Total number of invoices
     */
    function getShopStats() external view returns (
        uint256 totalItems,
        uint256 activeItems,
        uint256 totalOrders,
        uint256 totalReceipts,
        uint256 totalInvoices
    ) {
        totalItems = itemIds.length;
        totalOrders = orderIds.length;
        totalReceipts = receiptIds.length;
        totalInvoices = invoiceIds.length;
        
        for (uint256 i = 0; i < itemIds.length; i++) {
            if (items[itemIds[i]].active) {
                activeItems++;
            }
        }
    }
    
    // ============ WITHDRAWAL ============
    
    /**
     * @notice Withdraw cUSD tokens (only owner)
     */
    function withdrawCUSD() external onlyOwner {
        require(cUSD != address(0), "MiniPos: cUSD not set");
        IERC20 token = IERC20(cUSD);
        uint256 balance = token.balanceOf(address(this));
        require(balance > 0, "MiniPos: no cUSD balance");
        require(token.transfer(owner, balance), "MiniPos: cUSD transfer failed");
    }
    
    /**
     * @notice Withdraw USDT tokens (only owner)
     */
    function withdrawUSDT() external onlyOwner {
        require(USDT != address(0), "MiniPos: USDT not set");
        IERC20 token = IERC20(USDT);
        uint256 balance = token.balanceOf(address(this));
        require(balance > 0, "MiniPos: no USDT balance");
        require(token.transfer(owner, balance), "MiniPos: USDT transfer failed");
    }
    
    /**
     * @notice Withdraw specific amount of tokens (only owner)
     * @param tokenAddress Token address (cUSD or USDT)
     * @param amount Amount to withdraw
     */
    function withdrawTokens(address tokenAddress, uint256 amount) external onlyOwner validPaymentToken(tokenAddress) {
        IERC20 token = IERC20(tokenAddress);
        require(token.balanceOf(address(this)) >= amount, "MiniPos: insufficient balance");
        require(token.transfer(owner, amount), "MiniPos: token transfer failed");
    }
}

