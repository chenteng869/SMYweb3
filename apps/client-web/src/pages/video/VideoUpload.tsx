import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Upload,
  Video,
  FileVideo,
  X,
  Eye,
  Trash2,
  Clock,
  HardDrive,
  PlayCircle,
  CheckCircle2,
  AlertCircle,
  XCircle,
  Image as ImageIcon,
  Tag,
  Plus,
} from 'lucide-react';
import usePageTitle from '@/hooks/usePageTitle';
import api from '@/lib/api';

// ============================
// Types
// ============================
type VideoStatus = 'uploading' | 'reviewing' | 'published' | 'rejected';

interface VideoItem {
  id: string;
  title: string;
  thumbnail: string;
  size: string;
  duration: string;
  status: VideoStatus;
  createdAt: string;
  category?: string;
}

interface VideoStats {
  total: number;
  published: number;
  reviewing: number;
  totalViews: number;
}

interface UploadFile {
  file: File;
  progress: number;
  id: string;
}

// ============================
// Mock Data
// ============================
const MOCK_VIDEOS: VideoItem[] = [
  { id: '1', title: '产品介绍 - WOPC平台功能演示', thumbnail: '', size: '128 MB', duration: '02:35', status: 'published', createdAt: '2026-06-17', category: '产品' },
  { id: '2', title: '创业故事分享：从0到1的历程', thumbnail: '', size: '256 MB', duration: '05:12', status: 'reviewing', createdAt: '2026-06-16', category: '分享' },
  { id: '3', title: 'DLC等级权益说明视频', thumbnail: '', size: '89 MB', duration: '01:48', status: 'published', createdAt: '2026-06-15', category: '教程' },
  { id: '4', title: '云手机操作指南 v2.0', thumbnail: '', size: '312 MB', duration: '08:20', status: 'rejected', createdAt: '2026-06-14', category: '教程' },
];

const MOCK_STATS: VideoStats = {
  total: 24,
  published: 18,
  reviewing: 3,
  totalViews: 12580,
};

const VIDEO_CATEGORIES = ['产品', '分享', '教程', '活动', '宣传', '其他'];

const ACCEPTED_FORMATS = ['.mp4', '.mov', '.webm'];
const MAX_SIZE = 500 * 1024 * 1024; // 500MB

// ============================
// Helpers
// ============================

function getStatusBadge(status: VideoStatus) {
  const map: Record<VideoStatus, { label: string; className: string; Icon: typeof CheckCircle2 }> = {
    uploading: { label: '上传中', className: 'bg-blue-50 text-blue-700 border-blue-200', Icon: Upload },
    reviewing: { label: '审核中', className: 'bg-amber-50 text-amber-700 border-amber-200', Icon: Clock },
    published: { label: '已发布', className: 'bg-emerald-50 text-emerald-700 border-emerald-200', Icon: CheckCircle2 },
    rejected: { label: '已拒绝', className: 'bg-red-50 text-red-700 border-red-200', Icon: XCircle },
  };
  const { label, className, Icon } = map[status];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${className}`}>
      <Icon className="h-3 w-3" />
      {label}
    </span>
  );
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(0)} MB`;
}

// ============================
// Main Component
// ============================

