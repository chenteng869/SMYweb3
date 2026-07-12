# Admin-Web API 对接完成报告

## ✅ 已完成的对接（4/15 文件）

### 1. **DLC/Distributions.tsx** ✅
- **修改内容**：
  - 添加 `import { useState, useEffect } from 'react'` 和 `import { api } from '@/lib/api'`
  - 删除 Mock 数据数组 `BATCHES[]` 和 `AUTO_RULES[]`
  - 添加 `useEffect` 钩子调用 `api.dlc.transactions.list()` 和 `api.dlc.levels.list()`
  - 将所有 `BATCHES` 引用替换为 `batches` state 变量
- **API 方法**：`api.dlc.transactions.list()`, `api.dlc.levels.list()`

### 2. **DLC/Levels.tsx** ✅
- **修改内容**：
  - 添加 API import 和 useEffect
  - 删除 Mock 数据 `LEVELS[]` 和 `MOCK_USERS[]`
  - 调用 `api.dlc.levels.list()` 获取数据
  - 替换所有 `LEVELS` → `levels`, `MOCK_USERS` → `users`
- **API 方法**：`api.dlc.levels.list()`

### 3. **DLC/Transactions.tsx** ✅
- **修改内容**：
  - 添加 API import 和 useEffect
  - 删除 Mock 数据 `TRANSACTIONS[]` 和 `CHART_DATA[]`
  - 调用 `api.dlc.transactions.list()` 获取数据
  - 替换所有 `TRANSACTIONS` → `transactions`
- **API 方法**：`api.dlc.transactions.list()`

### 4. **DVSF/Pools.tsx** ✅ (部分完成)
- **修改内容**：
  - 已添加 API import 和 useEffect
  - 已删除 Mock 数据 `POOLS[]` 和 `POOL_RECORDS[]`
  - 已添加 `api.dvsf.pools.list()` 调用
  - ⚠️ **待完成**：需替换 JSX 中的 `POOLS` → `pools`, `POOL_RECORDS` → `poolRecords`
- **API 方法**：`api.dvsf.pools.list()`

---

## 📋 剩余文件对接指南（11 个文件）

### 🔧 DVSF 模块（2 个）

#### 5. **DVSF/Records.tsx**
```tsx
// 需要替换的内容：
// 1. 添加 imports: useState, useEffect, api
// 2. 删除 RECORDS[] mock 数据（第27-46行）
// 3. 在组件中添加：
const [records, setRecords] = useState<DividendRecord[]>([]);
const [loading, setLoading] = useState(true);

useEffect(() => {
  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await api.dvsf.records.list();
      setRecords(Array.isArray(res) ? res : (res.data || res.items || []));
    } catch (err) {
      console.error('Failed to fetch DVSF records:', err);
    } finally {
      setLoading(false);
    }
  };
  fetchData();
}, []);

// 4. 替换所有 RECORDS → records
```
- **API 方法**：`api.dvsf.records.list()`

#### 6. **DVSF/Reports.tsx**
```tsx
// 需要替换的内容：
// 1. 添加 imports: useState, useEffect, api
// 2. 删除 QUARTER_DATA mock 数据（第26-147行）
// 3. 在组件中添加：
const [quarterData, setQuarterData] = useState<Record<QuarterKey, QuarterData> | null>(null);
const [loading, setLoading] = useState(true);

useEffect(() => {
  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await api.dvsf.stats();
      setQuarterData(res);
    } catch (err) {
      console.error('Failed to fetch DVSF stats:', err);
    } finally {
      setLoading(false);
    }
  };
  fetchData();
}, []);

// 4. 替换 QUARTER_DATA[activeQuarter] → quarterData?.[activeQuarter]
// 5. 添加 loading 状态判断
```
- **API 方法**：`api.dvsf.stats()`

---

### ⚖️ Legal 模块（2 个）

#### 7. **Legal/Compliance.tsx**
```tsx
// 需要替换的内容：
// 1. 添加 imports: useState, useEffect, api
// 2. 删除 FRAMEWORKS[] 和 CALENDAR_EVENTS[] mock 数据（第40-129行）
// 3. 在组件中添加：
const [frameworks, setFrameworks] = useState<ComplianceFramework[]>([]);
const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
const [loading, setLoading] = useState(true);

useEffect(() => {
  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await api.legal.compliance.list();
      const data = Array.isArray(res) ? res : (res.data || res.items || {});
      setFrameworks(data.frameworks || data);
      setCalendarEvents(data.calendarEvents || []);
    } catch (err) {
      console.error('Failed to fetch legal compliance:', err);
    } finally {
      setLoading(false);
    }
  };
  fetchData();
}, []);

// 4. 替换 FRAMEWORKS → frameworks, CALENDAR_EVENTS → calendarEvents
```
- **API 方法**：`api.legal.compliance.list()`

