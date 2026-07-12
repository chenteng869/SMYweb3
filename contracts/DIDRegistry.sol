// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title DIDRegistry
 * @notice WOPC DID 数字身份注册表合约
 * @dev 存储 did → address 映射，支持注册、解析、更新控制器、停用
 *      DID 格式规范: did:zsdt:{userId}
 */
contract DIDRegistry is AccessControl, ReentrancyGuard {

    // ==================== 角色定义 ====================

    /// 注册管理员角色
    bytes32 public constant REGISTRAR_ROLE = keccak256("REGISTRAR_ROLE");

    // ==================== 数据结构 ====================

    /**
     * @dev DID 身份记录结构体
     * @param did          DID 标识符 (did:zsdt:{userId})
     * @param owner        所有者以太坊地址
     * @param controller   控制器地址（可变更）
     * @param isActive     是否激活状态
     * @param createdAt    创建时间戳
     * @param deactivatedAt 停用时间戳（0 表示未停用）
     */
    struct DIDRecord {
        string did;
        address owner;
        address controller;
        bool isActive;
        uint256 createdAt;
        uint256 deactivatedAt;
    }

    // ==================== 状态变量 ====================

    /// DID 字符串 => DID 记录
    mapping(string => DIDRecord) private _didRecords;

    /// 以太坊地址 => 关联的 DID 列表数量
    mapping(address => uint256) private _addressDIDCount;

    /// 所有已注册的 DID 数量
    uint256 private _totalDIDs;

    // ==================== 事件定义 ====================

    event DIDRegistered(
        string indexed did,
        address indexed owner,
        address controller
    );

    event DIDControllerUpdated(
        string indexed did,
        address oldController,
        address newController
    );

    event DIDDeactivated(
        string indexed did,
        address indexed owner
    );

    event DIDReactivated(
        string indexed did,
        address indexed owner
    );

    // ==================== 构造函数 ====================

    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(REGISTRAR_ROLE, msg.sender);
    }

    // ==================== 核心功能：注册 DID ====================

    /**
     * @notice 注册新的 DID 身份
     * @dev 仅 REGISTRAR_ROLE 可调用
     * @param did     DID 标识符，格式必须为 did:zsdt:{userId}
     * @param owner   所有者以太坊地址
     */
    function registerDID(
        string calldata did,
        address owner
    ) external onlyRole(REGISTRAR_ROLE) nonReentrant {
        require(owner != address(0), "DID: owner cannot be zero address");
        require(bytes(did).length > 10, "DID: invalid format");
        // 校验前缀
        require(
            bytes(did).length >= 9 &&
            keccak256(bytes(did)[0:9]) == keccak256("did:zsdt:"),
            "DID: must start with did:zsdt:"
        );
        require(!_didRecords[did].isActive && _didRecords[did].createdAt == 0, "DID: already registered");

        // 创建 DID 记录
        _didRecords[did] = DIDRecord({
            did: did,
            owner: owner,
            controller: owner, // 默认控制器为所有者自身
            isActive: true,
            createdAt: block.timestamp,
            deactivatedAt: 0
        });

        _addressDIDCount[owner]++;
        _totalDIDs++;

        emit DIDRegistered(did, owner, owner);
    }

    // ==================== 核心功能：解析 DID ====================

    /**
     * @notice 解析 DID 到关联的以太坊地址
     * @param did DID 标识符
     * @return owner       所有者地址
     * @return controller  控制器地址
     * @return isActive    是否激活
     */
    function resolveDID(string calldata did)
        external
        view
        returns (
            address owner,
            address controller,
            bool isActive
        )
    {
        DIDRecord storage record = _didRecords[did];
        require(record.createdAt > 0, "DID: not found");

        return (record.owner, record.controller, record.isActive);
    }

    // ==================== 核心功能：更新控制器 ====================

    /**
     * @notice 更新 DID 的控制器地址
     * @dev 仅所有者或当前控制器可调用
     * @param did           DID 标识符
     * @param newController 新的控制器地址
     */
    function updateController(
        string calldata did,
        address newController
    ) external nonReentrant {
        require(newController != address(0), "DID: controller cannot be zero address");

        DIDRecord storage record = _didRecords[did];
        require(record.createdAt > 0, "DID: not found");
        require(record.isActive, "DID: is deactivated");
        require(
            msg.sender == record.owner || msg.sender == record.controller,
            "DID: not authorized"
        );

        address oldController = record.controller;
        record.controller = newController;

        emit DIDControllerUpdated(did, oldController, newController);
    }

    // ==================== 核心功能：停用 DID ====================

    /**
     * @notice 停用（注销）DID 身份
     * @dev 仅所有者或 REGISTRAR_ROLE 可调用
     * @param did DID 标识符
     */
    function deactivateDID(string calldata did) external nonReentrant {
        DIDRecord storage record = _didRecords[did];
        require(record.createdAt > 0, "DID: not found");
        require(record.isActive, "DID: already deactivated");
        require(
            msg.sender == record.owner || hasRole(REGISTRAR_ROLE, msg.sender),
            "DID: not authorized"
        );

        record.isActive = false;
        record.deactivatedAt = block.timestamp;

        if (_addressDIDCount[record.owner] > 0) {
            _addressDIDCount[record.owner]--;
        }

        emit DIDDeactivated(did, record.owner);
    }

    // ==================== 核心功能：重新激活 DID ====================

    /**
     * @notice 重新激活已停用的 DID
     * @dev 仅 REGISTRAR_ROLE 可调用
     * @param did DID 标识符
     */
    function reactivateDID(string calldata did) external onlyRole(REGISTRAR_ROLE) nonReentrant {
        DIDRecord storage record = _didRecords[did];
        require(record.createdAt > 0, "DID: not found");
        require(!record.isActive, "DID: is already active");

        record.isActive = true;
        record.deactivatedAt = 0;
        _addressDIDCount[record.owner]++;

        emit DIDReactivated(did, record.owner);
    }

    // ==================== 查询功能 ====================

    /**
     * @notice 获取完整的 DID 记录
     * @param did DID 标识符
     * @return 完整 DID 记录结构体
     */
    function getDIDRecord(string calldata did) external view returns (DIDRecord memory) {
        require(_didRecords[did].createdAt > 0, "DID: not found");
        return _didRecords[did];
    }

    /**
     * @notice 检查 DID 是否存在且激活
     * @param did DID 标识符
     * @return 是否有效
     */
    function isDIDValid(string calldata did) external view returns (bool) {
        return _didRecords[did].isActive;
    }

    /**
     * @notice 查询地址关联的 DID 数量
     * @param addr 以太坊地址
     * @return DID 数量
     */
    function getAddressDIDCount(address addr) external view returns (uint256) {
        return _addressDIDCount[addr];
    }

    /**
     * @notice 查询总注册 DID 数量
     * @return 总数
     */
    function getTotalDIDs() external view returns (uint256) {
        return _totalDIDs;
    }
}
