import { HardhatUserConfig } from 'hardhat';
import '@nomicfoundation/hardhat-toolbox';

/**
 * Hardhat 配置文件
 *
 * 配置 Polygon Mainnet / Amoy Testnet / BSC Mainnet RPC
 * 以及智能合约编译和部署相关设置
 */

const config: HardhatUserConfig = {
  solidity: {
    version: '0.8.20',
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
      viaIR: true, // 启用 Intermediate Representation 优化
    },
  },

  networks: {
    // ========== Polygon Mainnet ==========
    polygon: {
      url: process.env.POLYGON_RPC_URL || '',
      accounts: process.env.DEPLOYER_PRIVATE_KEY ? [process.env.DEPLOYER_PRIVATE_KEY] : [],
      chainId: 137,
    },

    // ========== Polygon Amoy Testnet ==========
    polygonAmoy: {
      url: process.env.POLYGON_AMOY_RPC_URL || 'https://rpc-amoy.polygon.tech',
      accounts: process.env.DEPLOYER_PRIVATE_KEY ? [process.env.DEPLOYER_PRIVATE_KEY] : [],
      chainId: 80002,
    },

    // ========== BNB Chain (BSC) Mainnet ==========
    bsc: {
      url: process.env.BSC_RPC_URL || '',
      accounts: process.env.DEPLOYER_PRIVATE_KEY ? [process.env.DEPLOYER_PRIVATE_KEY] : [],
      chainId: 56,
    },

    // ========== BSC Testnet ==========
    bscTestnet: {
      url: process.env.BSC_TESTNET_RPC_URL || 'https://data-seed-prebsc-1-s1.binance.org:8545',
      accounts: process.env.DEPLOYER_PRIVATE_KEY ? [process.env.DEPLOYER_PRIVATE_KEY] : [],
      chainId: 97,
    },

    // ========== 本地开发网络 (Hardhat Node) ==========
    hardhat: {
      chainId: 31337,
    },
  },

  etherscan: {
    apiKey: {
      polygon: process.env.POLYGONSCAN_API_KEY || '',
      polygonAmoy: process.env.POLYGONSCAN_API_KEY || '',
      bsc: process.env.BSCSCAN_API_KEY || '',
      bscTestnet: process.env.BSCSCAN_API_KEY || '',
    },
  },

  paths: {
    sources: './contracts',
    tests: './test',
    cache: './cache',
    artifacts: './artifacts',
  },

  mocha: {
    timeout: 100000, // 合约测试超时时间（毫秒），区块链交互可能较慢
  },
};

export default config;
