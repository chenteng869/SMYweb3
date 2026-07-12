import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bot,
  Send,
  Coins,
  BarChart3,
  MessageSquare,
  FileText,
  Code2,
  MoreHorizontal,
  RefreshCw,
  ChevronDown,
  Sparkles,
  User,
  Clock,
  AlertCircle,
  ShoppingBag,
  CreditCard,
  Plus,
  Zap,
} from 'lucide-react';

/* ─── API stub ─── */
const api = {
  ai: {
    balance: () =>
      Promise.resolve({ balance: 12580, usedToday: 3200, limitDaily: 10000 }),
    usageDays: () =>
      Promise.resolve([
        { date: '06-11', tokens: 1200 },
        { date: '06-12', tokens: 2100 },
        { date: '06-13', tokens: 980 },
        { date: '06-14', tokens: 1750 },
        { date: '06-15', tokens: 2300 },
        { date: '06-16', tokens: 1450 },
        { date: '06-17', tokens: 2800 },
      ]),
    usageBreakdown: () =>
      Promise.resolve([
        { feature: 'AI 对话', percentage: 45, color: '#3B82F6' },
        { feature: '文档生成', percentage: 25, color: '#8B5CF6' },
        { feature: '代码助手', percentage: 20, color: '#10B981' },
        { feature: '其他', percentage: 10, color: '#F59E0B' },
      ]),
    chatHistory: () => Promise.resolve(null),
    sendMessage: (_msg: string) => Promise.resolve({ reply: '这是模拟回复。' }),
  },
};

type TabKey = 'chat' | 'tokens';

interface ChatMessage {
  id: string;
  role: 'user' | 'ai';
  content: string;
  timestamp: string;
  model?: string;
}

interface UsageDay {
  date: string;
  tokens: number;
}

interface BreakdownItem {
  feature: string;
  percentage: number;
  color: string;
}

const MODEL_OPTIONS = [
  { id: 'gpt-4o', label: 'GPT-4o', desc: 'OpenAI 最新旗舰模型' },
  { id: 'claude', label: 'Claude 3.5 Sonnet', desc: 'Anthropic 高性能模型' },
  { id: 'deepseek', label: 'DeepSeek-V3', desc: '国产高性能大模型' },
  { id: 'local', label: '本地模型', desc: '隐私优先，离线可用' },
];

const MOCK_MESSAGES: ChatMessage[] = [
  {
    id: 'm1',
    role: 'ai',
    content:
      '您好！我是您的 AI 助手，可以帮您处理跨境业务咨询、文档生成、代码编写等任务。请问有什么可以帮您的？',
    timestamp: '09:00',
    model: 'GPT-4o',
  },
  {
    id: 'm2',
    role: 'user',
    content: '帮我分析一下最近东南亚市场的跨境电商趋势。',
    timestamp: '09:02',
  },
  {
    id: 'm3',
    role: 'ai',
    content:
      '根据最新数据，东南亚跨境电商呈现以下趋势：\n\n1. **印尼市场**持续领跑，GMV 年增长超 35%\n2. **社交电商**（TikTok Shop、Shopee Live）占比提升至 28%\n3. **本地化支付**（GCash、Dana、OVO）渗透率突破 65%\n4. **美妆个护**和**3C数码**仍是核心品类\n\n建议您重点关注印尼和越南市场，这两个地区的消费者购买力增长最快。需要我为您生成详细的市场分析报告吗？',
    timestamp: '09:03',
    model: 'GPT-4o',
  },
  {
    id: 'm4',
    role: 'user',
    content: '好的，帮我生成一份报告，重点分析泰国市场的机会。',
    timestamp: '09:05',
  },
  {
    id: 'm5',
    role: 'ai',
    content:
      '正在为您生成《2026年泰国跨境电商市场机会分析报告》... 报告将涵盖市场规模、消费习惯、热门品类、竞争格局及进入策略。预计生成时间约 30 秒，请稍候。\n\n报告生成完成后会自动保存到您的文档中心，届时您可以下载查看。',
    timestamp: '09:06',
    model: 'GPT-4o',
  },
  {
    id: 'm6',
    role: 'user',
    content: '另外，我的 Token 用量还剩多少？',
    timestamp: '09:08',
  },
];

