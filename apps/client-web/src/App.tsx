import { Routes, Route, Navigate } from 'react-router-dom';
import ClientLayout from '@/components/layout/ClientLayout';
import ErrorBoundary from '@/components/ErrorBoundary';
import Login from '@/pages/Login';

// Pages (create stubs for now)
import Workspace from '@/pages/workspace/Dashboard';
import VmosCloud from '@/pages/vmos/VmosCloud';
import VideoUpload from '@/pages/video/VideoUpload';
import LiveStream from '@/pages/live/LiveStream';
import DlcLevel from '@/pages/dlc/DlcLevel';
import AiAssistant from '@/pages/ai/AiAssistant';
import DvsfDividend from '@/pages/dvsf/DvsfDividend';
import OrderCenter from '@/pages/orders/OrderCenter';
import DocumentCenter from '@/pages/documents/DocumentCenter';
import MessageCenter from '@/pages/notifications/MessageCenter';
import AccountSettings from '@/pages/settings/AccountSettings';

export default function App() {
  return (
    <ErrorBoundary>
      <Routes>
        {/* Full-screen login */}
        <Route path="/login" element={<Login />} />

        {/* Main app with sidebar layout */}
        <Route element={<ClientLayout />}>
          <Route path="/workspace" element={<Workspace />} />
          <Route path="/vmos-cloud" element={<VmosCloud />} />
          <Route path="/video-upload" element={<VideoUpload />} />
          <Route path="/live-stream" element={<LiveStream />} />
          <Route path="/dlc-level" element={<DlcLevel />} />
          <Route path="/ai-assistant" element={<AiAssistant />} />
          <Route path="/dvsf-dividend" element={<DvsfDividend />} />
          <Route path="/orders" element={<OrderCenter />} />
          <Route path="/documents" element={<DocumentCenter />} />
          <Route path="/notifications" element={<MessageCenter />} />
          <Route path="/settings" element={<AccountSettings />} />
          <Route path="/" element={<Navigate to="/workspace" replace />} />
        </Route>
      </Routes>
    </ErrorBoundary>
  );
}
