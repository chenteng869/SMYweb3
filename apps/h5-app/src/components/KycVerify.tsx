/**
 * H5 端 KYC 身份认证页面组件
 *
 * 功能:
 * - 集成 Sumsub WebView SDK (@sumsub/websdk-sdk)
 * - 显示 KYC 步骤引导 (拍照/上传证件/人脸识别)
 * - 实时显示认证进度和状态
 * - 认证成功后自动跳转
 * - 错误处理和重试机制
 * - 移动端适配 UI
 */

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/shared/Card';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { GradientButton } from '@/components/shared/GradientButton';
import { Skeleton } from '@/components/shared/Skeleton';
import { toast } from 'sonner';
import { h5 } from '@/lib/api';

// ============================================================
// 类型定义
// ============================================================

interface KycStep {
  key: string;
  title: string;
  description: string;
  icon: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
}

interface KycConfig {
  accessToken: string;
  applicantId: string;
  levelName: string;
}

interface KycStatusResponse {
  kycStatus: 'unverified' | 'pending' | 'reviewing' | 'approved' | 'rejected' | 'expired';
  provider: string | null;
  submittedAt: string | null;
  verifiedAt: string | null;
  rejectionReason: string | null;
  riskLevel: string | null;
}

// ============================================================
// KYC 步骤配置工厂
// ============================================================

const createKycSteps = (t: (key: string) => string): KycStep[] => [
  {
    key: 'prepare',
    title: t('kyc.steps.prepare.title'),
    description: t('kyc.steps.prepare.description'),
    icon: '📋',
    status: 'pending',
  },
  {
    key: 'document',
    title: t('kyc.steps.document.title'),
    description: t('kyc.steps.document.description'),
    icon: '📷',
    status: 'pending',
  },
  {
    key: 'selfie',
    title: t('kyc.steps.selfie.title'),
    description: t('kyc.steps.selfie.description'),
    icon: '🧑',
    status: 'pending',
  },
  {
    key: 'review',
    title: t('kyc.steps.review.title'),
    description: t('kyc.steps.review.description'),
    icon: '⏳',
    status: 'pending',
  },
  {
    key: 'complete',
    title: t('kyc.steps.complete.title'),
    description: t('kyc.steps.complete.description'),
    icon: '✅',
    status: 'pending',
  },
];

// ============================================================
// 主组件
// ============================================================