export default function AiAssistant() {
  const [activeTab, setActiveTab] = useState<TabKey>('chat');
  const [messages, setMessages] = useState<ChatMessage[]>(MOCK_MESSAGES);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [balance, setBalance] = useState<number | null>(null);
  const [usedToday, setUsedToday] = useState<number | null>(null);
  const [limitDaily, setLimitDaily] = useState<number | null>(null);
  const [usageDays, setUsageDays] = useState<UsageDay[] | null>(null);
  const [breakdown, setBreakdown] = useState<BreakdownItem[] | null>(null);
  const [selectedModel, setSelectedModel] = useState(MODEL_OPTIONS[0]);
  const [showModelPicker, setShowModelPicker] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.ai.balance().then((data) => {
      setBalance(data.balance);
      setUsedToday(data.usedToday);
      setLimitDaily(data.limitDaily);
    });
    api.ai.usageDays().then(setUsageDays);
    api.ai.usageBreakdown().then(setBreakdown);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!inputValue.trim() || isLoading) return;
    const userMsg: ChatMessage = {
      id: `m_${Date.now()}`,
      role: 'user',
      content: inputValue.trim(),
      timestamp: new Date().toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInputValue('');
    setIsLoading(true);

    try {
      await api.ai.sendMessage(userMsg.content);
      const aiMsg: ChatMessage = {
        id: `m_${Date.now()}_ai`,
        role: 'ai',
        content:
          '感谢您的提问！我正在分析您的需求并准备回复。在实际环境中，这里会显示 AI 模型的真实响应结果。',
        timestamp: new Date().toLocaleTimeString('zh-CN', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        model: selectedModel.label,
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch {
      // keep user message even on error
    } finally {
      setIsLoading(false);
    }
  };

  const tokenBalance = balance ?? 12580;
  const todayUsed = usedToday ?? 3200;
  const dailyLimit = limitDaily ?? 10000;
  const daysData = usageDays ?? [
    { date: '06-11', tokens: 1200 },
    { date: '06-12', tokens: 2100 },
    { date: '06-13', tokens: 980 },
    { date: '06-14', tokens: 1750 },
    { date: '06-15', tokens: 2300 },
    { date: '06-16', tokens: 1450 },
    { date: '06-17', tokens: 2800 },
  ];
  const breakdownData = breakdown ?? [
    { feature: 'AI 对话', percentage: 45, color: '#3B82F6' },
    { feature: '文档生成', percentage: 25, color: '#8B5CF6' },
    { feature: '代码助手', percentage: 20, color: '#10B981' },
    { feature: '其他', percentage: 10, color: '#F59E0B' },
  ];
  const maxTokens = Math.max(...daysData.map((d) => d.tokens));

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <div className="bg-gradient-to-r from-violet-50 to-blue-50/60 border-b border-gray-100">
        <div className="max-w-5xl mx-auto px-6 py-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-violet-100 flex items-center justify-center">
              <Bot size={22} className="text-violet-600" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">AI 助手</h1>
              <p className="text-sm text-gray-500">智能对话 · 文档生成 · 代码辅助</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-6 py-6">
        {/* Tab Switcher */}
        <div className="flex gap-1 p-1 bg-gray-100 rounded-xl w-fit mb-6">
          {([
            { key: 'chat' as TabKey, label: 'AI 对话', icon: MessageSquare },
            { key: 'tokens' as TabKey, label: 'Token 用量', icon: Coins },
          ]).map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`relative flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                activeTab === tab.key
                  ? 'text-white'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {activeTab === tab.key && (
                <motion.div
                  layoutId="aiTabBg"
                  className="absolute inset-0 bg-[#3B82F6] rounded-lg"
                  transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                />
              )}
              <tab.icon size={16} className="relative z-10" />
              <span className="relative z-10">{tab.label}</span>
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          {/* ═══ TAB 1: CHAT ═══ */}
          {activeTab === 'chat' && (
            <motion.div
              key="chat"
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 12 }}
              transition={{ duration: 0.25 }}
              className="space-y-4"
            >
              {/* Model Selector */}
              <div className="flex items-center justify-between">
                <div className="relative">
                  <button
                    onClick={() => setShowModelPicker(!showModelPicker)}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-200 bg-white hover:border-gray-300 transition-colors text-sm"
                  >
                    <Sparkles size={14} className="text-violet-500" />
                    <span className="font-medium text-gray-700">{selectedModel.label}</span>
                    <ChevronDown
                      size={14}
                      className={`text-gray-400 transition-transform ${
                        showModelPicker ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence>
                    {showModelPicker && (
                      <motion.div
                        initial={{ opacity: 0, y: -4, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -4, scale: 0.96 }}
                        transition={{ duration: 0.15 }}
                        className="absolute top-full left-0 mt-2 w-64 bg-white rounded-xl border border-gray-200 shadow-lg z-20 overflow-hidden"
                      >
                        {MODEL_OPTIONS.map((model) => (
                          <button
                            key={model.id}
                            onClick={() => {
                              setSelectedModel(model);
                              setShowModelPicker(false);
                            }}
                            className={`w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors ${
                              selectedModel.id === model.id ? 'bg-violet-50' : ''
                            }`}
                          >
                            <p className="text-sm font-medium text-gray-900">
                              {model.label}
                            </p>
                            <p className="text-xs text-gray-400 mt-0.5">
                              {model.desc}
                            </p>
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
                <div className="flex items-center gap-2 text-xs text-gray-400">
                  <Zap size={12} className="text-amber-500" />
                  <span>
                    剩余 {tokenBalance.toLocaleString()} Tokens
                  </span>
                </div>
              </div>

              {/* Messages Area */}
              <div className="border border-gray-200 rounded-2xl bg-gray-50/50 overflow-hidden">
                <div className="h-[480px] overflow-y-auto p-5 space-y-4">
                  {messages.length === 0 ? (
                    /* Welcome State */
                    <div className="h-full flex flex-col items-center justify-center text-center">
                      <motion.div
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: 'spring', damping: 15 }}
                        className="w-20 h-20 rounded-2xl bg-gradient-to-br from-violet-100 to-blue-100 flex items-center justify-center mb-4"
                      >
                        <Bot size={36} className="text-violet-500" />
                      </motion.div>
                      <h3 className="text-lg font-semibold text-gray-900 mb-1">
                        开始新对话
                      </h3>
                      <p className="text-sm text-gray-500 max-w-[320px]">
                        我是您的 AI 助手，可以帮您处理业务分析、文档撰写、代码开发等任务。
                      </p>
                      <div className="flex flex-wrap justify-center gap-2 mt-4">
                        {[
                          '分析市场趋势',
                          '生成商业计划书',
                          '审查合同条款',
                          '编写代码片段',
                        ].map((suggestion) => (
                          <button
                            key={suggestion}
                            onClick={() => setInputValue(suggestion)}
                            className="px-3 py-1.5 rounded-lg bg-white border border-gray-200 text-xs text-gray-600 hover:border-[#3B82F6] hover:text-[#3B82F6] transition-colors"
                          >
                            {suggestion}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    messages.map((msg) => (
                      <motion.div
                        key={msg.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[75%] rounded-2xl px-4 py-3 ${
                            msg.role === 'user'
                              ? 'bg-[#3B82F6] text-white rounded-br-md'
                              : 'bg-white border border-gray-200 text-gray-800 shadow-sm rounded-bl-md'
                          }`}
                        >
                          {msg.role === 'ai' && msg.model && (
                            <div className="flex items-center gap-1.5 mb-1.5">
                              <Sparkles size={10} className="text-violet-400" />
                              <span className="text-[10px] text-violet-400 font-medium">
                                {msg.model}
                              </span>
                            </div>
                          )}
                          <p className="text-sm leading-relaxed whitespace-pre-wrap">
                            {msg.content}
                          </p>
                          <p
                            className={`text-[10px] mt-1.5 ${
                              msg.role === 'user' ? 'text-blue-200' : 'text-gray-400'
                            }`}
                          >
                            {msg.timestamp}
                          </p>
                        </div>
                      </motion.div>
                    ))
                  )}
                  {isLoading && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex justify-start"
                    >
                      <div className="bg-white border border-gray-200 rounded-2xl rounded-bl-md px-4 py-3 shadow-sm">
                        <div className="flex items-center gap-1.5">
                          {[0, 1, 2].map((i) => (
                            <motion.div
                              key={i}
                              className="w-2 h-2 rounded-full bg-[#3B82F6]"
                              animate={{ opacity: [0.3, 1, 0.3] }}
                              transition={{
                                duration: 1,
                                repeat: Infinity,
                                delay: i * 0.2,
                              }}
                            />
                          ))}
                          <span className="text-xs text-gray-400 ml-1">
                            AI 正在思考...
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Input Area */}
                <div className="border-t border-gray-200 bg-white p-4">
                  <div className="flex items-end gap-3">
                    <textarea
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleSend();
                        }
                      }}
                      placeholder="输入您的问题..."
                      rows={1}
                      className="flex-1 resize-none rounded-xl border border-gray-200 px-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-[#3B82F6] focus:ring-1 focus:ring-[#3B82F6]/20 transition-colors"
                    />
                    <motion.button
                      whileHover={{ scale: 1.04 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={handleSend}
                      disabled={!inputValue.trim() || isLoading}
                      className="shrink-0 w-11 h-11 rounded-xl bg-[#3B82F6] text-white flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#2563EB] transition-colors"
                    >
                      <Send size={18} />
                    </motion.button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* ═══ TAB 2: TOKEN USAGE ═══ */}
          {activeTab === 'tokens' && (
            <motion.div
              key="tokens"
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.25 }}
              className="space-y-6"
            >
              {/* Balance Card */}
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-2xl bg-gradient-to-br from-violet-500 to-blue-600 p-8 text-white relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/4" />
                <div className="absolute bottom-0 left-0 w-48 h-48 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/4" />

                <div className="relative">
                  <div className="flex items-center gap-2 mb-2">
                    <Coins size={18} />
                    <span className="text-sm text-white/80 font-medium">
                      Token 余额
                    </span>
                  </div>
                  <p className="text-5xl font-black tracking-tight">
                    {tokenBalance.toLocaleString()}
                  </p>
                  <p className="text-sm text-white/70 mt-1">Tokens</p>

                  <div className="mt-6 grid grid-cols-2 gap-4">
                    <div className="bg-white/10 rounded-xl p-3 backdrop-blur-sm">
                      <p className="text-xs text-white/60">今日已用</p>
                      <p className="text-lg font-bold">{todayUsed.toLocaleString()}</p>
                    </div>
                    <div className="bg-white/10 rounded-xl p-3 backdrop-blur-sm">
                      <p className="text-xs text-white/60">每日限额</p>
                      <p className="text-lg font-bold">{dailyLimit.toLocaleString()}</p>
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* Rate Limit Info */}
              <div className="flex flex-wrap items-center gap-4 rounded-xl bg-amber-50 border border-amber-200/60 px-4 py-3">
                <AlertCircle size={16} className="text-amber-600 shrink-0" />
                <span className="text-sm text-amber-800">
                  <strong>速率限制：</strong>每分钟 30 次 | 每日{' '}
                  {dailyLimit.toLocaleString()} 次
                </span>
              </div>

              {/* Daily Usage Chart (CSS bar chart) */}
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="rounded-2xl border border-gray-200 bg-white p-6"
              >
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-2">
                    <BarChart3 size={18} className="text-[#3B82F6]" />
                    <h3 className="text-base font-bold text-gray-900">
                      近 7 日用量趋势
                    </h3>
                  </div>
                  <button className="text-xs text-[#3B82F6] hover:underline flex items-center gap-1">
                    <RefreshCw size={12} /> 刷新
                  </button>
                </div>

                <div className="flex items-end gap-2 h-44">
                  {daysData.map((day, i) => {
                    const heightPct = maxTokens > 0 ? (day.tokens / maxTokens) * 100 : 0;
                    const isLast = i === daysData.length - 1;
                    return (
                      <div
                        key={day.date}
                        className="flex-1 flex flex-col items-center gap-2"
                      >
                        <span className="text-[10px] text-gray-500 font-medium">
                          {day.tokens > 1000 ? `${(day.tokens / 1000).toFixed(1)}k` : day.tokens}
                        </span>
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${heightPct}%` }}
                          transition={{ delay: 0.1 + i * 0.06, duration: 0.5 }}
                          className={`w-full rounded-t-lg min-h-[8px] ${
                            isLast
                              ? 'bg-gradient-to-t from-[#3B82F6] to-[#60A5FA]'
                              : 'bg-gray-200 hover:bg-gray-300 transition-colors cursor-pointer'
                          }`}
                        />
                        <span
                          className={`text-[10px] font-medium ${
                            isLast ? 'text-[#3B82F6]' : 'text-gray-400'
                          }`}
                        >
                          {day.date}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </motion.div>

              {/* Usage Breakdown */}
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="rounded-2xl border border-gray-200 bg-white p-6"
              >
                <div className="flex items-center gap-2 mb-5">
                  <PieChartIcon size={18} className="text-violet-500" />
                  <h3 className="text-base font-bold text-gray-900">
                    用量分布
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {breakdownData.map((item) => (
                    <div key={item.feature}>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-sm text-gray-700">
                          {item.feature}
                        </span>
                        <span className="text-sm font-bold text-gray-900">
                          {item.percentage}%
                        </span>
                      </div>
                      <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
                        <motion.div
                          className="h-full rounded-full"
                          style={{ backgroundColor: item.color }}
                          initial={{ width: 0 }}
                          animate={{ width: `${item.percentage}%` }}
                          transition={{ delay: 0.3, duration: 0.6 }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>

              {/* Top-up Button */}
              <motion.button
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                className="w-full rounded-xl bg-[#3B82F6] text-white py-3.5 font-medium flex items-center justify-center gap-2 hover:bg-[#2563EB] transition-colors shadow-sm"
              >
                <Plus size={18} />
                充值 Tokens
              </motion.button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* Simple pie-like icon for breakdown section header */
function PieChartIcon(props: { size?: number; className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={props.size ?? 18}
      height={props.size ?? 18}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={props.className}
    >
      <path d="M21.21 15.89A10 10 0 1 1 8 2.83" />
      <path d="M22 12A10 10 0 0 0 12 2v10z" />
    </svg>
  );
}
