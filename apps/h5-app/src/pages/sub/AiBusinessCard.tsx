import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Share2,
  QrCode,
  Edit3,
  Download,
  Sparkles,
  Search,
  Shield,
  X,
  ChevronRight,
  User,
  Building2,
  Mail,
  Phone,
  Star,
  Users,
  Zap,
  Copy,
  Smartphone,
  Globe,
  Palette,
  FileText,
  Wand2,
  MessageSquare,
  RefreshCw,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useTranslation } from 'react-i18next';
import { h5 } from '@/lib/api';

function cn(...classes: (string | undefined | false | null)[]) {
  return classes.filter(Boolean).join(' ');
}

// ─── Mock Data ────────────────────────────────────────────

interface BizCard {
  id: string;
  name: string;
  title: string;
  company: string;
  industry: string;
  color: string;
  exchangedAt: string;
}

const FALLBACK_MY_CARD = {
  name: '陈董',
  title: '跨境出海顾问',
  company: '太初国际（萨摩亚）有限公司',
  phone: '+852 9123 4567',
  email: 'ceo@taichu.com',
  wechat: 'taichu_ceo',
  stats: { views: 128, favorites: 23, exchanges: 15 },
};

const FALLBACK_CARD_COLLECTION: BizCard[] = [
  {
    id: '1',
    name: '李明',
    title: '物流总监',
    company: '亚太速运',
    industry: '物流',
    color: '#00D4AA',
    exchangedAt: '2小时前',
  },
  {
    id: '2',
    name: 'Sarah Chen',
    title: '支付产品经理',
    company: 'OceanPay',
    industry: '支付',
    color: '#F6A623',
    exchangedAt: '昨天',
  },
  {
    id: '3',
    name: '王律师',
    title: '合规顾问',
    company: '跨境法务所',
    industry: '法务',
    color: '#CE1126',
    exchangedAt: '3天前',
  },
  {
    id: '4',
    name: 'Alex Zhang',
    title: 'AI技术总监',
    company: 'OpenClaw AI',
    industry: 'AI',
    color: '#60A5FA',
    exchangedAt: '1周前',
  },
  {
    id: '5',
    name: '赵税官',
    title: '税务合伙人',
    company: 'TaxMax',
    industry: '税务',
    color: '#A78BFA',
    exchangedAt: '2周前',
  },
  {
    id: '6',
    name: 'Emma Liu',
    title: '广告优化师',
    company: 'AdScale',
    industry: '广告',
    color: '#34D399',
    exchangedAt: '1月前',
  },
];

const INDUSTRIES = ['all', 'logistics', 'payment', 'legal', 'ai', 'tax', 'advertising'] as const;

const AI_STYLES = [
  { id: 'tech', labelKey: 'card.styleTech', descKey: 'card.styleTechDesc' },
  { id: 'minimal', labelKey: 'card.styleMinimal', descKey: 'card.styleMinimalDesc' },
  { id: 'fresh', labelKey: 'card.styleFresh', descKey: 'card.styleFreshDesc' },
  { id: 'luxury', labelKey: 'card.styleLuxury', descKey: 'card.styleLuxuryDesc' },
];

// ─── Component ────────────────────────────────────────────

