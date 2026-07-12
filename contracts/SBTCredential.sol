// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Enumerable.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title SBTCredential
 * @notice 萨摩亚 WOPC 创业家 SBT 灵魂绑定凭证合约
 * @dev 基于 ERC721Enumerable + AccessControl，重写 _update() 阻止所有转账
 */
contract SBTCredential is ERC721Enumerable, AccessControl, ReentrancyGuard {
    // ==================== 角色定义 ====================

    /// 颁发者角色 - 有权铸造 SBT 凭证
    bytes32 public constant ISSUER_ROLE = keccak256("ISSUER_ROLE");

    /// 管理员角色 - 有权吊销凭证
    bytes32 public constant ADMIN_ROLE = keccak256("ADMIN_ROLE");

    // ==================== 凭证类型枚举 ====================

    /// 凭证类型定义
    enum CredentialType {
        KYC_VERIFIED,  // 0: KYC 已验证
        MEMBER,         // 1: 会员
        VIP,            // 2: VIP
        MERCHANT        // 3: 商户
    }

    // ==================== 数据结构 ====================

    /**
     * @dev 凭证信息结构体
     * @param tokenId       NFT Token ID
     * @param owner         持有者地址（灵魂绑定，不可转移）
     * @param credType      凭证类型
     * @param uri           元数据 URI
     * @param issuedAt      颁发时间戳
     * @param revokedAt     吊销时间戳（0 表示未吊销）
     * @param isActive      是否有效
     */
    struct CredentialInfo {
        uint256 tokenId;
        address owner;
        CredentialType credType;
        string uri;
        uint256 issuedAt;
        uint256 revokedAt;
        bool isActive;
    }

    // ==================== 状态变量 ====================

    /// 当前 Token ID 计数器
    uint256 private _nextTokenId;

    /// Token ID => 凭证详情
    mapping(uint256 => CredentialInfo) private _credentials;

    /// 地址 => 该地址持有的活跃凭证数量
    mapping(address => uint256) private _activeCredentialCount;

    // ==================== 事件定义 ====================

    event CredentialIssued(
        uint256 indexed tokenId,
        address indexed to,
        CredentialType credType,
        string uri
    );

    event CredentialRevoked(
        uint256 indexed tokenId,
        address indexed owner,
        string reason
    );

    // ==================== 构造函数 ====================

    constructor() ERC721("WOPC SBT Credential", "WOPC-SBT") {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(ISSUER_ROLE, msg.sender);
        _grantRole(ADMIN_ROLE, msg.sender);

        _nextTokenId = 1; // 从 1 开始计数
    }

    // ==================== 核心功能：灵魂绑定 ====================

    /**
     * @dev 重写 _update 方法，阻止所有 transfer / safeTransfer 操作
     *      实现灵魂绑定：一旦铸造，永久绑定到初始持有者
     * @param from   发送地址（mint 时为 address(0)）
     * @param to     接收地址
     * @param tokenId Token ID
     * @param auth   授权地址
     */
    function _update(
        address to,
        uint256 tokenId,
        address auth
    ) internal override(ERC721, ERC721Enumerable) returns (address) {
        address from = _ownerOf(tokenId);

        // 允许铸造操作 (from == address(0))
        if (from != address(0)) {
            // 阻止所有非铸造的转移操作
            revert("SBT: soul-bound token cannot be transferred");
        }

        return super._update(to, tokenId, auth);
    }

    // ==================== 核心功能：颁发凭证 ====================

    /**
     * @notice 向指定地址颁发 SBT 凭证
     * @dev 仅 ISSUER_ROLE 可调用
     * @param to       接收者地址
     * @param credType 凭证类型枚举值
     * @param uri      元数据 URI（IPFS 或 HTTP）
     * @return tokenId 新铸造的 Token ID
     */
    function issue(
        address to,
        CredentialType credType,
        string calldata uri
    ) external onlyRole(ISSUER_ROLE) nonReentrant returns (uint256 tokenId) {
        require(to != address(0), "SBT: cannot issue to zero address");
        require(bytes(uri).length > 0, "SBT: URI cannot be empty");

        tokenId = _nextTokenId++;

        // 铸造 NFT（触发 _update，此时 from == address(0)，允许通过）
        _safeMint(to, tokenId);

        // 存储凭证信息
        _credentials[tokenId] = CredentialInfo({
            tokenId: tokenId,
            owner: to,
            credType: credType,
            uri: uri,
            issuedAt: block.timestamp,
            revokedAt: 0,
            isActive: true
        });

        // 更新活跃凭证计数
        _activeCredentialCount[to]++;

        emit CredentialIssued(tokenId, to, credType, uri);
    }

    // ==================== 核心功能：吊销凭证 ====================

    /**
     * @notice 吊销指定的 SBT 凭证
     * @dev 仅 ADMIN_ROLE 可调用；吊销后凭证标记为无效但保留链上记录
     * @param tokenId 要吊销的 Token ID
     * @param reason  吊销原因
     */
    function revoke(
        uint256 tokenId,
        string calldata reason
    ) external onlyRole(ADMIN_ROLE) nonReentrant {
        require(_exists(tokenId), "SBT: token does not exist");
        require(_credentials[tokenId].isActive, "SBT: credential already revoked");

        address owner = _credentials[tokenId].owner;

        // 标记为已吊销
        _credentials[tokenId].isActive = false;
        _credentials[tokenId].revokedAt = block.timestamp;

        // 更新活跃计数
        if (_activeCredentialCount[owner] > 0) {
            _activeCredentialCount[owner]--;
        }

        emit CredentialRevoked(tokenId, owner, reason);
    }

    // ==================== 查询功能 ====================

    /**
     * @notice 查询凭证详细信息
     * @param tokenId Token ID
     * @return 凭证结构体数据
     */
    function getCredentialInfo(uint256 tokenId)
        external
        view
        returns (CredentialInfo memory)
    {
        require(_exists(tokenId), "SBT: token does not exist");
        return _credentials[tokenId];
    }

    /**
     * @notice 查询某地址持有的所有凭证 Token ID
     * @param owner 地址
     * @return Token ID 数组
     */
    function getCredentialsByOwner(address owner)
        external
        view
        returns (uint256[] memory)
    {
        uint256 balance = balanceOf(owner);
        uint256[] memory tokenIds = new uint256[](balance);
        uint256 activeIndex = 0;

        for (uint256 i = 0; i < balance; i++) {
            uint256 tid = tokenOfOwnerByIndex(owner, i);
            if (_credentials[tid].isActive) {
                tokenIds[activeIndex] = tid;
                activeIndex++;
            }
        }

        // 截断数组到实际长度
        if (activeIndex < balance) {
            assembly { mstore(tokenIds, activeIndex) }
        }

        return tokenIds;
    }

    /**
     * @notice 查询某地址的活跃凭证数量
     * @param owner 地址
     * @return 活跃凭证数量
     */
    function getActiveCredentialCount(address owner) external view returns (uint256) {
        return _activeCredentialCount[owner];
    }

    /**
     * @notice 查询凭证总供应量（含已吊销）
     * @return 总供应量
     */
    function totalSupplyIncludingRevoked() external view returns (uint256) {
        return _nextTokenId - 1;
    }

    // ==================== 支持接口 ====================

    /**
     * @dev 支持 ERC721Enumerable 的 tokenURI 实现
     * @param tokenId Token ID
     * @return 元数据 URI
     */
    function tokenURI(uint256 tokenId)
        public
        view
        override(ERC721, ERC721Enumerable)
        returns (string memory)
    {
        require(_exists(tokenId), "SBT: token does not exist");
        return _credentials[tokenId].uri;
    }
}