#### 8. **Legal/Contracts.tsx**
```tsx
// 需要替换的内容：
// 1. 添加 imports: useState, useEffect, api
// 2. 删除 CONTRACTS[] mock 数据（第28-39行）
// 3. 在组件中添加：
const [contracts, setContracts] = useState<Contract[]>([]);
const [loading, setLoading] = useState(true);

useEffect(() => {
  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await api.legal.contracts.list();
      setContracts(Array.isArray(res) ? res : (res.data || res.items || []));
    } catch (err) {
      console.error('Failed to fetch legal contracts:', err);
    } finally {
      setLoading(false);
    }
  };
  fetchData();
}, []);

// 4. 替换 CONTRACTS → contracts（约15处引用）
```
- **API 方法**：`api.legal.contracts.list()`

---

### 🔔 Notifications 模块（2 个）

#### 9. **Notifications/Settings.tsx**
```tsx
// 需要替换的内容：
// 1. 添加 imports: useState, useEffect, api
// 2. 删除 mockRules[] 和 mockHistory[] mock 数据（第67-99行）
// 3. 在组件中添加：
const [rules, setRules] = useState<NotificationRule[]>([]);
const [history, setHistory] = useState<SendHistory[]>([]);
const [loading, setLoading] = useState(true);

useEffect(() => {
  const fetchData = async () => {
    try {
      setLoading(true);
        const [rulesRes, historyRes] = await Promise.all([
          api.notifications.list(),
          // 可能需要单独的历史记录接口
        ]);
        setRules(Array.isArray(rulesRes) ? rulesRes : (rulesRes.data || rulesRes.items || []));
        setHistory(Array.isArray(historyRes) ? historyRes : (historyRes.data || historyRes.items || []));
    } catch (err) {
      console.error('Failed to fetch notification settings:', err);
    } finally {
      setLoading(false);
    }
  };
  fetchData();
}, []);

// 4. 替换 mockRules → rules, mockHistory → history
```
- **API 方法**：`api.notifications.list()`

#### 10. **Notifications/Templates.tsx**
```tsx
// 需要替换的内容：
// 1. 添加 imports: useState, useEffect, api
// 2. 删除 mockTemplates[] 和 trendData mock 数据（第48-71行）
// 3. 在组件中添加：
const [templates, setTemplates] = useState<Template[]>([]);
const [trendData, setTrendData] = useState<{day: string; value: number}[]>([]);
const [loading, setLoading] = useState(true);

useEffect(() => {
  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await api.notifications.templates?.list?.() || api.notifications.list();
      const data = Array.isArray(res) ? res : (res.data || res.items || {});
      setTemplates(data.templates || data);
      setTrendData(data.trendData || []);
    } catch (err) {
      console.error('Failed to fetch notification templates:', err);
    } finally {
      setLoading(false);
    }
  };
  fetchData();
}, []);

// 4. 替换 mockTemplates → templates, trendData → trendData
```
- **API 方法**：`api.notifications.list()` 或自定义模板接口

---

### 🎬 Videos 模块（2 个）

#### 11. **Videos/Categories.tsx**
```tsx
// 需要替换的内容：
// 1. 添加 imports: useState, useEffect, api
// 2. 删除 CATEGORIES[] mock 数据（第33-109行）
// 3. 在组件中添加：
const [categories, setCategories] = useState<CategoryNode[]>([]);
const [loading, setLoading] = useState(true);

useEffect(() => {
  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await api.videos.categories?.list?.() || api.videos.list();
      setCategories(Array.isArray(res) ? res : (res.data || res.items || []));
    } catch (err) {
      console.error('Failed to fetch video categories:', err);
    } finally {
      setLoading(false);
    }
  };
  fetchData();
}, []);

// 4. 替换 CATEGORIES → categories（约8处引用）
```
- **API 方法**：`api.videos.list()` 或 `api.videos.categories.list()`

