import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileText,
  FileSpreadsheet,
  Image,
  Upload,
  Download,
  Eye,
  Trash2,
  Search,
  Filter,
  X,
  HardDrive,
  FolderOpen,
  Building2,
  IdCard,
  Receipt,
  FileSignature,
  MoreHorizontal,
  CloudUpload,
  CheckCircle2,
  AlertCircle,
  Loader2,
  FilePlus,
} from 'lucide-react';

/* ─── API stub ─── */
const api = {
  document: {
    list: () => Promise.resolve(null),
    upload: (_file: File) => Promise.resolve({ id: 'new_doc' }),
    download: (id: string) => Promise.resolve({ url: `/docs/${id}` }),
    delete: (id: string) => Promise.resolve(true),
    categories: () => Promise.resolve(null),
  },
};

type DocCategory = 'all' | 'contract' | 'identity' | 'financial' | 'other';

interface DocumentItem {
  id: string;
  name: string;
  category: DocCategory;
  fileType: 'pdf' | 'word' | 'image' | 'excel' | 'other';
  size: string;
  uploadDate: string;
  sizeBytes: number;
}

const CATEGORIES: { key: DocCategory; label: string; icon: React.ComponentType<{ size?: number; className?: string }> }[] = [
  { key: 'all', label: '全部', icon: FolderOpen },
  { key: 'contract', label: '合同', icon: FileSignature },
  { key: 'identity', label: '身份证明', icon: IdCard },
  { key: 'financial', label: '财务报表', icon: Receipt },
  { key: 'other', label: '其他', icon: FileText },
];

const FILE_TYPE_CONFIG: Record<
  string,
  { icon: React.ComponentType<{ size?: number; className?: string }>; color: string; bg: string }
> = {
  pdf: { icon: FileText, color: 'text-red-500', bg: 'bg-red-50' },
  word: { icon: FileText, color: 'text-blue-500', bg: 'bg-blue-50' },
  image: { icon: Image, color: 'text-emerald-500', bg: 'bg-emerald-50' },
  excel: { icon: FileSpreadsheet, color: 'text-green-600', bg: 'bg-green-50' },
  other: { icon: FileText, color: 'text-gray-500', bg: 'bg-gray-50' },
};

const STORAGE_QUOTA = { used: 23, total: 100 }; // MB

const MOCK_DOCUMENTS: DocumentItem[] = [
  {
    id: 'doc1',
    name: '萨摩亚公司注册证书.pdf',
    category: 'identity',
    fileType: 'pdf',
    size: '1.2 MB',
    uploadDate: '2026-01-15',
    sizeBytes: 1200000,
  },
  {
    id: 'doc2',
    name: '股东协议_2026版.docx',
    category: 'contract',
    fileType: 'word',
    size: '856 KB',
    uploadDate: '2026-02-20',
    sizeBytes: 856000,
  },
  {
    id: 'doc3',
    name: '2025年度财务报表.xlsx',
    category: 'financial',
    fileType: 'excel',
    size: '2.4 MB',
    uploadDate: '2026-03-10',
    sizeBytes: 2400000,
  },
  {
    id: 'doc4',
    name: '护照扫描件_陈董.jpg',
    category: 'identity',
    fileType: 'image',
    size: '450 KB',
    uploadDate: '2026-03-15',
    sizeBytes: 450000,
  },
  {
    id: 'doc5',
    name: '供应商合作协议.pdf',
    category: 'contract',
    fileType: 'pdf',
    size: '1.8 MB',
    uploadDate: '2026-04-05',
    sizeBytes: 1800000,
  },
  {
    id: 'doc6',
    name: '银行对账单_Q1.pdf',
    category: 'financial',
    fileType: 'pdf',
    size: '3.1 MB',
    uploadDate: '2026-04-12',
    sizeBytes: 3100000,
  },
  {
    id: 'doc7',
    name: '营业执照副本.png',
    category: 'identity',
    fileType: 'image',
    size: '520 KB',
    uploadDate: '2026-05-01',
    sizeBytes: 520000,
  },
  {
    id: 'doc8',
    name: 'NDA保密协议模板.docx',
    category: 'contract',
    fileType: 'word',
    size: '340 KB',
    uploadDate: '2026-05-20',
    sizeBytes: 340000,
  },
];