export default function VideoUpload() {
  usePageTitle();

  const [videos, setVideos] = useState<VideoItem[]>(MOCK_VIDEOS);
  const [stats, setStats] = useState<VideoStats>(MOCK_STATS);
  const [loading, setLoading] = useState(true);

  // Upload state
  const [uploadFiles, setUploadFiles] = useState<UploadFile[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [formTitle, setFormTitle] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formCategory, setFormCategory] = useState('');
  const [coverPreview, setCoverPreview] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await Promise.allSettled([api.video.list()]);
      if (res[0].status === 'fulfilled') {
        setVideos(res[0].value.data ?? MOCK_VIDEOS);
      }
    } catch {
      // mock fallback
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Drag & Drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => setIsDragOver(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    handleFiles(e.dataTransfer.files);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) handleFiles(e.target.files);
  };

  const handleFiles = (fileList: FileList) => {
    Array.from(fileList).forEach((file) => {
      const ext = '.' + file.name.split('.').pop()?.toLowerCase();
      if (!ACCEPTED_FORMATS.includes(ext)) return;
      if (file.size > MAX_SIZE) return;

      const uploadItem: UploadFile = {
        file,
        progress: 0,
        id: Date.now().toString() + Math.random().toString(36).slice(2),
      };
      setUploadFiles((prev) => [...prev, uploadItem]);
      simulateUpload(uploadItem.id);
    });
  };

  const simulateUpload = (id: string) => {
    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.random() * 15 + 5;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        setTimeout(() => {
          setUploadFiles((prev) => prev.filter((f) => f.id !== id));
          setShowForm(true);
        }, 500);
      }
      setUploadFiles((prev) =>
        prev.map((f) => (f.id === id ? { ...f, progress: Math.min(progress, 100) } : f)),
      );
    }, 300);
  };

  const removeUploadingFile = (id: string) => {
    setUploadFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const deleteVideo = async (id: string) => {
    setVideos((prev) => prev.filter((v) => v.id !== id));
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.07 } },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.35 } },
  };

  return (
    <div className="min-h-screen bg-gray-50/50 p-6 lg:p-8">
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="mx-auto max-w-7xl space-y-6"
      >
        {/* Header */}
        <motion.div variants={itemVariants}>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">📹 短视频上传</h1>
            <p className="mt-1 text-sm text-gray-500">上传、管理和发布您的短视频内容</p>
          </div>
        </motion.div>

        {/* Stats Bar */}
        <motion.div variants={itemVariants}>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              { label: '总视频数', value: stats.total, icon: Video, color: 'text-blue-600 bg-blue-50' },
              { label: '已发布', value: stats.published, icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50' },
              { label: '审核中', value: stats.reviewing, icon: Clock, color: 'text-amber-600 bg-amber-50' },
              { label: '总播放量', value: stats.totalViews.toLocaleString(), icon: PlayCircle, color: 'text-purple-600 bg-purple-50' },
            ].map((stat) => (
              <div key={stat.label} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${stat.color}`}>
                    <stat.icon className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">{stat.label}</p>
                    <p className="text-xl font-bold text-gray-900">{stat.value}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Upload Zone + Form */}
        <motion.div variants={itemVariants}>
          {!showForm ? (
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`relative cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition-all ${
                isDragOver
                  ? 'border-blue-400 bg-blue-50/50'
                  : 'border-gray-300 bg-white hover:border-blue-300 hover:bg-gray-50/30'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".mp4,.mov,.webm"
                multiple
                onChange={handleFileSelect}
                className="hidden"
              />
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-blue-50">
                <Upload className="h-8 w-8 text-blue-500" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-gray-900">
                拖拽文件到此处，或点击选择
              </h3>
              <p className="mt-2 text-sm text-gray-500">
                支持 MP4、MOV、WebM 格式，单文件最大 500MB
              </p>

              {/* Active uploads */}
              <AnimatePresence>
                {uploadFiles.length > 0 && (
                  <div className="mt-6 space-y-3">
                    {uploadFiles.map((uf) => (
                      <motion.div
                        key={uf.id}
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="flex items-center gap-3 rounded-lg bg-gray-50 p-3"
                      >
                        <FileVideo className="h-5 w-5 shrink-0 text-blue-500" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between">
                            <span className="truncate text-sm font-medium text-gray-700">{uf.file.name}</span>
                            <span className="ml-2 text-xs text-gray-400">
                              {formatFileSize(uf.file.size)}
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-200">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${uf.progress}%` }}
                              className="h-full rounded-full bg-blue-500"
                              style={{ width: `${uf.progress}%` }}
                            />
                          </div>
                        </div>
                        <button
                          onClick={(e) => { e.stopPropagation(); removeUploadingFile(uf.id); }}
                          className="shrink-0 rounded p-1 text-gray-400 hover:text-red-500 hover:bg-red-50"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </motion.div>
                    ))}
                  </div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            /* Upload Form */
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm"
            >
              <div className="mb-6 flex items-center justify-between">
                <h3 className="text-lg font-semibold text-gray-900">视频信息</h3>
                <button
                  onClick={() => setShowForm(false)}
                  className="rounded-lg px-3 py-1.5 text-sm text-gray-500 hover:bg-gray-100"
                >
                  返回上传
                </button>
              </div>

              <div className="space-y-5">
                {/* Title */}
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">
                    标题 <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="请输入视频标题（最多60字）"
                    maxLength={60}
                    className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>

                {/* Description */}
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">描述</label>
                  <textarea
                    value={formDesc}
                    onChange={(e) => setFormDesc(e.target.value)}
                    placeholder="添加视频描述（可选）"
                    rows={3}
                    maxLength={500}
                    className="w-full resize-none rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>

                {/* Category + Cover row */}
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  {/* Category */}
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">
                      <Tag className="mr-1 inline h-4 w-4" /> 分类
                    </label>
                    <select
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value)}
                      className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    >
                      <option value="">选择分类</option>
                      {VIDEO_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>

                  {/* Cover upload */}
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">
                      <ImageIcon className="mr-1 inline h-4 w-4" /> 封面图
                    </label>
                    <div className="flex items-center gap-3">
                      {coverPreview ? (
                        <img src={coverPreview} alt="封面预览" className="h-16 w-24 rounded-lg object-cover" />
                      ) : (
                        <div className="flex h-16 w-24 items-center justify-center rounded-lg border-2 border-dashed border-gray-300 bg-gray-50">
                          <ImageIcon className="h-5 w-5 text-gray-400" />
                        </div>
                      )}
                      <label className="cursor-pointer rounded-lg bg-gray-100 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200">
                        选择图片
                        <input type="file" accept="image/*" className="hidden" onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) setCoverPreview(URL.createObjectURL(f));
                        }} />
                      </label>
                    </div>
                  </div>
                </div>

                {/* Submit buttons */}
                <div className="flex items-center gap-3 pt-2">
                  <button className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-blue-700">
                    <Plus className="h-4 w-4" />
                    提交发布
                  </button>
                  <button
                    onClick={() => { setShowForm(false); setFormTitle(''); setFormDesc(''); setFormCategory(''); setCoverPreview(null); }}
                    className="rounded-lg px-6 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-100"
                  >
                    取消
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </motion.div>

        {/* Video List */}
        <motion.div variants={itemVariants}>
          <h2 className="mb-4 text-lg font-semibold text-gray-900">视频列表</h2>
          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
            {/* Table header */}
            <div className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr_auto] gap-4 border-b border-gray-100 bg-gray-50/80 px-5 py-3 text-xs font-medium uppercase tracking-wide text-gray-500">
              <span>标题</span>
              <span>大小 / 时长</span>
              <span>状态</span>
              <span>分类</span>
              <span>日期</span>
              <span>操作</span>
            </div>

            {/* Table body */}
            <div className="divide-y divide-gray-50">
              {loading
                ? Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="animate-pulse grid grid-cols-[2fr_1fr_1fr_1fr_1fr_auto] gap-4 px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-20 rounded-lg bg-gray-200" />
                        <div className="h-4 w-40 rounded bg-gray-200" />
                      </div>
                      <div className="h-3 w-16 rounded bg-gray-200 self-center" />
                      <div className="h-5 w-16 rounded-full bg-gray-200 self-center" />
                      <div className="h-3 w-12 rounded bg-gray-200 self-center" />
                      <div className="h-3 w-20 rounded bg-gray-200 self-center" />
                      <div className="h-6 w-16 rounded bg-gray-200 self-center" />
                    </div>
                  ))
                : videos.map((video) => (
                    <motion.div
                      key={video.id}
                      layout
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr_auto] gap-4 px-5 py-4 items-center hover:bg-gray-50/50 transition-colors"
                    >
                      {/* Thumbnail + Title */}
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-12 w-20 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-purple-100 to-blue-100">
                          <PlayCircle className="h-5 w-5 text-purple-500" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-gray-900">{video.title}</p>
                          <p className="mt-0.5 truncate text-xs text-gray-400">ID: {video.id}</p>
                        </div>
                      </div>

                      {/* Size / Duration */}
                      <div className="text-sm text-gray-600">
                        <div className="flex items-center gap-1">
                          <HardDrive className="h-3.5 w-3.5 text-gray-400" />
                          {video.size}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1 text-xs text-gray-400">
                          <Clock className="h-3 w-3" />
                          {video.duration}
                        </div>
                      </div>

                      {/* Status */}
                      <div>{getStatusBadge(video.status)}</div>

                      {/* Category */}
                      <div className="text-sm text-gray-600">{video.category || '-'}</div>

                      {/* Date */}
                      <div className="text-sm text-gray-500">{video.createdAt}</div>

                      {/* Actions */}
                      <div className="flex items-center gap-1">
                        <button className="rounded-lg p-1.5 text-gray-400 hover:bg-blue-50 hover:text-blue-600" title="查看">
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => deleteVideo(video.id)}
                          className="rounded-lg p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600"
                          title="删除"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </motion.div>
                  ))}
            </div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
