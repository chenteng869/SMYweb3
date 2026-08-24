/**
 * @smyweb3/contracts
 *
 * 跨端 feature 真理表 + 共享数据模型
 * - admin-web / h5-app / client-web 三端共享
 * - 真理表是路由 + 业务域映射的单一真相源
 * - 不引入新运行时依赖（仅 TS 类型 + 一份 JSON 数据）
 */

export * from './features';
export * from './schemas';
export * from './menuMapping';