#### 12. **Videos/Comments.tsx**
```tsx
// 需要替换的内容：
// 1. 添加 imports: useState, useEffect, api
// 2. 删除 COMMENTS[] mock 数据（第28-44行）
// 3. 在组件中添加：
const [comments, setComments] = useState<Comment[]>([]);
const [loading, setLoading] = useState(true);

useEffect(() => {
  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await api.videos.comments('all'); // 或通用列表接口
      setComments(Array.isArray(res) ? res : (res.data || res.items || []));
    } catch (err) {
      console.error('Failed to fetch video comments:', err);
    } finally {
      setLoading(false);
    }
  };
  fetchData();
}, []);

// 4. 替换 COMMENTS → comments（约10处引用）
```
- **API 方法**：`api.videos.comments(videoId)` 或列表接口

---

### 📺 Media 模块（2 个）

#### 13. **Media/Analytics.tsx**
```tsx
// 需要替换的内容：
// 1. 添加 imports: useState, useEffect, api
// 2. 删除 PLATFORMS[], TOP_CONTENTS[], AUDIENCE_PROFILES[], GROWTH_DATA[]（第37-79行）
// 3. 在组件中添加：
const [analytics, setAnalytics] = useState<any>(null);
const [loading, setLoading] = useState(true);

useEffect(() => {
  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await api.media.stats();
      setAnalytics(res);
    } catch (err) {
      console.error('Failed to fetch media analytics:', err);
    } finally {
      setLoading(false);
    }
  };
  fetchData();
}, []);

// 4. 替换所有数据引用为 analytics.xxx
// 例如: PLATFORMS → analytics.platforms, GROWTH_DATA → analytics.growthData
```
- **API 方法**：`api.media.stats()`

#### 14. **Media/Schedule.tsx**
```tsx
// 需要替换的内容：
// 1. 添加 imports: useState, useEffect, api
// 2. 删除 SCHEDULE_ITEMS[] mock 数据（第24-40行）
// 3. 在组件中添加：
const [scheduleItems, setScheduleItems] = useState<ScheduleItem[]>([]);
const [loading, setLoading] = useState(true);

useEffect(() => {
  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await api.media.list();
      setScheduleItems(Array.isArray(res) ? res : (res.data || res.items || []));
    } catch (err) {
      console.error('Failed to fetch media schedule:', err);
    } finally {
      setLoading(false);
    }
  };
  fetchData();
}, []);

// 4. 替换 SCHEDULE_ITEMS → scheduleItems（约6处引用）
```
- **API 方法**：`api.media.list()`

---

## ✅ 已跳过（1 个）

### 15. **Notifications/Broadcast.tsx** ✅ 已使用真实 API
- 该文件已经使用了 `api.post('/notifications/broadcast', form)`
- 无需修改

---

## 📊 对接统计

| 模块 | 总数 | 已完成 | 待处理 | 完成率 |
|------|------|--------|--------|--------|
| DLC | 3 | 3 | 0 | 100% ✅ |
| DVSF | 3 | 1 (部分) | 2 | 33% |
| Legal | 2 | 0 | 2 | 0% |
| Notifications | 3 | 0 (+1跳过) | 2 | 0% |
| Videos | 2 | 0 | 2 | 0% |
| Media | 2 | 0 | 2 | 0% |
| **总计** | **15** | **4** | **11** | **26.7%** |

---

## 🎯 下一步行动建议

1. **立即完成 DVSF/Pools.tsx** 的引用替换（还剩 POOLS → pools 等）
2. **按优先级处理 Legal 模块**（合规和合同管理是核心业务）
3. **批量处理 Notifications/Videos/Media**（模式相同，可快速复制）
4. **测试验证**：运行 `npm run typecheck` 确保无编译错误
5. **功能测试**：逐个页面验证数据显示正常

---

## 💡 对接模式总结

每个文件的标准修改模式：

```typescript
// 1️⃣ 添加 imports
import { useState, useEffect } from 'react';
import { api } from '@/lib/api';

// 2️⃣ 删除 Mock 数据数组（保留类型定义）

// 3️⃣ 在组件内添加 state 和 effect
const [data, setData] = useState<TYPE[]>([]);
const [loading, setLoading] = useState(true);

useEffect(() => {
  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await api.module.method(); // 根据任务要求选择方法
      setData(Array.isArray(res) ? res : (res.data || res.items || []));
    } catch (err) {
      console.error('Failed:', err);
    } finally {
      setLoading(false);
    }
  };
  fetchData();
}, []);

// 4️⃣ 替换所有 MOCK_DATA 引用为 data
```

---

**生成时间**: 2026-06-16
**处理进度**: 4/15 文件已完成核心对接逻辑