export default function DocumentCenter() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [activeCategory, setActiveCategory] = useState<DocCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    api.document.list().then((data) => {
      if (Array.isArray(data)) setDocuments(data);
    });
    // fallback
    if (documents.length === 0) setDocuments(MOCK_DOCUMENTS);
  }, []);

  const docList = documents.length > 0 ? documents : MOCK_DOCUMENTS;

  const filteredDocs = docList.filter((doc) => {
    const matchesCat = activeCategory === 'all' || doc.category === activeCategory;
    const matchesSearch =
      !searchQuery ||
      doc.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const handleFileSelect = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    setIsUploading(true);
    setShowUploadModal(false);
    setUploadProgress(0);

    // Simulate upload progress
    const interval = setInterval(() => {
      setUploadProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          return 100;
        }
        return prev + Math.random() * 15;
      });
    }, 200);

    try {
      await api.document.upload(file);
      // Add to list optimistically
      const newDoc: DocumentItem = {
        id: `doc_new_${Date.now()}`,
        name: file.name,
        category: 'other',
        fileType: file.name.endsWith('.pdf')
          ? 'pdf'
          : file.name.match(/\.(doc|docx)/i)
          ? 'word'
          : file.name.match(/\.(xlsx|xls)/i)
          ? 'excel'
          : file.name.match(/\.(png|jpg|jpeg|gif)/i)
          ? 'image'
          : 'other',
        size: `${(file.size / 1024 / 1024).toFixed(1)} MB`,
        uploadDate: new Date().toISOString().split('T')[0],
        sizeBytes: file.size,
      };
      setDocuments((prev) => [newDoc, ...prev]);
    } catch {
      // error handling
    } finally {
      clearInterval(interval);
      setTimeout(() => {
        setIsUploading(false);
        setUploadProgress(0);
      }, 500);
    }
  };

  const handleDelete = (id: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== id));
    api.document.delete(id);
  };

  const totalUsed = docList.reduce((sum, d) => sum + d.sizeBytes, 0) / (1024 * 1024);
  const usedPercent = Math.min((totalUsed / STORAGE_QUOTA.total) * 100, 100);

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-50 to-blue-50/60 border-b border-indigo-100">
        <div className="max-w-5xl mx-auto px-6 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-100 flex items-center justify-center">
                <FolderOpen size={22} className="text-indigo-600" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">文档中心</h1>
                <p className="text-sm text-gray-500">上传、管理和下载您的所有文件</p>
              </div>
            </div>
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => setShowUploadModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#3B82F6] text-white text-sm font-medium hover:bg-[#2563EB] transition-colors shadow-sm"
            >
              <CloudUpload size={16} />
              上传文档
            </motion.button>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-6 py-8 space-y-6">
        {/* ═══ STORAGE QUOTA BAR ═══ */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl border border-gray-200 bg-gray-50 p-4"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <HardDrive size={16} className="text-gray-500" />
              <span className="text-sm text-gray-600">存储空间</span>
            </div>
            <span className="text-sm font-semibold text-gray-900">
              {totalUsed.toFixed(1)} MB / {STORAGE_QUOTA.total} MB
            </span>
          </div>
          <div className="h-2.5 bg-gray-200 rounded-full overflow-hidden">
            <motion.div
              className={`h-full rounded-full ${
                usedPercent > 80 ? 'bg-red-500' : usedPercent > 60 ? 'bg-amber-500' : 'bg-[#3B82F6]'
              }`}
              initial={{ width: 0 }}
              animate={{ width: `${usedPercent}%` }}
              transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
          {usedPercent > 80 && (
            <p className="text-xs text-red-500 mt-1.5 flex items-center gap-1">
              <AlertCircle size={12} />
              存储空间不足，建议清理或升级容量
            </p>
          )}
        </motion.div>

        {/* ═══ UPLOAD PROGRESS (when uploading) ═══ */}
        <AnimatePresence>
          {isUploading && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4">
                <div className="flex items-center gap-3">
                  <Loader2 size={18} className="text-[#3B82F6] animate-spin" />
                  <span className="text-sm font-medium text-gray-700">
                    正在上传文件...
                  </span>
                  <span className="text-sm font-bold text-[#3B82F6] ml-auto">
                    {Math.min(uploadProgress, 100).toFixed(0)}%
                  </span>
                </div>
                <div className="mt-2 h-1.5 bg-blue-100 rounded-full overflow-hidden">
                  <motion.div
                    className="h-full bg-[#3B82F6] rounded-full"
                    style={{ width: `${Math.min(uploadProgress, 100)}%` }}
                  />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ═══ SEARCH + CATEGORY FILTERS ═══ */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08 }}
          className="space-y-3"
        >
          {/* Search */}
          <div className="relative">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索文档名称..."
              className="w-full h-10 pl-10 pr-10 rounded-xl border border-gray-200 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-[#3B82F6] focus:ring-1 focus:ring-[#3B82F6]/20 transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2"
              >
                <X size={14} className="text-gray-400 hover:text-gray-600" />
              </button>
            )}
          </div>

          {/* Category Tabs */}
          <div className="flex gap-2 overflow-x-auto pb-1">
            {CATEGORIES.map((cat) => {
              const count =
                cat.key === 'all'
                  ? docList.length
                  : docList.filter((d) => d.category === cat.key).length;
              const isActive = activeCategory === cat.key;
              return (
                <motion.button
                  key={cat.key}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setActiveCategory(cat.key)}
                  className={`shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-[#3B82F6] text-white shadow-sm'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  <cat.icon size={14} />
                  {cat.label}
                  <span
                    className={`text-xs px-1.5 py-0.5 rounded-full ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-gray-200 text-gray-500'
                    }`}
                  >
                    {count}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </motion.div>

        {/* ═══ DOCUMENT LIST ═══ */}
        <AnimatePresence mode="wait">
          <motion.div
            key={`${activeCategory}-${searchQuery}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="space-y-3"
          >
            {filteredDocs.length === 0 ? (
              <div className="py-16 text-center">
                <FileText size={48} className="text-gray-200 mx-auto mb-3" />
                <p className="text-sm text-gray-400">暂无匹配的文档</p>
              </div>
            ) : (
              filteredDocs.map((doc, i) => {
                const ftConfig = FILE_TYPE_CONFIG[doc.fileType] || FILE_TYPE_CONFIG.other;
                const Icon = ftConfig.icon;
                return (
                  <motion.div
                    key={doc.id}
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.03 * i }}
                    whileHover={{ scale: 1.005 }}
                    className="group rounded-xl border border-gray-200 bg-white p-4 hover:shadow-md transition-all"
                  >
                    <div className="flex items-center gap-4">
                      {/* Icon */}
                      <div
                        className={`w-12 h-12 rounded-xl ${ftConfig.bg} flex items-center justify-center shrink-0`}
                      >
                        <Icon size={22} className={ftConfig.color} />
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate group-hover:text-[#3B82F6] transition-colors">
                          {doc.name}
                        </p>
                        <div className="flex items-center gap-2 mt-1 text-xs text-gray-400">
                          <span className="capitalize">{doc.fileType.toUpperCase()}</span>
                          <span>·</span>
                          <span>{doc.size}</span>
                          <span>·</span>
                          <span>{doc.uploadDate}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-medium capitalize ${
                              doc.category === 'contract'
                                ? 'bg-purple-50 text-purple-600'
                                : doc.category === 'identity'
                                ? 'bg-blue-50 text-blue-600'
                                : doc.category === 'financial'
                                ? 'bg-emerald-50 text-emerald-600'
                                : 'bg-gray-100 text-gray-500'
                            }`}
                          >
                            {CATEGORIES.find((c) => c.key === doc.category)?.label}
                          </span>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        <motion.button
                          whileHover={{ scale: 1.1 }}
                          whileTap={{ scale: 0.9 }}
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-gray-400 hover:text-[#3B82F6] hover:bg-blue-50 transition-colors"
                          title="预览"
                        >
                          <Eye size={16} />
                        </motion.button>
                        <motion.button
                          whileHover={{ scale: 1.1 }}
                          whileTap={{ scale: 0.9 }}
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 transition-colors"
                          title="下载"
                        >
                          <Download size={16} />
                        </motion.button>
                        <motion.button
                          whileHover={{ scale: 1.1 }}
                          whileTap={{ scale: 0.9 }}
                          onClick={() => handleDelete(doc.id)}
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                          title="删除"
                        >
                          <Trash2 size={16} />
                        </motion.button>
                      </div>
                    </div>
                  </motion.div>
                );
              })
            )}
          </motion.div>
        </AnimatePresence>

        {/* ═══ UPLOAD MODAL/DROPZONE ═══ */}
        <AnimatePresence>
          {showUploadModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
              onClick={() => setShowUploadModal(false)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                transition={{ type: 'spring', damping: 25 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-lg mx-4 bg-white rounded-2xl shadow-2xl overflow-hidden"
              >
                <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between">
                  <h3 className="text-lg font-bold text-gray-900">上传文档</h3>
                  <button
                    onClick={() => setShowUploadModal(false)}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 hover:bg-gray-100 transition-colors"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="p-6">
                  {/* Dropzone */}
                  <div
                    className={`border-2 border-dashed rounded-xl p-10 text-center transition-colors cursor-pointer ${
                      dragOver
                        ? 'border-[#3B82F6] bg-blue-50/50'
                        : 'border-gray-300 hover:border-gray-400'
                    }`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOver(true);
                    }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOver(false);
                      handleFileSelect(e.dataTransfer.files);
                    }}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <motion.div
                      animate={dragOver ? { scale: 1.05 } : {}}
                      className="flex flex-col items-center"
                    >
                      <div className="w-16 h-16 rounded-2xl bg-blue-50 flex items-center justify-center mb-4">
                        <CloudUpload size={28} className="text-[#3B82F6]" />
                      </div>
                      <p className="text-sm font-medium text-gray-900 mb-1">
                        拖拽文件到此处，或点击选择
                      </p>
                      <p className="text-xs text-gray-400">
                        支持 PDF、Word、Excel、图片格式，最大 50MB
                      </p>
                    </motion.div>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.doc,.docx,.xlsx,.xls,.png,.jpg,.jpeg,.gif"
                    className="hidden"
                    onChange={(e) => handleFileSelect(e.target.files)}
                  />

                  {/* Tips */}
                  <div className="mt-4 flex items-start gap-2 text-xs text-gray-400">
                    <AlertCircle size={14} className="shrink-0 mt-0.3" />
                    <span>
                      请确保上传的文件不包含敏感信息。所有文件均经过加密存储。
                    </span>
                  </div>
                </div>

                <div className="px-6 py-4 bg-gray-50 flex justify-end gap-3">
                  <button
                    onClick={() => setShowUploadModal(false)}
                    className="px-4 py-2 rounded-lg border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-100 transition-colors"
                  >
                    取消
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
