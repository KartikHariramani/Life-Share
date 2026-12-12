import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/common/Navbar';
import { Footer } from './components/common/Footer';
import { NetworkBanner } from './components/pwa/NetworkBanner';
import { InstallPrompt } from './components/pwa/InstallPrompt';
import { MobileBottomNav } from './components/pwa/MobileBottomNav';
import { LoginRequiredModal } from './components/auth/LoginRequiredModal';
import { RegistrationModal } from './components/campaigns/RegistrationModal';
import { Campaign } from './types';

// Pages
import { LandingPage } from './pages/LandingPage';
import { CampaignsPage } from './pages/CampaignsPage';
import { CampaignDetailPage } from './pages/CampaignDetailPage';
import { HowItWorksPage } from './pages/HowItWorksPage';
import { AboutPage } from './pages/AboutPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DonorDashboard } from './pages/DonorDashboard';
import { OrganizerDashboard } from './pages/OrganizerDashboard';
import { AdminDashboard } from './pages/AdminDashboard';
import { VolunteerScannerPage } from './pages/VolunteerScannerPage';

const AppContent: React.FC = () => {
  const { user } = useAuth();
  const [currentTab, setCurrentTab] = useState<string>('landing');
  const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null);

  // Centralized Donation Drive registration & auth redirect state
  const [authPromptCampaign, setAuthPromptCampaign] = useState<Campaign | null>(null);
  const [pendingCampaignAfterAuth, setPendingCampaignAfterAuth] = useState<Campaign | null>(null);
  const [activeRegCampaign, setActiveRegCampaign] = useState<Campaign | null>(null);

  const handleRequestRegistration = (campaign: Campaign) => {
    if (!user) {
      setAuthPromptCampaign(campaign);
      return;
    }
    setActiveRegCampaign(campaign);
  };

  const handleAuthSuccess = (fallbackTab: string) => {
    if (pendingCampaignAfterAuth) {
      const target = pendingCampaignAfterAuth;
      setPendingCampaignAfterAuth(null);
      setSelectedCampaign(target);
      setCurrentTab('campaign_detail');
      setActiveRegCampaign(target);
      return;
    }
    setCurrentTab(fallbackTab);
  };

  const renderActivePage = () => {
    switch (currentTab) {
      case 'landing':
        return (
          <LandingPage
            setCurrentTab={setCurrentTab}
            setSelectedCampaign={setSelectedCampaign}
            onRequestRegistration={handleRequestRegistration}
          />
        );
      case 'campaigns':
        return (
          <CampaignsPage
            setCurrentTab={setCurrentTab}
            setSelectedCampaign={setSelectedCampaign}
            onRequestRegistration={handleRequestRegistration}
          />
        );
      case 'campaign_detail':
        return (
          <CampaignDetailPage
            campaign={selectedCampaign}
            setCurrentTab={setCurrentTab}
            onRequestRegistration={handleRequestRegistration}
          />
        );
      case 'how-it-works':
        return <HowItWorksPage setCurrentTab={setCurrentTab} />;
      case 'about':
        return <AboutPage />;
      case 'privacy':
        return <PrivacyPage />;
      case 'login':
        return (
          <LoginPage
            setCurrentTab={setCurrentTab}
            onAuthSuccess={() => handleAuthSuccess('landing')}
          />
        );
      case 'register':
        return (
          <RegisterPage
            setCurrentTab={setCurrentTab}
            onAuthSuccess={(role) => handleAuthSuccess(role || 'donor')}
          />
        );
      case 'donor':
        if (!user) return <LoginPage setCurrentTab={setCurrentTab} onAuthSuccess={() => handleAuthSuccess('donor')} />;
        return <DonorDashboard setCurrentTab={setCurrentTab} />;
      case 'organizer':
        if (!user) return <LoginPage setCurrentTab={setCurrentTab} onAuthSuccess={() => handleAuthSuccess('organizer')} />;
        if (user.role !== 'organizer') {
          return (
            <LandingPage
              setCurrentTab={setCurrentTab}
              setSelectedCampaign={setSelectedCampaign}
              onRequestRegistration={handleRequestRegistration}
            />
          );
        }
        return <OrganizerDashboard />;
      case 'admin':
        if (!user || user.role !== 'admin') {
          return <LoginPage setCurrentTab={setCurrentTab} onAuthSuccess={() => handleAuthSuccess('admin')} />;
        }
        return <AdminDashboard />;
      case 'volunteer':
        if (!user || user.role !== 'volunteer') {
          return <LoginPage setCurrentTab={setCurrentTab} onAuthSuccess={() => handleAuthSuccess('volunteer')} />;
        }
        return <VolunteerScannerPage />;
      default:
        return (
          <LandingPage
            setCurrentTab={setCurrentTab}
            setSelectedCampaign={setSelectedCampaign}
            onRequestRegistration={handleRequestRegistration}
          />
        );
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 selection:bg-brand-500 selection:text-white">
      {/* Primary Navigation */}
      <Navbar currentTab={currentTab} setCurrentTab={setCurrentTab} />

      {/* Offline & Safe SW Update Status Banner */}
      <NetworkBanner />

      {/* Main Viewport */}
      <main className="flex-1 pb-16 md:pb-0">
        {renderActivePage()}
      </main>

      {/* Public Healthcare Governance Footer */}
      <Footer setCurrentTab={setCurrentTab} />

      {/* Controlled PWA Install Prompt */}
      <InstallPrompt />

      {/* App-like Mobile Bottom Navigation */}
      <MobileBottomNav currentTab={currentTab} setCurrentTab={setCurrentTab} />

      {/* Login-Required Modal for Unauthenticated Registration Attempts */}
      {authPromptCampaign && (
        <LoginRequiredModal
          campaignName={authPromptCampaign.name}
          onClose={() => setAuthPromptCampaign(null)}
          onLogin={() => {
            setPendingCampaignAfterAuth(authPromptCampaign);
            setAuthPromptCampaign(null);
            setCurrentTab('login');
          }}
          onRegister={() => {
            setPendingCampaignAfterAuth(authPromptCampaign);
            setAuthPromptCampaign(null);
            setCurrentTab('register');
          }}
        />
      )}

      {/* Protected Donation Drive Registration Modal */}
      {activeRegCampaign && user && (
        <RegistrationModal
          campaign={activeRegCampaign}
          onClose={() => setActiveRegCampaign(null)}
          onSuccess={() => {
            setActiveRegCampaign(null);
            setCurrentTab('donor');
          }}
        />
      )}
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
