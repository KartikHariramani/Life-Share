import React, { useState, useEffect } from 'react';
import { Campaign } from '../types';
import { campaignService } from '../services/api';
import { CampaignCard } from '../components/campaigns/CampaignCard';
import { RegistrationModal } from '../components/campaigns/RegistrationModal';
import {
  Heart,
  ArrowRight,
  CheckCircle2,
  Users,
  Calendar,
  ShieldCheck,
  QrCode,
  Zap,
  Bell,
  ChevronRight,
  ChevronLeft,
  TrendingUp,
  Droplet,
  Smartphone,
} from 'lucide-react';

const heroImages = [
  '/images/WhatsApp Image 2026-09-11 at 4.23.51 PM.jpeg',
  '/images/WhatsApp Image 2026-09-16 at 8.13.17 AM (1).jpeg',
  '/images/WhatsApp Image 2026-09-16 at 8.13.17 AM.jpeg',
];

// Standard factual ABO/Rh red blood cell compatibility reference
const bloodCompatibility: Record<string, { donateTo: string[]; receiveFrom: string[]; note: string }> = {
  'O-': { donateTo: ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'], receiveFrom: ['O-'], note: 'Universal Red Cell Donor' },
  'O+': { donateTo: ['O+', 'A+', 'B+', 'AB+'], receiveFrom: ['O-', 'O+'], note: 'Most common blood group' },
  'A-': { donateTo: ['A-', 'A+', 'AB-', 'AB+'], receiveFrom: ['O-', 'A-'], note: 'Compatible with A & AB recipients' },
  'A+': { donateTo: ['A+', 'AB+'], receiveFrom: ['O-', 'O+', 'A-', 'A+'], note: 'High demand in hospital care' },
  'B-': { donateTo: ['B-', 'B+', 'AB-', 'AB+'], receiveFrom: ['O-', 'B-'], note: 'Rare & vital for B/AB patients' },
  'B+': { donateTo: ['B+', 'AB+'], receiveFrom: ['O-', 'O+', 'B-', 'B+'], note: 'Common across South Asia' },
  'AB-': { donateTo: ['AB-', 'AB+'], receiveFrom: ['O-', 'A-', 'B-', 'AB-'], note: 'Rarest ABO/Rh blood group' },
  'AB+': { donateTo: ['AB+'], receiveFrom: ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'], note: 'Universal Red Cell Recipient' },
};

const bloodGroups = Object.keys(bloodCompatibility);

interface LandingPageProps {
  setCurrentTab: (tab: string) => void;
  setSelectedCampaign: (c: Campaign) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ setCurrentTab, setSelectedCampaign }) => {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loadingCampaigns, setLoadingCampaigns] = useState(true);
  const [selectedRegCamp, setSelectedRegCamp] = useState<Campaign | null>(null);
  const [currentImageIdx, setCurrentImageIdx] = useState(0);
  const [selectedBloodGroup, setSelectedBloodGroup] = useState<string>('O-');

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentImageIdx((prev) => (prev + 1) % heroImages.length);
    }, 4500);
    return () => clearInterval(interval);
  }, []);

  const nextImage = () => setCurrentImageIdx((prev) => (prev + 1) % heroImages.length);
  const prevImage = () => setCurrentImageIdx((prev) => (prev - 1 + heroImages.length) % heroImages.length);

  useEffect(() => {
    setLoadingCampaigns(true);
    campaignService
      .getPublicCampaigns()
      .then((data) => setCampaigns(data))
      .catch((err) => console.error('Failed to fetch campaigns:', err))
      .finally(() => setLoadingCampaigns(false));
  }, []);

  const totalCampaigns = campaigns.length;
  const totalTargetCapacity = campaigns.reduce((acc, c) => acc + (c.target_count || 0), 0);
  const totalRegistered = campaigns.reduce((acc, c) => acc + (c.registered_count || 0), 0);
  const totalAttended = campaigns.reduce((acc, c) => acc + (c.attended_count || 0), 0);
  const activeCompat = bloodCompatibility[selectedBloodGroup];

  return (
    <div className="space-y-24 pb-24 bg-slate-50">
      {/* 1. HERO SECTION */}
      <section className="relative pt-24 pb-28 lg:pt-28 lg:pb-32 overflow-hidden bg-gradient-to-b from-white via-rose-50/40 to-slate-50 border-b border-slate-100">
        <div className="absolute -top-32 right-0 w-[520px] h-[520px] rounded-full bg-rose-100/50 blur-3xl pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 flex flex-col lg:flex-row items-center justify-between gap-12">
          <div className="lg:w-3/5 space-y-7 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-brand-50 text-brand-700 text-xs font-bold tracking-wider uppercase border border-brand-200/70 shadow-sm">
              <Droplet className="w-3.5 h-3.5 fill-brand-600" />
              <span>Rakt Setu · Connecting Lives, One Drop at a Time</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900 tracking-tight leading-[1.08]">
              Be the bridge between <span className="text-brand-600">intention</span> and a life saved.
            </h1>

            <p className="text-base sm:text-lg text-slate-600 max-w-2xl mx-auto lg:mx-0 leading-relaxed">
              Rakt Setu brings together donors, organizers, volunteers, and administrators on one consent-first platform—combining ML turnout prediction, automated Telegram reminders, dynamic waitlist rebalancing, and single-use QR check-ins.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3.5 pt-2">
              <button
                onClick={() => setCurrentTab('campaigns')}
                className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold shadow-lg shadow-brand-600/25 transition-all hover:-translate-y-0.5 flex items-center justify-center gap-2 text-sm"
              >
                <span>Find a Blood Drive</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => setCurrentTab('register')}
                className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-white text-slate-900 border border-slate-300 font-bold hover:bg-rose-50 hover:border-brand-300 transition-all hover:-translate-y-0.5 flex items-center justify-center gap-2 text-sm"
              >
                <Heart className="w-4 h-4 text-brand-600" />
                <span>Become a Donor</span>
              </button>
            </div>
          </div>

          {/* Hero Slideshow */}
          <div className="lg:w-2/5 w-full max-w-md lg:max-w-none">
            <div className="relative w-full aspect-[4/5] rounded-3xl overflow-hidden shadow-2xl shadow-slate-900/15 border-4 border-white bg-slate-900 group">
              {heroImages.map((src, idx) => (
                <img
                  key={src}
                  src={src}
                  alt={`Rakt Setu Blood Donation Drive ${idx + 1}`}
                  className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ease-in-out ${
                    idx === currentImageIdx ? 'opacity-100 z-10' : 'opacity-0 z-0'
                  }`}
                />
              ))}
              <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-slate-950/75 to-transparent z-10 pointer-events-none" />

              <div className="absolute inset-0 z-20 flex items-center justify-between px-3 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={prevImage}
                  aria-label="Previous image"
                  className="w-9 h-9 rounded-full bg-white/85 hover:bg-white text-slate-900 flex items-center justify-center shadow-md backdrop-blur-sm"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  onClick={nextImage}
                  aria-label="Next image"
                  className="w-9 h-9 rounded-full bg-white/85 hover:bg-white text-slate-900 flex items-center justify-center shadow-md backdrop-blur-sm"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>

              <div className="absolute bottom-5 left-0 right-0 z-20 flex justify-center gap-2">
                {heroImages.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setCurrentImageIdx(idx)}
                    aria-label={`Go to slide ${idx + 1}`}
                    className={`h-2 rounded-full transition-all ${
                      idx === currentImageIdx ? 'w-7 bg-white' : 'w-2 bg-white/50 hover:bg-white/80'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. LIVE BACKEND STATISTICS */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 -mt-16 relative z-20">
        <div className="bg-white rounded-3xl shadow-xl shadow-slate-200/60 border border-slate-200/70 p-6 sm:p-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            <div className="p-2">
              <p className="text-3xl sm:text-4xl font-extrabold text-slate-900">
                {loadingCampaigns ? '—' : totalCampaigns}
              </p>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mt-1.5">Verified Campaigns</p>
            </div>
            <div className="p-2">
              <p className="text-3xl sm:text-4xl font-extrabold text-brand-600">
                {loadingCampaigns ? '—' : totalTargetCapacity}
              </p>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mt-1.5">Target Capacity</p>
            </div>
            <div className="p-2">
              <p className="text-3xl sm:text-4xl font-extrabold text-slate-900">
                {loadingCampaigns ? '—' : totalRegistered}
              </p>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mt-1.5">Active Registrations</p>
            </div>
            <div className="p-2">
              <p className="text-3xl sm:text-4xl font-extrabold text-emerald-600">
                {loadingCampaigns ? '—' : totalAttended}
              </p>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mt-1.5">Verified Check-ins</p>
            </div>
          </div>
          <p className="text-center text-[11px] text-slate-400 mt-4 pt-3 border-t border-slate-100">
            Live metrics fetched directly from the Rakt Setu backend database.
          </p>
        </div>
      </section>

      {/* 3. ACTIVE CAMPAIGN DISCOVERY */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-brand-600">Live Drives</span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 mt-1">Find a Campaign Near You</h2>
            <p className="text-slate-500 mt-2">Choose a verified drive and reserve a 30-minute time slot.</p>
          </div>
          <button
            onClick={() => setCurrentTab('campaigns')}
            className="text-brand-600 font-bold text-sm flex items-center gap-1.5 hover:text-brand-700 transition-colors"
          >
            View All Campaigns <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {loadingCampaigns ? (
            [1, 2, 3].map((n) => (
              <div key={n} className="h-72 rounded-2xl bg-white border border-slate-200 animate-pulse" />
            ))
          ) : campaigns.length === 0 ? (
            <div className="col-span-full p-12 text-center bg-white rounded-3xl border border-slate-200 shadow-sm text-slate-500">
              <Droplet className="w-12 h-12 text-rose-200 mx-auto mb-3" />
              <p className="text-lg font-bold text-slate-800">No live campaigns right now</p>
              <p className="text-sm mt-1">Check back soon or sign up as an organizer to launch a verified drive.</p>
            </div>
          ) : (
            campaigns.slice(0, 3).map((camp) => (
              <CampaignCard
                key={camp.id}
                campaign={camp}
                onSelect={(c) => {
                  setSelectedCampaign(c);
                  setCurrentTab('campaign_detail');
                }}
                onQuickRegister={(c) => setSelectedRegCamp(c)}
              />
            ))
          )}
        </div>
      </section>

      {/* 4. HOW RAKT SETU WORKS */}
      <section className="bg-white py-20 border-y border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <span className="text-xs font-bold uppercase tracking-wider text-brand-600">Simple & Transparent</span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 mt-1">How Rakt Setu Works</h2>
            <p className="text-slate-500 mt-3 text-base max-w-xl mx-auto">
              A seamless four-step journey that turns donor intention into verified attendance.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 relative">
            {[
              { num: '01', title: 'Discover', desc: 'Browse admin-verified blood donation drives near you.', icon: Heart },
              { num: '02', title: 'Reserve Slot', desc: 'Book a convenient 30-minute window with explicit consent.', icon: Calendar },
              { num: '03', title: 'Stay Connected', desc: 'Receive timely Telegram reminders & waitlist promotions.', icon: Bell },
              { num: '04', title: 'QR Check-in', desc: 'Show your single-use QR pass for instant verified entry.', icon: QrCode },
            ].map((step) => (
              <div
                key={step.num}
                className="relative bg-slate-50 rounded-2xl p-6 border border-slate-200/80 hover:border-brand-200 hover:shadow-lg hover:-translate-y-1 transition-all duration-300"
              >
                <div className="flex items-center justify-between mb-5">
                  <div className="w-12 h-12 rounded-xl bg-brand-50 border border-brand-100 flex items-center justify-center">
                    <step.icon className="w-6 h-6 text-brand-600" />
                  </div>
                  <span className="text-2xl font-black text-slate-200">{step.num}</span>
                </div>
                <h3 className="text-lg font-bold text-slate-900 mb-1.5">{step.title}</h3>
                <p className="text-slate-600 text-sm leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. INTERACTIVE BLOOD GROUP COMPATIBILITY */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-8 sm:p-10">
          <div className="text-center max-w-2xl mx-auto mb-8">
            <span className="text-xs font-bold uppercase tracking-wider text-brand-600">Educational Reference</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              Blood Group Compatibility Guide
            </h2>
            <p className="text-sm text-slate-500 mt-2">
              Select a blood group to view standard red blood cell compatibility. Final medical eligibility is always determined by certified clinicians at the drive.
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-2.5 mb-8">
            {bloodGroups.map((bg) => (
              <button
                key={bg}
                onClick={() => setSelectedBloodGroup(bg)}
                className={`w-14 h-12 rounded-xl font-extrabold text-sm transition-all border ${
                  selectedBloodGroup === bg
                    ? 'bg-brand-600 text-white border-brand-600 shadow-md shadow-brand-600/25 scale-105'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-brand-300 hover:bg-rose-50'
                }`}
              >
                {bg}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="p-5 rounded-2xl bg-brand-50/70 border border-brand-100 text-center flex flex-col justify-center">
              <p className="text-xs font-bold uppercase tracking-wider text-brand-700">Selected Group</p>
              <p className="text-5xl font-black text-brand-600 my-2">{selectedBloodGroup}</p>
              <p className="text-xs font-medium text-brand-800">{activeCompat.note}</p>
            </div>

            <div className="p-5 rounded-2xl bg-emerald-50/60 border border-emerald-200/70">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 mb-3">
                Can Donate To
              </p>
              <div className="flex flex-wrap gap-2">
                {activeCompat.donateTo.map((g) => (
                  <span key={g} className="px-3 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-800 font-bold text-xs shadow-sm">
                    {g}
                  </span>
                ))}
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-sky-50/60 border border-sky-200/70">
              <p className="text-xs font-bold uppercase tracking-wider text-sky-700 mb-3">
                Can Receive From
              </p>
              <div className="flex flex-wrap gap-2">
                {activeCompat.receiveFrom.map((g) => (
                  <span key={g} className="px-3 py-1 rounded-lg bg-white border border-sky-200 text-sky-800 font-bold text-xs shadow-sm">
                    {g}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. INTELLIGENCE & DYNAMIC QUEUE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-slate-900 text-white rounded-3xl overflow-hidden shadow-2xl">
          <div className="grid grid-cols-1 lg:grid-cols-2">
            <div className="p-9 sm:p-12 lg:p-14 flex flex-col justify-center">
              <span className="text-rose-400 font-bold tracking-wider uppercase text-xs mb-3 block">
                Smart Mobilisation Layer
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold mb-5 leading-tight">
                From Intention to Verified Attendance.
              </h2>
              <p className="text-slate-300 text-base leading-relaxed mb-8">
                Rakt Setu pairs machine-learning turnout scoring with autonomous queue rebalancing so empty slots from cancellations are automatically filled by waitlisted donors.
              </p>

              <div className="space-y-5">
                <div className="flex items-start gap-4">
                  <div className="p-2.5 bg-white/10 rounded-xl flex-shrink-0">
                    <TrendingUp className="w-5 h-5 text-rose-400" />
                  </div>
                  <div>
                    <h4 className="text-base font-bold">ML Attendance Prediction</h4>
                    <p className="text-slate-400 text-sm mt-0.5">
                      Scikit-Learn evaluates booking signals to forecast realistic slot turnout for organizers.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="p-2.5 bg-white/10 rounded-xl flex-shrink-0">
                    <Zap className="w-5 h-5 text-rose-400" />
                  </div>
                  <div>
                    <h4 className="text-base font-bold">Dynamic Queue Engine</h4>
                    <p className="text-slate-400 text-sm mt-0.5">
                      Cancellations immediately promote the highest-scored waitlisted donor and send an alert.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-slate-800/70 p-8 sm:p-12 border-t lg:border-t-0 lg:border-l border-white/10 flex flex-col justify-center">
              <div className="bg-slate-950/90 rounded-2xl p-6 border border-white/10">
                <p className="text-xs font-bold text-slate-400 mb-5 uppercase tracking-wider">
                  Dynamic Queue Workflow
                </p>
                <div className="space-y-4">
                  <div className="flex items-center gap-3.5">
                    <div className="w-8 h-8 rounded-full bg-rose-500/20 flex items-center justify-center shrink-0">
                      <div className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                    </div>
                    <div className="bg-white/5 p-3 rounded-xl flex-1">
                      <p className="text-[11px] text-slate-400">Confirmed Slot</p>
                      <p className="text-sm font-bold line-through text-slate-300">Cancellation Detected</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3.5">
                    <div className="w-8 h-8 rounded-full bg-amber-500/20 flex items-center justify-center shrink-0">
                      <Zap className="w-4 h-4 text-amber-400" />
                    </div>
                    <div className="bg-amber-500/10 p-3 rounded-xl flex-1 border border-amber-500/20">
                      <p className="text-[11px] text-amber-300">ML Ranking Triggered</p>
                      <p className="text-sm font-bold text-white">Scoring Waitlisted Candidates</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3.5">
                    <div className="w-8 h-8 rounded-full bg-emerald-500/20 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    </div>
                    <div className="bg-emerald-500/10 p-3 rounded-xl flex-1 border border-emerald-500/25">
                      <p className="text-[11px] text-emerald-300">Top Candidate</p>
                      <p className="text-sm font-bold text-white">PROMOTED & NOTIFIED</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. ROLE ECOSYSTEM */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <span className="text-xs font-bold uppercase tracking-wider text-brand-600">Role-Based Platform</span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
            Built for Every Stakeholder in a Drive
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { icon: Heart, role: 'Donor', desc: 'Discover drives, book time slots, manage 2-tier consent, and access your digital QR pass.' },
            { icon: Users, role: 'Organizer', desc: 'Launch campaigns, view live turnout analytics, track slot occupancy, and query the AI assistant.' },
            { icon: QrCode, role: 'Volunteer', desc: 'Scan single-use donor QR passes with instant anti-duplicate check-in verification.' },
            { icon: ShieldCheck, role: 'Admin', desc: 'Approve or reject pending campaigns, manage user roles, and inspect immutable audit logs.' },
          ].map(({ icon: Icon, role, desc }) => (
            <div key={role} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
              <div className="w-11 h-11 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center mb-4">
                <Icon className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-1.5">{role}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 8. TELEGRAM & QR EXPERIENCE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="bg-white rounded-3xl p-8 sm:p-10 border border-slate-200 shadow-sm text-center flex flex-col items-center justify-center">
            <div className="w-14 h-14 bg-sky-50 text-sky-600 rounded-2xl flex items-center justify-center mb-5">
              <Smartphone className="w-7 h-7" />
            </div>
            <h3 className="text-2xl font-bold text-slate-900 mb-2">Smart Telegram Alerts</h3>
            <p className="text-sm text-slate-500 mb-7 max-w-sm">
              Consent-gated reminders and instant waitlist promotion updates directly on Telegram.
            </p>

            <div className="bg-slate-50 rounded-2xl p-4 w-full max-w-xs text-left border border-slate-200 relative overflow-hidden">
              <div className="absolute top-0 left-0 w-1 h-full bg-sky-500" />
              <p className="text-xs font-bold text-sky-600 mb-1">Rakt Setu Bot</p>
              <p className="text-sm text-slate-800 font-medium mb-2.5">Reminder: Your donation drive is tomorrow.</p>
              <div className="text-xs text-slate-500 space-y-1 mb-3.5">
                <p>Slot confirmation &amp; QR pass ready in your dashboard.</p>
              </div>
              <div className="flex gap-2">
                <div className="flex-1 py-1.5 bg-sky-100 text-sky-700 text-xs text-center font-bold rounded-lg">Confirm</div>
                <div className="flex-1 py-1.5 bg-slate-200 text-slate-700 text-xs text-center font-bold rounded-lg">Cancel</div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-8 sm:p-10 border border-slate-200 shadow-sm text-center flex flex-col items-center justify-center">
            <div className="w-14 h-14 bg-brand-50 text-brand-600 rounded-2xl flex items-center justify-center mb-5">
              <QrCode className="w-7 h-7" />
            </div>
            <h3 className="text-2xl font-bold text-slate-900 mb-2">Fast QR Check-in</h3>
            <p className="text-sm text-slate-500 mb-7 max-w-sm">
              Show your cryptographic single-use QR pass at the venue for instant verified attendance.
            </p>

            <div className="bg-slate-50 rounded-2xl p-6 w-full max-w-xs text-center border border-slate-200">
              <div className="w-28 h-28 mx-auto bg-white p-2.5 rounded-xl border border-slate-200 shadow-sm mb-3">
                <QrCode className="w-full h-full text-slate-800" />
              </div>
              <p className="text-sm font-bold text-slate-900">Scan to Check In</p>
              <div className="inline-flex items-center gap-1 mt-2 text-emerald-700 text-xs font-bold px-2.5 py-1 bg-emerald-50 border border-emerald-200 rounded-full">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Single-Use Verified Pass
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 9. FINAL CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative bg-gradient-to-br from-brand-700 via-brand-600 to-rose-600 text-white rounded-3xl overflow-hidden px-6 py-16 sm:py-20 text-center shadow-2xl shadow-brand-900/20">
          <div className="relative z-10 max-w-2xl mx-auto">
            <Droplet className="w-11 h-11 text-white/70 mx-auto mb-5" />
            <h2 className="text-3xl sm:text-5xl font-extrabold mb-5 tracking-tight">
              Your Drop Creates a Ripple.
            </h2>
            <p className="text-rose-100 text-base sm:text-lg leading-relaxed mb-8">
              One registration becomes one confirmed slot. One confirmed slot becomes a verified arrival. Join Rakt Setu today.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                onClick={() => setCurrentTab('campaigns')}
                className="px-8 py-3.5 rounded-xl bg-white text-brand-700 font-extrabold text-sm hover:bg-rose-50 transition-all shadow-xl"
              >
                Explore Live Campaigns
              </button>
              <button
                onClick={() => setCurrentTab('register')}
                className="px-8 py-3.5 rounded-xl bg-brand-800/60 border border-white/25 text-white font-bold text-sm hover:bg-brand-800 transition-all"
              >
                Create Account
              </button>
            </div>
          </div>
        </div>
      </section>

      {selectedRegCamp && (
        <RegistrationModal
          campaign={selectedRegCamp}
          onClose={() => setSelectedRegCamp(null)}
          onSuccess={() => {
            setSelectedRegCamp(null);
            setCurrentTab('donor');
          }}
        />
      )}
    </div>
  );
};