const KycVerify: React.FC = () => {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const sdkContainerRef = useRef<HTMLDivElement>(null);

  // KYC 步骤（使用 i18n）
  const kycSteps = useMemo(() => createKycSteps(t), [t]);

  // 状态管理
  const [loading, setLoading] = useState(true);
  const [currentStep, setCurrentStep] = useState(0);
  const [steps, setSteps] = useState<KycStep[]>(kycSteps);
  const [kycConfig, setKycConfig] = useState<KycConfig | null>(null);
  const [kycStatus, setKycStatus] = useState<KycStatusResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sdkLoaded, setSdkLoaded] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  // ============================================================
  // 初始化: 获取 KYC 配置
  // ============================================================

  useEffect(() => {
    initKyc();
  }, []);

  const initKyc = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      // 1. 启动 KYC 流程，获取 Sumsub AccessToken（走统一的 h5Api 实例，自带 /v1 前缀 + Bearer 鉴权头）
      const startData: any = await h5.kyc.start();

      setKycConfig(startData);
      setSdkLoaded(true);

      // 2. 更新步骤状态为准备就绪
      updateStepStatus('prepare', 'completed');
      updateStepStatus('document', 'in_progress');
      setCurrentStep(1);

      toast.success(t('kyc.toast.started'));
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('kyc.errors.initFailed');
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  // ============================================================
  // 轮询 KYC 状态
  // ============================================================

  useEffect(() => {
    if (!kycConfig) return;

    // 每 10 秒轮询一次状态
    const interval = setInterval(async () => {
      try {
        const status: any = await h5.kyc.status();
        setKycStatus(status);
        handleStatusChange(status);
      } catch {
        // 静默失败，不影响用户体验
      }
    }, 10000);

    return () => clearInterval(interval);
  }, [kycConfig]);

  // ============================================================
  // 状态变更处理
  // ============================================================

  const handleStatusChange = (status: KycStatusResponse) => {
    switch (status.kycStatus) {
      case 'pending':
        updateStepStatus('document', 'in_progress');
        setCurrentStep(1);
        break;

      case 'reviewing':
        updateStepStatus('document', 'completed');
        updateStepStatus('selfie', 'completed');
        updateStepStatus('review', 'in_progress');
        setCurrentStep(3);
        toast.info(t('kyc.toast.reviewing'));
        break;

      case 'approved':
        updateAllStepsCompleted();
        setCurrentStep(4);
        toast.success(t('kyc.toast.approved'));
        // 3秒后跳转
        setTimeout(() => navigate('/profile'), 3000);
        break;

      case 'rejected':
        updateStepStatus('review', 'failed');
        setError(status.rejectionReason || t('kyc.errors.rejected'));
        toast.error(`${t('kyc.errors.rejectedPrefix')}${status.rejectionReason || t('kyc.errors.retryHint')}`);
        break;

      default:
        break;
    }
  };

  // ============================================================
  // Sumsub WebSDK 集成
  // ============================================================

  useEffect(() => {
    if (!sdkLoaded || !kycConfig?.accessToken || !sdkContainerRef.current) return;

    let sdkInstance: any = null;

    const initSdk = async () => {
      try {
        // 动态加载 Sumsub WebSDK
        const snsWebSdk = (await import('@sumsub/websdk-sdk')).default;

        // 初始化 SDK 实例
        sdkInstance = new snsWebSdk.init(kycConfig.accessToken, () =>
          // Token 过期刷新回调：后端没有独立的 access-token 刷新路由，
          // /kyc/start 对同一进行中申请是幂等的，重新调用即可拿到新 token
          h5.kyc.start().then((data: any) => data.accessToken),
        )
          .withConf({
            lang: i18n.language,
            theme: 'light',
            uiConf: {
              customCss: `
                .sumsub-app {
                  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                }
                .sumsub-app button[type="submit"] {
                  background-color: #3B82F6 !important;
                  border-radius: 8px !important;
                }
              `,
            },
          })
          .withOptions({
            addViewportTag: false, // 移动端已有 viewport
            adaptIframeHeight: true,
          })
          .on('idCheck.stepCompleted', (payload: any) => {
            console.debug('[SumSub] Step completed:', payload);
            if (payload?.stepCode === 'ID_DOCUMENT_CHECK') {
              updateStepStatus('document', 'completed');
              updateStepStatus('selfie', 'in_progress');
              setCurrentStep(2);
            } else if (payload?.stepCode === 'SELFIE_CHECK') {
              updateStepStatus('selfie', 'completed');
              updateStepStatus('review', 'in_progress');
              setCurrentStep(3);
            }
          })
          .on('idCheck.onError', (error: any) => {
            console.error('[SumSub] Error:', error);
            toast.error(t('kyc.errors.sdkError'));
          })
          .build();

        // 将 SDK 挂载到容器
        sdkInstance.launch(sdkContainerRef.current);
      } catch (err) {
        console.error('[SumSub] SDK init failed:', err);
        // SDK 加载失败时显示降级 UI
        setSdkLoaded(false);
        setError(t('kyc.errors.sdkLoadFailed'));
      }
    };

    initSdk();

    return () => {
      if (sdkInstance) {
        try {
          sdkInstance.destroy();
        } catch {
          // 忽略销毁错误
        }
      }
    };
  }, [sdkLoaded, kycConfig, i18n.language]);

  // ============================================================
  // 工具方法
  // ============================================================

  const updateStepStatus = (stepKey: string, status: KycStep['status']) => {
    setSteps((prev) =>
      prev.map((s) => (s.key === stepKey ? { ...s, status } : s)),
    );
  };

  const updateAllStepsCompleted = () => {
    setSteps((prev) => prev.map((s) => ({ ...s, status: 'completed' as const })));
  };

  const handleRetry = () => {
    setRetryCount((c) => c + 1);
    setError(null);
    setSteps(kycSteps);
    setCurrentStep(0);
    initKyc();
  };

  const getStatusVariant = (status: KycStep['status']) => {
    switch (status) {
      case 'completed': return 'success';
      case 'in_progress': return 'warning';
      case 'failed': return 'error';
      default: return 'default';
    }
  };

  // ============================================================
  // 渲染
  // ============================================================

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-blue-50 px-4 py-6 pb-24">
      {/* 页面标题 */}
      <div className="mb-6">
        <h1 className="text-xl font-bold text-gray-900">{t('kyc.title')}</h1>
        <p className="text-sm text-gray-500 mt-1">
          {t('kyc.subtitle')}
        </p>
      </div>

      {/* 当前状态展示 */}
      {kycStatus && (
        <Card className="mb-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600">{t('kyc.status.current')}</span>
            <StatusBadge
              variant={
                kycStatus.kycStatus === 'approved'
                  ? 'success'
                  : kycStatus.kycStatus === 'rejected'
                    ? 'error'
                    : kycStatus.kycStatus === 'reviewing'
                      ? 'warning'
                      : 'default'
              }
            >
              {kycStatus.kycStatus === 'unverified' && t('kyc.status.unverified')}
              {kycStatus.kycStatus === 'pending' && t('kyc.status.pending')}
              {kycStatus.kycStatus === 'reviewing' && t('kyc.status.reviewing')}
              {kycStatus.kycStatus === 'approved' && t('kyc.status.approved')}
              {kycStatus.kycStatus === 'rejected' && t('kyc.status.rejected')}
              {kycStatus.kycStatus === 'expired' && t('kyc.status.expired')}
            </StatusBadge>
          </div>

          {/* 风险等级 */}
          {kycStatus.riskLevel && (
            <div className="mt-2 flex items-center gap-2 text-xs text-gray-500">
              <span>{t('kyc.status.riskLevel')}:</span>
              <StatusBadge
                variant={
                  kycStatus.riskLevel === 'low'
                    ? 'success'
                    : kycStatus.riskLevel === 'medium'
                      ? 'warning'
                      : 'error'
                }
              >
                {kycStatus.riskLevel.toUpperCase()}
              </StatusBadge>
            </div>
          )}
        </Card>
      )}

      {/* 步骤进度条 */}
      <Card className="mb-4 p-4">
        <div className="space-y-3">
          {steps.map((step, index) => (
            <div
              key={step.key}
              className={`flex items-start gap-3 transition-all ${
                index === currentStep ? 'scale-[1.02]' : 'opacity-60'
              }`}
            >
              {/* 步骤图标圆圈 */}
              <div
                className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-sm ${
                  step.status === 'completed'
                    ? 'bg-green-100 text-green-600'
                    : step.status === 'in_progress'
                      ? 'bg-blue-100 text-blue-600 ring-2 ring-blue-200'
                      : step.status === 'failed'
                        ? 'bg-red-100 text-red-600'
                        : 'bg-gray-100 text-gray-400'
                }`}
              >
                {step.status === 'completed' ? '✓' : step.icon}
              </div>

              {/* 步骤信息 */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className={`text-sm font-medium ${
                    step.status === 'in_progress' ? 'text-blue-700' :
                    step.status === 'completed' ? 'text-green-700' :
                    step.status === 'failed' ? 'text-red-600' : 'text-gray-700'
                  }`}>
                    {step.title}
                  </span>
                  <StatusBadge variant={getStatusVariant(step.status)} size="sm">
                    {step.status === 'pending' && t('kyc.stepStatus.pending')}
                    {step.status === 'in_progress' && t('kyc.stepStatus.inProgress')}
                    {step.status === 'completed' && t('kyc.stepStatus.completed')}
                    {step.status === 'failed' && t('kyc.stepStatus.failed')}
                  </StatusBadge>
                </div>
                <p className="text-xs text-gray-500 mt-0.5">{step.description}</p>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Sumsub WebSDK 容器 */}
      {(loading || sdkLoaded) && (
        <Card className="mb-4 overflow-hidden">
          {loading ? (
            <div className="space-y-3 p-4">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-40 w-full rounded-lg" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <div
              ref={sdkContainerRef}
              id="sumsub-websdk-container"
              style={{ minHeight: '500px', width: '100%' }}
            />
          )}
        </Card>
      )}

      {/* 错误提示与重试 */}
      {error && (
        <Card className="mb-4 border-red-200 bg-red-50">
          <p className="text-sm text-red-700 mb-3">{error}</p>
          <GradientButton onClick={handleRetry} fullWidth size="sm">
            {t('kyc.actions.retry', { count: retryCount + 1 })}
          </GradientButton>
        </Card>
      )}

      {/* 操作按钮区 */}
      {!loading && kycStatus?.kycStatus === 'rejected' && (
        <GradientButton
          onClick={handleRetry}
          fullWidth
          size="lg"
        >
          {t('kyc.actions.reapply')}
        </GradientButton>
      )}

      {/* 底部提示信息 */}
      <div className="mt-6 px-2">
        <div className="bg-blue-50 rounded-lg p-3 text-xs text-blue-700 space-y-1.5">
          <p className="font-medium">📌 {t('kyc.notice.title')}</p>
          <ul className="list-disc list-inside space-y-1 text-blue-600">
            <li>{t('kyc.notice.item1')}</li>
            <li>{t('kyc.notice.item2')}</li>
            <li>{t('kyc.notice.item3')}</li>
            <li>{t('kyc.notice.item4')}</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default KycVerify;
