import { Routes, Route } from 'react-router-dom';
import { useState, useEffect } from 'react';
import MobileLayout from '@/components/layout/MobileLayout';
import ErrorBoundary from '@/components/ErrorBoundary';
import InstallBanner from '@/components/InstallBanner';
import { AuthGuard, GuestGuard } from '@/lib/auth-guard';

// App Tab Pages
import Home from '@/pages/app/Home';
import Discover from '@/pages/app/Discover';
import Services from '@/pages/app/Services';
import AiBrain from '@/pages/app/AiBrain';
import Profile from '@/pages/app/Profile';

// Sub Pages
import TaxCalculator from '@/pages/sub/TaxCalculator';
import TaxCalculatorSplit from '@/pages/sub/TaxCalculatorSplit';
import TaxRates from '@/pages/sub/TaxRates';
import TaxFilings from '@/pages/sub/TaxFilings';
import LegalHub from '@/pages/sub/LegalHub';
import VideoCenter from '@/pages/sub/VideoCenter';
import VideoPlayer from '@/pages/sub/VideoPlayer';
import MediaCenter from '@/pages/sub/MediaCenter';
import AiChatDetail from '@/pages/sub/AiChatDetail';
import CompanyRegister from '@/pages/sub/CompanyRegister';
import PaymentConsole from '@/pages/sub/PaymentConsole';
import PaymentConsoleSplit from '@/pages/sub/PaymentConsoleSplit';
import PaymentChannels from '@/pages/sub/PaymentChannels';
import PaymentTransactions from '@/pages/sub/PaymentTransactions';
import BankAccount from '@/pages/sub/BankAccount';
import DlcLevel from '@/pages/sub/DlcLevel';
import DlcLevels from '@/pages/sub/DlcLevels';
import DlcTransactions from '@/pages/sub/DlcTransactions';
import DocumentCenter from '@/pages/sub/DocumentCenter';
import Settings from '@/pages/sub/Settings';
import Notifications from '@/pages/sub/Notifications';
import DidIdentity from '@/pages/sub/DidIdentity';
import AiBusinessCard from '@/pages/sub/AiBusinessCard';
import VmosCloud from '@/pages/sub/VmosCloud';
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import LanguageGuide from '@/pages/LanguageGuide';

export default function App() {
  // 演示模式：自动设置语言，跳过引导页
  // 首次启动检测：没有语言偏好时显示引导页（已禁用，直接设默认值）
  useEffect(() => {
    if (!localStorage.getItem('wopc_locale')) {
      localStorage.setItem('wopc_locale', 'zh-CN');
    }
  }, []);

  return (
    <ErrorBoundary>
      <InstallBanner />
      <Routes>
        {/* Login/Register (full screen) - 已登录用户重定向到首页 */}
        <Route path="/login" element={<GuestGuard><Login /></GuestGuard>} />
        <Route path="/register" element={<GuestGuard><Register /></GuestGuard>} />

        {/* Mobile App Layout - 需要登录 */}
        <Route
          element={
            <AuthGuard>
              <MobileLayout />
            </AuthGuard>
          }
        >
          <Route path="/" element={<Home />} />
          <Route path="/discover" element={<Discover />} />
          <Route path="/services" element={<Services />} />
          <Route path="/ai" element={<AiBrain />} />
          <Route path="/profile" element={<Profile />} />
        </Route>

        {/* Sub Pages (no bottom nav) - 需要登录 */}
        <Route
          element={
            <AuthGuard>
              <MobileLayout showNav={false} />
            </AuthGuard>
          }
        >
          <Route path="/tax-calculator" element={<TaxCalculator />} />
          <Route path="/tax/calculator" element={<TaxCalculatorSplit />} />
          <Route path="/tax/rates" element={<TaxRates />} />
          <Route path="/tax/filings" element={<TaxFilings />} />
          <Route path="/legal-hub" element={<LegalHub />} />
          <Route path="/video-center" element={<VideoCenter />} />
          <Route path="/video/:id" element={<VideoPlayer />} />
          <Route path="/media-center" element={<MediaCenter />} />
          <Route path="/ai-chat/:agentId" element={<AiChatDetail />} />
          <Route path="/company-register" element={<CompanyRegister />} />
          <Route path="/payment-console" element={<PaymentConsole />} />
          <Route path="/payments/console" element={<PaymentConsoleSplit />} />
          <Route path="/payments/channels" element={<PaymentChannels />} />
          <Route path="/payments/transactions" element={<PaymentTransactions />} />
          <Route path="/bank-account" element={<BankAccount />} />
          <Route path="/dlc-level" element={<DlcLevel />} />
          <Route path="/dlc/levels" element={<DlcLevels />} />
          <Route path="/dlc/transactions" element={<DlcTransactions />} />
          <Route path="/documents" element={<DocumentCenter />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/did-identity" element={<DidIdentity />} />
          <Route path="/ai-business-card" element={<AiBusinessCard />} />
          <Route path="/vmos-cloud" element={<VmosCloud />} />
        </Route>
      </Routes>
    </ErrorBoundary>
  );
}
