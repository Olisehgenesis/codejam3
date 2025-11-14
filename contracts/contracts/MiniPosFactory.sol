// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.28;

import "./MiniPos.sol";

/**
 * @title MiniPosFactory
 * @notice Factory contract for deploying MiniPos shop instances
 */
contract MiniPosFactory {
    // ============ STRUCTS ============
    
    struct Shop {
        address shopAddress;
        address owner;
        string shopName;
        uint256 createdAt;
        bool active;
    }
    
    // ============ STATE VARIABLES ============
    
    address public factoryOwner;
    address public cUSD;
    address public USDT;
    uint256 private _shopCounter;
    
    mapping(uint256 => Shop) public shops;
    mapping(address => uint256[]) public ownerShops;
    mapping(address => bool) public deployedShops; // Track if address is a deployed shop
    
    uint256[] public shopIds;
    
    // ============ EVENTS ============
    
    event ShopCreated(
        uint256 indexed shopId,
        address indexed shopAddress,
        address indexed owner,
        string shopName
    );
    
    event ShopDeactivated(uint256 indexed shopId, address indexed shopAddress);
    event ShopReactivated(uint256 indexed shopId, address indexed shopAddress);
    
    // ============ MODIFIERS ============
    
    modifier onlyFactoryOwner() {
        require(msg.sender == factoryOwner, "MiniPosFactory: caller is not the factory owner");
        _;
    }
    
    // ============ CONSTRUCTOR ============
    
    constructor(address _cUSD, address _USDT) {
        require(_cUSD != address(0), "MiniPosFactory: cUSD address cannot be zero");
        require(_USDT != address(0), "MiniPosFactory: USDT address cannot be zero");
        factoryOwner = msg.sender;
        cUSD = _cUSD;
        USDT = _USDT;
        _shopCounter = 1;
    }
    
    // ============ SHOP DEPLOYMENT ============
    
    /**
     * @notice Deploy a new MiniPos shop
     * @param shopName Name of the shop
     * @param owner Address of the shop owner
     * @return shopId The ID of the created shop
     * @return shopAddress The address of the deployed shop contract
     */
    function createShop(
        string memory shopName,
        address owner
    ) external returns (uint256 shopId, address shopAddress) {
        require(bytes(shopName).length > 0, "MiniPosFactory: shop name cannot be empty");
        require(owner != address(0), "MiniPosFactory: owner cannot be zero address");
        
        // Deploy new MiniPos contract with payment tokens
        MiniPos newShop = new MiniPos(shopName, owner, cUSD, USDT);
        shopAddress = address(newShop);
        
        shopId = _shopCounter++;
        shops[shopId] = Shop({
            shopAddress: shopAddress,
            owner: owner,
            shopName: shopName,
            createdAt: block.timestamp,
            active: true
        });
        
        shopIds.push(shopId);
        ownerShops[owner].push(shopId);
        deployedShops[shopAddress] = true;
        
        emit ShopCreated(shopId, shopAddress, owner, shopName);
    }
    
    /**
     * @notice Deploy a new MiniPos shop (msg.sender becomes owner)
     * @param shopName Name of the shop
     * @return shopId The ID of the created shop
     * @return shopAddress The address of the deployed shop contract
     */
    function createShopForSelf(
        string memory shopName
    ) external returns (uint256 shopId, address shopAddress) {
        require(bytes(shopName).length > 0, "MiniPosFactory: shop name cannot be empty");
        
        // Deploy new MiniPos contract with payment tokens
        MiniPos newShop = new MiniPos(shopName, msg.sender, cUSD, USDT);
        shopAddress = address(newShop);
        
        shopId = _shopCounter++;
        shops[shopId] = Shop({
            shopAddress: shopAddress,
            owner: msg.sender,
            shopName: shopName,
            createdAt: block.timestamp,
            active: true
        });
        
        shopIds.push(shopId);
        ownerShops[msg.sender].push(shopId);
        deployedShops[shopAddress] = true;
        
        emit ShopCreated(shopId, shopAddress, msg.sender, shopName);
    }
    
    // ============ SHOP MANAGEMENT ============
    
    /**
     * @notice Deactivate a shop (soft delete)
     * @param shopId Shop ID to deactivate
     */
    function deactivateShop(uint256 shopId) external onlyFactoryOwner {
        require(shops[shopId].shopAddress != address(0), "MiniPosFactory: shop does not exist");
        shops[shopId].active = false;
        emit ShopDeactivated(shopId, shops[shopId].shopAddress);
    }
    
    /**
     * @notice Reactivate a shop
     * @param shopId Shop ID to reactivate
     */
    function reactivateShop(uint256 shopId) external onlyFactoryOwner {
        require(shops[shopId].shopAddress != address(0), "MiniPosFactory: shop does not exist");
        shops[shopId].active = true;
        emit ShopReactivated(shopId, shops[shopId].shopAddress);
    }
    
    /**
     * @notice Transfer factory ownership
     * @param newOwner Address of the new factory owner
     */
    function transferFactoryOwnership(address newOwner) external onlyFactoryOwner {
        require(newOwner != address(0), "MiniPosFactory: new owner cannot be zero address");
        factoryOwner = newOwner;
    }
    
    /**
     * @notice Update payment token addresses (only factory owner)
     * @param _cUSD cUSD token address
     * @param _USDT USDT token address
     */
    function setPaymentTokens(address _cUSD, address _USDT) external onlyFactoryOwner {
        require(_cUSD != address(0), "MiniPosFactory: cUSD address cannot be zero");
        require(_USDT != address(0), "MiniPosFactory: USDT address cannot be zero");
        cUSD = _cUSD;
        USDT = _USDT;
    }
    
    // ============ VIEW FUNCTIONS ============
    
    /**
     * @notice Get all shop IDs
     * @return Array of shop IDs
     */
    function getAllShopIds() external view returns (uint256[] memory) {
        return shopIds;
    }
    
    /**
     * @notice Get active shop IDs
     * @return Array of active shop IDs
     */
    function getActiveShopIds() external view returns (uint256[] memory) {
        uint256[] memory activeIds = new uint256[](shopIds.length);
        uint256 count = 0;
        
        for (uint256 i = 0; i < shopIds.length; i++) {
            if (shops[shopIds[i]].active) {
                activeIds[count] = shopIds[i];
                count++;
            }
        }
        
        uint256[] memory result = new uint256[](count);
        for (uint256 i = 0; i < count; i++) {
            result[i] = activeIds[i];
        }
        
        return result;
    }
    
    /**
     * @notice Get shop details
     * @param shopId Shop ID
     * @return Shop struct
     */
    function getShop(uint256 shopId) external view returns (Shop memory) {
        require(shops[shopId].shopAddress != address(0), "MiniPosFactory: shop does not exist");
        return shops[shopId];
    }
    
    /**
     * @notice Get shops owned by an address
     * @param owner Owner address
     * @return Array of shop IDs
     */
    function getOwnerShops(address owner) external view returns (uint256[] memory) {
        return ownerShops[owner];
    }
    
    /**
     * @notice Check if an address is a deployed shop
     * @param shopAddress Address to check
     * @return True if the address is a deployed shop
     */
    function isDeployedShop(address shopAddress) external view returns (bool) {
        return deployedShops[shopAddress];
    }
    
    /**
     * @notice Get total number of shops
     * @return totalShops Total number of shops
     * @return activeShops Number of active shops
     */
    function getFactoryStats() external view returns (uint256 totalShops, uint256 activeShops) {
        totalShops = shopIds.length;
        
        for (uint256 i = 0; i < shopIds.length; i++) {
            if (shops[shopIds[i]].active) {
                activeShops++;
            }
        }
    }
    
    /**
     * @notice Get shop address by ID
     * @param shopId Shop ID
     * @return Shop contract address
     */
    function getShopAddress(uint256 shopId) external view returns (address) {
        require(shops[shopId].shopAddress != address(0), "MiniPosFactory: shop does not exist");
        return shops[shopId].shopAddress;
    }
}