export default function AiBusinessCard() {
  usePageTitle(undefined, '/ai-business-card');
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIndustry, setSelectedIndustry] = useState<string>('all');
  const [showQrModal, setShowQrModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [aiForm, setAiForm] = useState({
    name: '',
    title: '',
    company: '',
    industry: '',
    skills: '',
  });
  const [aiStyle, setAiStyle] = useState('tech');
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiResult, setAiResult] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiCardData, setAiCardData] = useState<{
    slogan: string;
    bio: string;
    skills: string[];
    achievements: string[];
  } | null>(null);
  const [copied, setCopied] = useState(false);

  // API data state
  const [myCardData, setMyCardData] = useState<any>(null);
  const [cardCollectionData, setCardCollectionData] = useState<any[] | null>(null);

  // Load card data from API
  useEffect(() => {
    h5.card.my()
      .then((data: any) => setMyCardData(data))
      .catch(() => setMyCardData(null));

    h5.card.collection()
      .then((data: any) => {
        const rows = Array.isArray(data) ? data : data?.data;
        setCardCollectionData(Array.isArray(rows) ? rows : []);
      })
      .catch(() => setCardCollectionData([]));
  }, []);

  // Use API data or fallback to mock data
  const myCard = myCardData || FALLBACK_MY_CARD;
  const cardCollection = cardCollectionData ?? [];

  // i18n mapped constants
  const tabs = useMemo(() => [
    t('card.tabMy', '我的名片'),
    t('card.tabCollection', '名片夹'),
    t('card.tabAiGen', 'AI生成'),
  ], [t]);

  const industries = useMemo(() =>
    INDUSTRIES.map(key => ({
      key,
      label: t(`card.industry${key.charAt(0).toUpperCase() + key.slice(1)}`, key === 'all' ? '全部' : key === 'logistics' ? '物流' : key === 'payment' ? '支付' : key === 'legal' ? '法务' : key === 'ai' ? 'AI' : key === 'tax' ? '税务' : '广告'),
    })),
  [t]);

  const aiStyles = useMemo(() =>
    AI_STYLES.map(style => ({
      ...style,
      label: t(style.labelKey, ''),
      desc: t(style.descKey, ''),
    })),
  [t]);

  const filteredCards = cardCollection.filter((c) => {
    const matchSearch =
      !searchQuery ||
      c.name.includes(searchQuery) ||
      c.company.includes(searchQuery) ||
      c.title.includes(searchQuery);
    const matchIndustry = selectedIndustry === 'all' || c.industry === industries.find(ind => ind.key === selectedIndustry)?.label;
    return matchSearch && matchIndustry;
  });

  async function handleAiGenerate() {
    if (!aiForm.name) return;
    setAiGenerating(true);
    setAiError(null);
    setAiResult(null);
    setAiCardData(null);

    const prompt = `请根据以下信息为用户生成一张专业的商务电子名片文案：
- 姓名: ${aiForm.name}
- 职位: ${aiForm.title || '未填写'}
- 公司: ${aiForm.company || '未填写'}
- 行业: ${aiForm.industry || '未填写'}
- 擅长: ${aiForm.skills || '未填写'}
- 风格偏好: ${aiStyle} (tech/minimal/fresh/luxury)

请输出JSON格式（不要包含其他文字）：
{"slogan":"一句话定位","bio":"个人简介(50字内)","skills":["技能1","技能2","技能3"],"achievements":["成就1","成就2"]}`;

    try {
      const res: any = await h5.ai.chat('agent_001', prompt);
      const text = typeof res === 'string' ? res : (res?.data?.content || res?.content || JSON.stringify(res));

      // 尝试解析 JSON
      const jsonMatch = text.match(/\{[\s\S]*"slogan"[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        setAiCardData({
          slogan: parsed.slogan || '',
          bio: parsed.bio || '',
          skills: Array.isArray(parsed.skills) ? parsed.skills : [],
          achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
        });
        setAiResult(parsed.bio || parsed.slogan || text);
      } else {
        // AI 返回的不是 JSON 格式，直接使用文本
        setAiResult(text);
      }
    } catch (err: any) {
      const errMsg = err?.response?.data?.message || err?.message || '网络请求失败，请检查网络连接';
      setAiError(errMsg);
    } finally {
      setAiGenerating(false);
    }
  }

  function copyToClipboard(text: string) {
    navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="min-h-screen bg-bg-dark text-text-primary">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-bg-dark/95 backdrop-blur-xl border-b border-white/[0.06]">
        <div className="flex items-center justify-between px-4 h-12">
          <button
            onClick={() => navigate('/profile')}
            className="w-9 h-9 flex items-center justify-center rounded-lg active:bg-white/5"
          >
            <ArrowLeft size={20} className="text-text-secondary" />
          </button>
          <h1 className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span className="text-h3 font-semibold">{t('card.aiSmartCard', 'AI智能名片')}</span>
          </h1>
          <button
            onClick={() => setShowShareModal(true)}
            className="w-9 h-9 flex items-center justify-center rounded-lg active:bg-white/5"
          >
            <Share2 size={18} className="text-text-secondary" />
          </button>
        </div>
        {/* Tabs */}
        <div className="flex px-4 border-b border-white/[0.06]">
          {tabs.map((tab, i) => (
            <button
              key={i}
              onClick={() => setActiveTab(i)}
              className={cn(
                'flex-1 py-3 text-[13px] font-medium transition-colors relative',
                activeTab === i ? 'text-coral' : 'text-text-muted'
              )}
            >
              {tab}
              {activeTab === i && (
                <motion.div
                  layoutId="aiCardTab"
                  className="absolute bottom-0 left-1/4 right-1/4 h-0.5 bg-coral rounded-full"
                />
              )}
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {/* ─── Tab 0: My Card ─── */}
        {activeTab === 0 && (
          <motion.div
            key="my-card"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            className="p-4 space-y-4 pb-24"
          >
            {/* Card Preview */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="rounded-2xl p-6 relative overflow-hidden"
              style={{
                background: 'linear-gradient(135deg, #0A2540 0%, #1a1a2e 50%, #0A0E1A 100%)',
                border: '1px solid rgba(246,166,35,0.15)',
              }}
            >
              <div
                className="absolute top-0 right-0 w-32 h-32 rounded-full opacity-10"
                style={{ background: 'radial-gradient(circle, #F6A623 0%, transparent 70%)' }}
              />
              <div className="flex items-start gap-4 relative z-10">
                <div
                  className="w-16 h-16 rounded-full flex items-center justify-center shrink-0"
                  style={{
                    background: 'linear-gradient(135deg, #F6A623, #CE1126)',
                    padding: '2px',
                  }}
                >
                  <div className="w-full h-full rounded-full bg-bg-dark flex items-center justify-center">
                    <User size={28} className="text-coral" />
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-xl font-bold">{myCard.name}</h2>
                    <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-coral/15">
                      <Shield size={10} className="text-coral" />
                      <span className="text-[10px] text-coral font-medium">{t('card.spvVerified', 'SPV认证')}</span>
                    </div>
                  </div>
                  <p className="text-sm text-coral mt-1">{myCard.title}</p>
                  <p className="text-xs text-text-muted mt-1">{myCard.company}</p>
                  <div className="mt-3 space-y-1">
                    <div className="flex items-center gap-2 text-[11px] text-text-secondary">
                      <Phone size={11} /> {myCard.phone}
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-text-secondary">
                      <Mail size={11} /> {myCard.email}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Stats */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="grid grid-cols-3 gap-3"
            >
              {[
                { icon: Eye2, label: t('card.viewed', '被查看'), value: myCard.stats.views },
                { icon: Star, label: t('card.favorited', '被收藏'), value: myCard.stats.favorites },
                { icon: Users, label: t('card.exchanged', '已交换'), value: myCard.stats.exchanges },
              ].map((s, i) => (
                <div
                  key={i}
                  className="bg-bg-card rounded-xl p-3 text-center border border-white/[0.06]"
                >
                  <s.icon size={18} className="mx-auto mb-1.5 text-coral" />
                  <p className="text-lg font-bold">{s.value}</p>
                  <p className="text-[10px] text-text-muted">{s.label}</p>
                </div>
              ))}
            </motion.div>

            {/* Action Buttons */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="flex gap-3"
            >
              {[
                { icon: Edit3, label: t('common.edit') },
                { icon: Share2, label: t('common.share'), action: () => setShowShareModal(true) },
                { icon: Download, label: t('common.save') },
              ].map((btn, i) => (
                <button
                  key={i}
                  onClick={btn.action}
                  className="flex-1 flex flex-col items-center gap-1.5 py-3 bg-bg-card rounded-xl border border-white/[0.06] active:bg-bg-card-hover transition-colors"
                >
                  <btn.icon size={18} className="text-coral" />
                  <span className="text-[11px] text-text-secondary">{btn.label}</span>
                </button>
              ))}
            </motion.div>

            {/* Quick Share */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="bg-bg-card rounded-xl p-4 border border-white/[0.06]"
            >
              <h3 className="text-body-sm font-semibold mb-3">{t('card.quickShare', '快捷分享')}</h3>
              <div className="grid grid-cols-4 gap-3">
                {[
                  { icon: MessageSquare, label: t('card.shareWechat', '微信'), color: '#34D399' },
                  {
                    icon: QrCode,
                    label: t('card.shareQrcode', '二维码'),
                    color: '#F6A623',
                    action: () => setShowQrModal(true),
                  },
                  { icon: Smartphone, label: t('card.shareNfc', 'NFC'), color: '#00D4AA' },
                  {
                    icon: Copy,
                    label: t('card.shareLink', '链接'),
                    color: '#60A5FA',
                    action: () => copyToClipboard('https://taichu.com/card/ceo'),
                  },
                ].map((item, i) => (
                  <button
                    key={i}
                    onClick={item.action}
                    className="flex flex-col items-center gap-1.5 py-3 rounded-lg bg-bg-elevated active:bg-white/5 transition-colors"
                  >
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center"
                      style={{ backgroundColor: `${item.color}18` }}
                    >
                      <item.icon size={18} style={{ color: item.color }} />
                    </div>
                    <span className="text-[10px] text-text-secondary">{item.label}</span>
                  </button>
                ))}
              </div>
            </motion.div>

            {/* AI Assistant */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              className="bg-gradient-to-r from-coral/10 to-teal/10 rounded-xl p-4 border border-coral/20"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-coral/20 flex items-center justify-center">
                  <Wand2 size={18} className="text-coral" />
                </div>
                <div className="flex-1">
                  <p className="text-body-sm font-medium">{t('card.aiAssistant', 'AI名片助手')}</p>
                  <p className="text-[11px] text-text-muted">{t('card.aiAssistantDesc', '一键优化名片文案，提升专业形象')}</p>
                </div>
                <Sparkles size={16} className="text-coral" />
              </div>
            </motion.div>
          </motion.div>
        )}

        {/* ─── Tab 1: Card Collection ─── */}
        {activeTab === 1 && (
          <motion.div
            key="collection"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="p-4 space-y-4 pb-24"
          >
            {/* Search */}
            <div className="relative">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
              />
              <input
                type="text"
                placeholder={t('card.searchPlaceholder', '搜索姓名、公司、职位...')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-10 pl-9 pr-4 bg-bg-card rounded-xl text-body-sm border border-white/[0.06] focus:border-coral/50 outline-none placeholder:text-text-muted"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                >
                  <X size={14} className="text-text-muted" />
                </button>
              )}
            </div>
            {/* Industry Filters */}
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
              {industries.map((ind) => (
                <button
                  key={ind.key}
                  onClick={() => setSelectedIndustry(ind.key)}
                  className={cn(
                    'px-3 py-1.5 rounded-full text-[11px] font-medium whitespace-nowrap transition-colors',
                    selectedIndustry === ind.key
                      ? 'bg-coral text-bg-dark'
                      : 'bg-bg-card text-text-secondary border border-white/[0.06]'
                  )}
                >
                  {ind.label}
                </button>
              ))}
            </div>
            {/* Card List */}
            <div className="space-y-3">
              {filteredCards.map((card, i) => (
                <motion.div
                  key={card.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="flex items-center gap-3 p-3 bg-bg-card rounded-xl border border-white/[0.06]"
                >
                  <div
                    className="w-11 h-11 rounded-full flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${card.color}20` }}
                  >
                    <User size={20} style={{ color: card.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-body-sm font-medium truncate">{card.name}</p>
                      <span
                        className="text-[10px] px-1.5 py-0.5 rounded-full"
                        style={{ backgroundColor: `${card.color}15`, color: card.color }}
                      >
                        {card.industry}
                      </span>
                    </div>
                    <p className="text-[11px] text-text-muted">
                      {card.title} · {card.company}
                    </p>
                  </div>
                  <span className="text-[10px] text-text-muted shrink-0">{card.exchangedAt}</span>
                </motion.div>
              ))}
              {filteredCards.length === 0 && (
                <div className="text-center py-12 text-text-muted text-body-sm">
                  {t('card.noMatch', '未找到匹配的名片')}
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* ─── Tab 2: AI Generate ─── */}
        {activeTab === 2 && (
          <motion.div
            key="ai-gen"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="p-4 space-y-4 pb-24"
          >
            {/* Form */}
            <div className="bg-bg-card rounded-xl p-4 border border-white/[0.06] space-y-3">
              {[
                { key: 'name', label: t('card.formName', '姓名'), placeholder: t('card.formNamePlaceholder', '您的姓名') },
                { key: 'title', label: t('card.formTitle', '职位'), placeholder: t('card.formTitlePlaceholder', '如：跨境出海顾问') },
                { key: 'company', label: t('card.formCompany', '公司'), placeholder: t('card.formCompanyPlaceholder', '如：太初国际有限公司') },
                { key: 'industry', label: t('card.formIndustry', '行业'), placeholder: t('card.formIndustryPlaceholder', '如：跨境电商') },
                { key: 'skills', label: t('card.formSkills', '擅长领域'), placeholder: t('card.formSkillsPlaceholder', '如：海外市场拓展、税务规划') },
              ].map((field) => (
                <div key={field.key}>
                  <label className="text-[11px] text-text-muted mb-1 block">{field.label}</label>
                  <input
                    type="text"
                    placeholder={field.placeholder}
                    value={aiForm[field.key as keyof typeof aiForm]}
                    onChange={(e) => setAiForm((p) => ({ ...p, [field.key]: e.target.value }))}
                    className="w-full h-10 px-3 bg-bg-elevated rounded-lg text-body-sm border border-white/[0.06] focus:border-coral/50 outline-none placeholder:text-text-muted"
                  />
                </div>
              ))}
            </div>

            {/* Style Selection */}
            <div>
              <p className="text-body-sm font-semibold mb-3">{t('card.selectStyle', '选择风格')}</p>
              <div className="grid grid-cols-2 gap-3">
                {aiStyles.map((style) => (
                  <button
                    key={style.id}
                    onClick={() => setAiStyle(style.id)}
                    className={cn(
                      'p-3 rounded-xl border text-left transition-all',
                      aiStyle === style.id
                        ? 'border-coral bg-coral/10'
                        : 'border-white/[0.06] bg-bg-card'
                    )}
                  >
                    <p
                      className={cn(
                        'text-[13px] font-medium',
                        aiStyle === style.id ? 'text-coral' : 'text-text-primary'
                      )}
                    >
                      {style.label}
                    </p>
                    <p className="text-[10px] text-text-muted mt-0.5">{style.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Generate Button */}
            <button
              onClick={handleAiGenerate}
              disabled={aiGenerating || !aiForm.name}
              className={cn(
                'w-full h-12 rounded-xl font-semibold text-body-sm transition-all',
                aiForm.name ? 'gradient-accent text-bg-dark' : 'bg-bg-card text-text-muted'
              )}
            >
              {aiGenerating ? (
                <span className="flex items-center justify-center gap-2">
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
                  >
                    <Sparkles size={18} />
                  </motion.div>
                  {t('card.aiGenerating')}
                </span>
              ) : (
                t('card.aiGenerate', 'AI生成名片')
              )}
            </button>

            {/* Result / Error */}
            <AnimatePresence>
              {aiError && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="bg-red-500/10 rounded-xl p-4 border border-red-500/30"
                >
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-red-400 text-body-sm font-semibold">⚠️ AI 生成失败</span>
                  </div>
                  <p className="text-[12px] text-red-300 mb-3">{aiError}</p>
                  <div className="flex gap-2">
                    <button
                      onClick={handleAiGenerate}
                      className="flex-1 h-10 rounded-lg bg-red-500/20 text-red-300 text-[13px] font-medium flex items-center justify-center gap-1.5"
                    >
                      <Sparkles size={14} />
                      重试
                    </button>
                    <button
                      onClick={() => setAiError(null)}
                      className="flex-1 h-10 rounded-lg bg-bg-elevated text-text-secondary text-[13px] font-medium"
                    >
                      手动编辑
                    </button>
                  </div>
                </motion.div>
              )}
              {(aiResult || aiCardData) && !aiError && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="bg-bg-card rounded-xl p-4 border border-coral/20"
                >
                  <div className="flex items-center gap-2 mb-3">
                    <Sparkles size={16} className="text-coral" />
                    <p className="text-body-sm font-semibold">{t('card.aiResult', 'AI生成结果')}</p>
                  </div>
                  {/* Preview Card */}
                  <div
                    className="rounded-xl p-4 mb-3"
                    style={{
                      background: 'linear-gradient(135deg, #0A2540, #1a1a2e)',
                      border: '1px solid rgba(246,166,35,0.15)',
                    }}
                  >
                    <p className="text-lg font-bold">{aiForm.name || t('card.formNamePlaceholder', '您的姓名')}</p>
                    <p className="text-sm text-coral">{aiForm.title || t('card.formTitle', '职位')}</p>
                    <p className="text-xs text-text-muted mt-1">{aiForm.company || t('card.formCompany', '公司')}</p>
                    {aiCardData?.slogan && (
                      <p className="text-[13px] text-coral font-medium mt-3 italic">"{aiCardData.slogan}"</p>
                    )}
                    {aiCardData?.bio && (
                      <p className="text-[11px] text-text-secondary mt-2 leading-relaxed">{aiCardData.bio}</p>
                    )}
                    {!aiCardData && aiResult && (
                      <p className="text-[11px] text-text-secondary mt-3 leading-relaxed">{aiResult}</p>
                    )}
                    {aiCardData?.skills && aiCardData.skills.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-3">
                        {aiCardData.skills.map((skill, i) => (
                          <span key={i} className="px-2 py-0.5 rounded-full bg-coral/15 text-coral text-[10px]">
                            {skill}
                          </span>
                        ))}
                      </div>
                    )}
                    {aiCardData?.achievements && aiCardData.achievements.length > 0 && (
                      <div className="mt-2 space-y-1">
                        {aiCardData.achievements.map((item, i) => (
                          <div key={i} className="flex items-center gap-1.5 text-[10px] text-text-muted">
                            <Star size={10} className="text-coral" />
                            {item}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  {/* Actions */}
                  <div className="flex gap-2">
                    <button
                      onClick={() => copyToClipboard(aiResult || (aiCardData ? JSON.stringify(aiCardData, null, 2) : ''))}
                      className="flex-1 h-10 rounded-lg bg-coral/10 text-coral text-[13px] font-medium flex items-center justify-center gap-1.5"
                    >
                      {copied ? <Check2 size={14} /> : <Copy size={14} />}
                      {copied ? t('card.copied', '已复制') : t('card.copyText', '复制文案')}
                    </button>
                    <button
                      onClick={() => {
                        setActiveTab(0);
                      }}
                      className="flex-1 h-10 rounded-lg gradient-accent text-bg-dark text-[13px] font-semibold"
                    >
                      {t('card.setAsCard', '设为名片')}
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom CTA */}
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-bg-dark via-bg-dark to-transparent z-30">
        <button className="w-full h-12 gradient-accent rounded-xl font-semibold text-body-sm text-bg-dark shadow-lg shadow-coral/20">
          {t('card.exchangeCard')}
        </button>
      </div>

      {/* QR Modal */}
      <AnimatePresence>
        {showQrModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-8"
            onClick={() => setShowQrModal(false)}
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              className="bg-bg-card rounded-2xl p-6 w-full max-w-[280px] text-center border border-white/[0.06]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-40 h-40 mx-auto bg-white rounded-xl flex items-center justify-center mb-4">
                <QrCode size={80} className="text-bg-dark" />
              </div>
              <p className="text-body-sm font-medium">{t('card.qrCodeTitle', '{name}的名片二维码', { name: myCard.name })}</p>
              <p className="text-[11px] text-text-muted mt-1">{t('card.qrCodeDesc', '扫码即可交换名片')}</p>
              <button
                onClick={() => setShowQrModal(false)}
                className="mt-4 px-6 py-2 bg-bg-elevated rounded-lg text-[13px] text-text-secondary"
              >
                {t('common.close', '关闭')}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Share Modal */}
      <AnimatePresence>
        {showShareModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/70 flex items-end"
            onClick={() => setShowShareModal(false)}
          >
            <motion.div
              initial={{ y: 300 }}
              animate={{ y: 0 }}
              exit={{ y: 300 }}
              className="w-full bg-bg-card rounded-t-2xl p-6 border-t border-white/[0.06]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 rounded-full bg-white/10 mx-auto mb-4" />
              <p className="text-h3 font-semibold text-center mb-4">{t('card.shareCard')}</p>
              <div className="grid grid-cols-4 gap-4">
                {[
                  { icon: MessageSquare, label: t('card.shareWechat', '微信'), color: '#34D399' },
                  {
                    icon: QrCode,
                    label: t('card.shareQrcode', '二维码'),
                    color: '#F6A623',
                    action: () => {
                      setShowShareModal(false);
                      setShowQrModal(true);
                    },
                  },
                  {
                    icon: Copy,
                    label: t('card.shareCopyLink', '复制链接'),
                    color: '#60A5FA',
                    action: () => copyToClipboard('https://taichu.com/card/ceo'),
                  },
                  { icon: Mail, label: t('card.shareEmail', '邮件'), color: '#A78BFA' },
                ].map((item, i) => (
                  <button
                    key={i}
                    onClick={item.action}
                    className="flex flex-col items-center gap-2 py-3 rounded-xl bg-bg-elevated active:bg-white/5"
                  >
                    <div
                      className="w-12 h-12 rounded-full flex items-center justify-center"
                      style={{ backgroundColor: `${item.color}18` }}
                    >
                      <item.icon size={20} style={{ color: item.color }} />
                    </div>
                    <span className="text-[11px] text-text-secondary">{item.label}</span>
                  </button>
                ))}
              </div>
              <button
                onClick={() => setShowShareModal(false)}
                className="w-full h-12 mt-4 bg-bg-elevated rounded-xl text-body-sm text-text-secondary"
              >
                {t('common.cancel', '取消')}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* AI Generating Modal */}
      <AnimatePresence>
        {aiGenerating && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center"
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              className="bg-bg-card rounded-2xl p-8 text-center border border-coral/20"
            >
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 1.5, ease: 'linear' }}
                className="w-16 h-16 mx-auto mb-4 rounded-full border-2 border-coral border-t-transparent"
              />
              <p className="text-body font-semibold">{t('card.aiGenerating', 'AI生成中')}</p>
              <p className="text-[12px] text-text-muted mt-2">AI 正在为您生成专属名片...</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Eye icon component
function Eye2({ size, className }: { size: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function Check2({ size, className }: { size: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}
