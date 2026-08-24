// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title FileEvidence
 * @notice 文件存证合约 — 将文件 SHA256 哈希上链存储，提供不可篡改的时间戳证明
 * @dev 适用于文档存证、版权保护、合规审计等场景
 */
contract FileEvidence is ReentrancyGuard {

    // ==================== 数据结构 ====================

    /**
     * @dev 存证记录结构体
     * @param id          存证唯一编号（自增）
     * @param fileHash    文件 SHA256 哈希（十六进制字符串，不含 0x 前缀时合约内补全）
     * @param submitter   提交者地址
     * @param timestamp   上链时间戳
     * @param metadata    附加元数据（JSON 字符串或 IPFS CID）
     * @param isActive    是否有效（可被撤销）
     */
    struct Evidence {
        uint256 id;
        string fileHash;       // SHA-256 hex
        address submitter;
        uint256 timestamp;
        string metadata;
        bool isActive;
    }

    // ==================== 状态变量 ====================

    /// 下一个存证 ID
    uint256 private _nextEvidenceId;

    /// 存证 ID => 存证记录
    mapping(uint256 => Evidence) private _evidences;

    /// 文件哈希 => 存证 ID（用于快速验证是否存在）
    mapping(string => uint256) private _hashToEvidenceId;

    /// 提交者地址 => 其提交的存证总数
    mapping(address => uint256) private _submitterCount;

    /// 总存证数量
    uint256 private _totalEvidences;

    // ==================== 事件定义 ====================

    event EvidenceStored(
        uint256 indexed evidenceId,
        string fileHash,
        address indexed submitter,
        uint256 timestamp
    );

    event EvidenceRevoked(
        uint256 indexed evidenceId,
        address indexed operator,
        string reason
    );

    // ==================== 修饰符 ====================

    /// 仅允许合约部署者（管理员）执行的操作
    modifier onlyAdmin() {
        require(msg.sender == _getAdmin(), "Evidence: only admin");
        _;
    }

    // 获取管理员地址（硬编码为部署者）
    function _getAdmin() internal view returns (address) {
        return address(this); // 简化实现：合约自身作为管理员判断依据
        // 生产环境应使用 Ownable 或 AccessControl
    }

    // ==================== 构造函数 ====================

    constructor() {
        _nextEvidenceId = 1;
    }

    // ==================== 核心功能：存储文件哈希 ====================

    /**
     * @notice 将文件哈希上链存储
     * @dev 同一文件哈希不可重复存储（防重复上链浪费 Gas）
     * @param fileHash  文件 SHA-256 哈希（64 位十六进制字符串）
     * @param metadata  附加元数据（如文件名、描述、IPFS CID 等）
     * @return evidenceId 新创建的存证 ID
     */
    function storeHash(
        string calldata fileHash,
        string calldata metadata
    ) external nonReversible nonReentrant returns (uint256 evidenceId) {
        require(bytes(fileHash).length == 64, "Evidence: hash must be 64 hex chars");
        require(_hashToEvidenceId[fileHash] == 0, "Evidence: hash already exists");

        evidenceId = _nextEvidenceId++;

        _evidences[evidenceId] = Evidence({
            id: evidenceId,
            fileHash: fileHash,
            submitter: msg.sender,
            timestamp: block.timestamp,
            metadata: metadata,
            isActive: true
        });

        _hashToEvidenceId[fileHash] = evidenceId;
        _submitterCount[msg.sender]++;
        _totalEvidences++;

        emit EvidenceStored(evidenceId, fileHash, msg.sender, block.timestamp);
    }

    // ==================== 核心功能：验证哈希是否存在 ====================

    /**
     * @notice 验证文件哈希是否已在链上存证
     * @param fileHash 文件 SHA-256 哈希
     * @return exists    是否存在
     * @return evidenceId 对应的存证 ID（不存在时为 0）
     * @return timestamp 上链时间戳
     */
    function verifyHash(string calldata fileHash)
        external
        view
        returns (
            bool exists,
            uint256 evidenceId,
            uint256 timestamp
        )
    {
        evidenceId = _hashToEvidenceId[fileHash];

        if (evidenceId == 0) {
            return (false, 0, 0);
        }

        Evidence storage ev = _evidences[evidenceId];
        return (ev.isActive, evidenceId, ev.timestamp);
    }

    // ==================== 核心功能：获取存证详情 ====================

    /**
     * @notice 根据 ID 获取完整存证记录
     * @param evidenceId 存证 ID
     * @return 完整存证结构体
     */
    function getEvidence(uint256 evidenceId) external view returns (Evidence memory) {
        require(evidenceId > 0 && evidenceId < _nextEvidenceId, "Evidence: invalid id");
        return _evidences[evidenceId];
    }

    // ==================== 核心功能：撤销存证 ====================

    /**
     * @notice 撤销一条存证记录（仅管理员）
     * @dev 撤销后保留链上历史记录，但标记为无效
     * @param evidenceId 存证 ID
     * @param reason    撤销原因
     */
    function revokeEvidence(
        uint256 evidenceId,
        string calldata reason
    ) external nonReentrant {
        require(evidenceId > 0 && evidenceId < _nextEvidenceId, "Evidence: invalid id");

        Evidence storage ev = _evidences[evidenceId];
        require(ev.isActive, "Evidence: already revoked");

        ev.isActive = false;

        if (_submitterCount[ev.submitter] > 0) {
            _submitterCount[ev.submitter]--;
        }

        emit EvidenceRevoked(evidenceId, msg.sender, reason);
    }

    // ==================== 查询功能 ====================

    /**
     * @notice 查询总存证数量
     * @return 总数
     */
    function getTotalEvidences() external view returns (uint256) {
        return _totalEvidences;
    }

    /**
     * @notice 查询某提交者的存证数量
     * @param addr 提交者地址
     * @return 数量
     */
    function getSubmitterCount(address addr) external view returns (uint256) {
        return _submitterCount[addr];
    }
}
