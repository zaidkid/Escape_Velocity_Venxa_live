"use client";

import { useMemo, useRef, useState } from "react";
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, Bell, CalendarDays, Check,
  ChevronDown, CircleHelp, Clock3, Command, FileText, LayoutDashboard,
  Menu, Mic2, MoreHorizontal, Plus, Search, Settings2, Sparkles,
  X,
} from "lucide-react";
import { initialMeetings, navigation, type Meeting, type MeetingStatus } from "@/lib/mock-data";
import { ConsentRecordDialog, LiveTranscriptPanel, RecordingIndicator } from "@/components/recording/recording-controls";
import { useBrowserRecording } from "@/components/recording/use-browser-recording";

type Page = (typeof navigation)[number]["id"];

const navIcons = { Overview: LayoutDashboard, Meetings: CalendarDays, Search, Settings: Settings2 };

function Brand() {
  return <div className="flex items-center gap-2.5"><span className="brand-mark"><Mic2 size={18} strokeWidth={2.5} /></span><span className="text-[19px] font-semibold tracking-[-0.055em] text-[#191a22]">vinxa<span className="text-[#7770f7]">.</span></span></div>;
}

function AvatarStack({ speakers, limit = 3 }: { speakers: Meeting["speakers"]; limit?: number }) {
  const visible = speakers.slice(0, limit);
  return <div className="flex items-center pl-1">{visible.map((person, index) => <span key={person.initials + index} title={person.name} className="avatar" style={{ backgroundColor: person.color, zIndex: visible.length - index }}>{person.initials}</span>)}{speakers.length > limit && <span className="avatar avatar-extra">+{speakers.length - limit}</span>}</div>;
}

function StatusPill({ status }: { status: MeetingStatus }) {
  const ready = status === "Ready";
  const live = status === "In progress";
  return <span className={`status-pill ${ready ? "status-ready" : live ? "status-live" : "status-processing"}`}><span className="status-dot" />{status}</span>;
}

function StatCard({ icon: Icon, label, value, delta, deltaDirection, note, tone }: { icon: typeof Clock3; label: string; value: string; delta: string; deltaDirection: "up" | "down"; note: string; tone: string }) {
  return <article className="stat-card">
    <div className="flex items-center justify-between"><span className={`stat-icon ${tone}`}><Icon size={17} strokeWidth={1.8} /></span><button aria-label={`${label} options`} className="icon-button subtle-icon"><MoreHorizontal size={18} /></button></div>
    <p className="mt-5 text-[13px] font-medium text-[#767987]">{label}</p>
    <div className="mt-1.5 flex items-end justify-between gap-2"><span className="text-[28px] font-semibold tracking-[-0.055em] leading-none text-[#20212a]">{value}</span><span className={`stat-delta ${deltaDirection === "up" ? "delta-up" : "delta-down"}`}>{deltaDirection === "up" ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{delta}</span></div>
    <p className="mt-2.5 text-[11px] text-[#9699a5]">{note}</p>
  </article>;
}

function MeetingRow({ meeting, onOpen }: { meeting: Meeting; onOpen: (meeting: Meeting) => void }) {
  return <button className="meeting-row group w-full text-left" onClick={() => onOpen(meeting)}>
    <span className="meeting-type-icon"><FileText size={17} strokeWidth={1.7} /></span>
    <span className="meeting-name min-w-0"><span className="block truncate text-[13px] font-semibold text-[#292a33] group-hover:text-[#635cf0]">{meeting.title}</span><span className="mt-1 block text-[11px] text-[#999ba6]">{meeting.category} <span className="mx-1">·</span> {meeting.date}</span></span>
    <span className="meeting-avatars"><AvatarStack speakers={meeting.speakers} /></span>
    <span className="meeting-duration"><Clock3 size={13} />{meeting.duration}</span>
    <span className="meeting-status"><StatusPill status={meeting.status} /></span>
    <span className="meeting-arrow"><ArrowRight size={15} /></span>
  </button>;
}

export default function Dashboard() {
  const [activePage, setActivePage] = useState<Page>("Overview");
  const [meetings, setMeetings] = useState(initialMeetings);
  const [query, setQuery] = useState("");
  const [showMeetingDialog, setShowMeetingDialog] = useState(false);
  const [selectedMeeting, setSelectedMeeting] = useState<Meeting | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [settings, setSettings] = useState({ summaries: true, reminders: true, email: false });
  const [recordingTitle, setRecordingTitle] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const activeMeetingIdRef = useRef<string | null>(null);
  const capture = useBrowserRecording((recording) => {
    const activeMeetingId = activeMeetingIdRef.current;
    if (!activeMeetingId) return;
    const minutes = Math.max(1, Math.round(recording.durationSeconds / 60));
    setMeetings((current) => current.map((meeting) => meeting.id === activeMeetingId
      ? { ...meeting, status: "Processing", duration: `${minutes} min`, audioUrl: recording.url, audioType: recording.blob.type }
      : meeting));
    activeMeetingIdRef.current = null;
    setToast("Recording saved in this browser session");
    window.setTimeout(() => setToast(""), 3500);
  });
  const filteredMeetings = useMemo(() => meetings.filter((meeting) => `${meeting.title} ${meeting.category} ${meeting.speakers.map((speaker) => speaker.name).join(" ")}`.toLowerCase().includes(query.toLowerCase())), [meetings, query]);

  function goTo(page: Page) { setActivePage(page); setMobileMenuOpen(false); if (page === "Search") window.setTimeout(() => searchRef.current?.focus(), 50); }
  async function startMeeting(title: string) {
    const id = `m${Date.now()}`;
    const started = await capture.start(title, id);
    if (!started) return;
    activeMeetingIdRef.current = id;
    const newMeeting: Meeting = { id, title, date: "Just now", duration: "00:00", speakers: [{ name: "Alex Morgan", initials: "AM", color: "#e8e5ff" }], status: "In progress", category: "Uncategorized" };
    setMeetings((current) => [newMeeting, ...current]);
    setRecordingTitle(title);
    setShowMeetingDialog(false);
    setActivePage("Meetings");
  }
  function toggleSetting(key: keyof typeof settings) { setSettings((current) => ({ ...current, [key]: !current[key] })); }

  return <div className="app-shell">
    <aside className={`sidebar ${mobileMenuOpen ? "sidebar-open" : ""}`}>
      <div className="sidebar-top"><Brand /><button className="icon-button mobile-close" aria-label="Close navigation" onClick={() => setMobileMenuOpen(false)}><X size={18} /></button></div>
      <button className="workspace-switch"><span className="workspace-avatar">V</span><span className="min-w-0 flex-1 text-left"><span className="block truncate text-xs font-semibold text-[#32333d]">Vinxa workspace</span><span className="mt-0.5 block text-[10px] text-[#a0a2ad]">Pro plan</span></span><ChevronDown size={15} className="text-[#9294a0]" /></button>
      <button className="new-meeting-button" onClick={() => setShowMeetingDialog(true)}><Plus size={16} strokeWidth={2.3} /><span>New meeting</span><span className="shortcut">⌘ N</span></button>
      <p className="nav-label">WORKSPACE</p>
      <nav className="space-y-1" aria-label="Main navigation">{navigation.map(({ id, label }) => { const Icon = navIcons[id]; return <button key={id} onClick={() => goTo(id)} className={`nav-item ${activePage === id ? "nav-item-active" : ""}`}><Icon size={17} strokeWidth={1.8} /><span>{label}</span>{id === "Meetings" && <span className="nav-count">{meetings.length}</span>}</button>; })}</nav>
      <div className="sidebar-spacer" />
      <div className="sidebar-tip"><span className="tip-sparkle"><Sparkles size={15} /></span><p className="mt-3 text-xs font-semibold text-[#3c3b58]">Make every meeting count</p><p className="mt-1 text-[11px] leading-[1.55] text-[#86869a]">Vinxa turns conversations into clear next steps.</p><button onClick={() => { setToast("AI summaries are ready in every completed meeting"); window.setTimeout(() => setToast(""), 3500); }} className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-[#625cf0]">Explore AI features <ArrowRight size={12} /></button></div>
      <button className="help-link" onClick={() => { setToast("Help center is coming soon"); window.setTimeout(() => setToast(""), 3000); }}><CircleHelp size={16} />Help center<span className="help-shortcut">?</span></button>
      <button className="user-profile" onClick={() => setProfileOpen(!profileOpen)}><span className="profile-avatar">AM</span><span className="flex-1 text-left"><span className="block text-xs font-semibold text-[#393a44]">Alex Morgan</span><span className="mt-0.5 block text-[10px] text-[#a0a2ad]">alex@vinxa.ai</span></span><MoreHorizontal size={17} className="text-[#898b96]" /></button>
    </aside>
    {mobileMenuOpen && <button aria-label="Close menu overlay" className="mobile-overlay" onClick={() => setMobileMenuOpen(false)} />}

    <main className="main-area">
      <header className="topbar">
        <div className="flex min-w-0 items-center gap-3"><button className="icon-button menu-trigger" aria-label="Open navigation" onClick={() => setMobileMenuOpen(true)}><Menu size={20} /></button><div className="breadcrumbs"><span>Workspace</span><span className="breadcrumb-separator">/</span><strong>{activePage}</strong></div></div>
        <div className="topbar-actions"><label className="header-search"><Search size={15} className="shrink-0 text-[#a0a1ac]" /><input ref={searchRef} aria-label="Search meetings" value={query} onChange={(e) => setQuery(e.target.value)} onFocus={() => { if (activePage !== "Search") setActivePage("Search"); }} placeholder="Search anything..." /><span className="search-shortcut"><Command size={10} /> K</span></label>
          <div className="relative"><button className={`icon-button notification-button ${notificationsOpen ? "icon-button-active" : ""}`} aria-label="Notifications" aria-expanded={notificationsOpen} onClick={() => { setNotificationsOpen(!notificationsOpen); setProfileOpen(false); }}><Bell size={18} /><span className="notification-dot" /></button>{notificationsOpen && <div className="popover notification-popover"><div className="flex items-center justify-between"><strong className="text-[13px]">Notifications</strong><span className="text-[10px] text-[#9698a3]">1 new</span></div><div className="notification-item mt-3"><span className="notification-icon"><Sparkles size={15} /></span><span><span className="block text-xs font-medium">Your summary is ready</span><span className="mt-1 block text-[10px] text-[#9698a3]">Product roadmap · 12 min ago</span></span></div><button onClick={() => setNotificationsOpen(false)} className="mt-3 w-full border-t border-[#f0f0f4] pt-3 text-center text-[11px] font-medium text-[#6862ed]">Mark all as read</button></div>}</div>
          <button className="header-avatar" aria-label="Open profile menu" aria-expanded={profileOpen} onClick={() => { setProfileOpen(!profileOpen); setNotificationsOpen(false); }}>AM</button>
          {profileOpen && <div className="popover profile-popover"><strong className="block text-xs">Alex Morgan</strong><span className="mt-1 block text-[10px] text-[#9294a0]">Personal workspace</span><button onClick={() => { setProfileOpen(false); goTo("Settings"); }} className="mt-3 w-full border-t border-[#f0f0f4] pt-3 text-left text-xs text-[#5c5e6a]">Account settings</button></div>}
        </div>
      </header>

      <div className="content-wrap">
        {activePage === "Settings" ? <SettingsPage settings={settings} onToggle={toggleSetting} /> : <>
          <div className="page-intro"><div><p className="eyebrow">{activePage === "Meetings" ? "YOUR LIBRARY" : activePage === "Search" ? "FIND ANYTHING" : "THURSDAY, MAY 22, 2025"}</p><h1>{activePage === "Meetings" ? "All meetings" : activePage === "Search" ? "Search your meetings" : <>Good morning, Alex <span className="wave">✳</span></>}</h1><p className="intro-subtitle">{activePage === "Meetings" ? "Everything your team has discussed, all in one place." : activePage === "Search" ? "Find a conversation, decision, or action item in seconds." : "Here’s what’s happening across your workspace."}</p></div><button className="primary-button intro-cta" onClick={() => setShowMeetingDialog(true)}><Plus size={16} strokeWidth={2.2} />Start new meeting</button></div>
          {activePage === "Overview" && <>
            <section className="hero-card"><div className="hero-copy"><span className="hero-kicker"><Sparkles size={13} /> YOUR AI MEETING ASSISTANT</span><h2>Be present.<br /><span>We’ll take notes.</span></h2><p>Record both sides of the call from the browser tab you’re already using.</p><button onClick={() => setShowMeetingDialog(true)} className="hero-button">Start a new meeting <ArrowRight size={15} /></button><div className="hero-proof"><span className="proof-avatars"><i>AM</i><i>SC</i><i>JL</i></span><span>Built for back-to-back calls</span><span className="proof-stars">★★★★★</span></div></div><div className="hero-art" aria-hidden="true"><div className="hero-orbit orbit-one"/><div className="hero-orbit orbit-two"/><div className="hero-glow"/><div className="wave-card"><div className="wave-card-top"><span className="wave-live"><i /> BROWSER AUDIO SESSION</span><span className="wave-time">MIC + TAB</span></div><div className="waveform">{Array.from({ length: 43 }, (_, i) => <i key={i} style={{ height: `${12 + Math.abs(Math.sin(i * 1.71) * Math.cos(i * 0.31)) * 47}px`, opacity: i < 28 ? 0.9 : 0.33 }} />)}</div><div className="wave-card-bottom"><span className="wave-avatar"><Mic2 size={12} /></span><span className="transcript"><i>Dual-source audio</i><span>Mixed locally in your browser</span></span><span className="wave-ai"><Sparkles size={14} /></span></div></div><div className="summary-float"><span><Check size={12} /></span><span><b>Local recording</b><small>Download it when you’re done</small></span></div><div className="ai-orb"><Mic2 size={22} /></div></div><span className="hero-bottom-note">NO BOT. NO INSTALL. JUST YOUR BROWSER.</span></section>
            <section className="stats-grid" aria-label="Meeting statistics"><StatCard icon={CalendarDays} label="Total meetings" value="128" delta="12.8%" deltaDirection="up" note="vs. last month" tone="stat-lilac" /><StatCard icon={Clock3} label="Hours recorded" value="64.5" delta="8.2%" deltaDirection="up" note="vs. last month" tone="stat-blue" /><StatCard icon={Sparkles} label="AI summaries" value="96" delta="4.3%" deltaDirection="up" note="vs. last month" tone="stat-peach" /><StatCard icon={Check} label="Action items" value="342" delta="2.1%" deltaDirection="down" note="vs. last month" tone="stat-mint" /></section>
          </>}
          {activePage === "Overview" && <section className="insight-strip"><span className="insight-icon"><Sparkles size={15} /></span><span className="insight-text"><b>Your team is on a roll.</b> You’ve recorded 18% more meeting insights this month.</span><button onClick={() => goTo("Meetings")} className="insight-link">View insights <ArrowRight size={13} /></button></section>}
          {activePage === "Meetings" && (capture.isRecording || capture.transcriptLines.length > 0 || capture.transcriptionError) && <LiveTranscriptPanel lines={capture.transcriptLines} status={capture.transcriptionStatus} error={capture.transcriptionError} />}
          <section className="meetings-section"><div className="section-heading"><div><div className="flex items-center gap-2"><h2>{activePage === "Search" ? "Search results" : activePage === "Overview" ? "Recent meetings" : "All meetings"}</h2>{activePage === "Search" && query && <span className="result-count">{filteredMeetings.length}</span>}</div><p>{activePage === "Overview" ? "Pick up where your team left off." : activePage === "Search" ? (query ? `Results matching “${query}”` : "Type in the search bar to find a meeting.") : "A shared record of your team’s best thinking."}</p></div><div className="section-actions"><button className="filter-button" onClick={() => { setQuery(""); if (activePage === "Overview") setActivePage("Meetings"); }}><span className="filter-dot" />{activePage === "Overview" ? "This week" : "All time"}<ChevronDown size={14} /></button><button className="view-all-button" onClick={() => goTo("Meetings")}>{activePage === "Overview" ? "View all" : ""}{activePage === "Overview" && <ArrowRight size={14} />}</button></div></div>
            <div className="meeting-list"><div className="meeting-list-head"><span>MEETING</span><span>PEOPLE</span><span>DURATION</span><span>STATUS</span><span /></div>{filteredMeetings.length > 0 ? filteredMeetings.slice(0, activePage === "Overview" ? 4 : undefined).map((meeting) => <MeetingRow key={meeting.id} meeting={meeting} onOpen={setSelectedMeeting} />) : <div className="empty-state"><span className="empty-icon"><Search size={18} /></span><p className="text-sm font-semibold text-[#42434e]">No meetings found</p><p className="mt-1 text-xs text-[#9698a3]">Try another search or clear your query.</p><button onClick={() => setQuery("")} className="mt-3 text-xs font-semibold text-[#625cf0]">Clear search</button></div>}</div>
            <div className="meeting-list-footer"><span>Showing {filteredMeetings.length ? Math.min(filteredMeetings.length, activePage === "Overview" ? 4 : filteredMeetings.length) : 0} of {filteredMeetings.length} meetings</span><button onClick={() => goTo("Meetings")}>See all meetings <ArrowRight size={13} /></button></div>
          </section>
        </>}
        <footer className="page-footer"><span>© 2025 Vinxa, Inc.</span><span className="footer-links"><button onClick={() => { setToast("Privacy information coming soon"); window.setTimeout(() => setToast(""), 3000); }}>Privacy</button><button onClick={() => { setToast("Terms of service coming soon"); window.setTimeout(() => setToast(""), 3000); }}>Terms</button><span className="footer-status"><i /> All systems operational</span></span></footer>
      </div>
    </main>
    {showMeetingDialog && <ConsentRecordDialog onClose={() => { setShowMeetingDialog(false); capture.clearError(); }} onStart={startMeeting} error={capture.error} isStarting={capture.isRequesting} />}
    {capture.isRecording && <RecordingIndicator title={recordingTitle} elapsedSeconds={capture.elapsedSeconds} isStopping={capture.state === "stopping"} transcriptionStatus={capture.transcriptionStatus} onStop={capture.stop} />}
    {selectedMeeting && <MeetingDetail meeting={selectedMeeting} onClose={() => setSelectedMeeting(null)} onFinish={() => { if (selectedMeeting.id === activeMeetingIdRef.current) { capture.stop(); } else { setMeetings((all) => all.map((meeting) => meeting.id === selectedMeeting.id ? { ...meeting, status: "Processing" as const, duration: "1 min" } : meeting)); } setSelectedMeeting(null); }} />}
    {toast && <div className="toast-message"><span><Check size={14} /></span>{toast}<button onClick={() => setToast("")} aria-label="Dismiss"><X size={14} /></button></div>}
  </div>;
}

function MeetingDetail({ meeting, onClose, onFinish }: { meeting: Meeting; onClose: () => void; onFinish: () => void }) {
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section role="dialog" aria-modal="true" aria-labelledby="meeting-detail-title" className="dialog-card"><div className="flex items-start justify-between"><span className="dialog-icon"><FileText size={19} /></span><button className="icon-button" aria-label="Close" onClick={onClose}><X size={18} /></button></div><p className="eyebrow mt-5">{meeting.category} · {meeting.date}</p><h2 id="meeting-detail-title" className="mt-1 text-xl font-semibold tracking-[-0.04em]">{meeting.title}</h2><div className="mt-5 flex items-center gap-3"><AvatarStack speakers={meeting.speakers} limit={5} /><span className="text-xs text-[#858795]">{meeting.speakers.length} participant{meeting.speakers.length !== 1 ? "s" : ""}</span><span className="ml-auto flex items-center gap-1.5 text-xs text-[#858795]"><Clock3 size={14} />{meeting.duration}</span></div><div className="detail-summary mt-5"><span className="flex items-center gap-2 text-xs font-semibold text-[#4f4d89]"><Sparkles size={14} />Live transcription</span><p className="mt-2 text-xs leading-5 text-[#777988]">{meeting.status === "In progress" ? "Your meeting is live. Vinxa is capturing audio from your shared tab and microphone." : meeting.status === "Processing" ? "Your local audio recording is saved. Transcript persistence and meeting notes are part of the next phase." : "Live transcript capture will be available when you start a new meeting."}</p></div>{meeting.audioUrl && <a className="audio-download-link" href={meeting.audioUrl} download={`${meeting.title}.${meeting.audioType?.includes("mp4") ? "m4a" : "webm"}`}><Mic2 size={14} />Download local audio recording</a>}<div className="mt-5 flex justify-end gap-2"><button className="secondary-button" onClick={onClose}>Close</button>{meeting.status === "In progress" && <button className="primary-button" onClick={onFinish}><Check size={15} />End meeting</button>}</div></section></div>;
}

function SettingsPage({ settings, onToggle }: { settings: { summaries: boolean; reminders: boolean; email: boolean }; onToggle: (key: keyof typeof settings) => void }) {
  const options: { key: keyof typeof settings; title: string; description: string }[] = [{ key: "summaries", title: "AI meeting summaries", description: "Automatically generate a summary after each meeting." }, { key: "reminders", title: "Action item reminders", description: "Get a nudge when an action item is coming due." }, { key: "email", title: "Weekly email digest", description: "A Monday recap of your team's meetings and decisions." }];
  return <section className="settings-page"><p className="eyebrow">WORKSPACE PREFERENCES</p><h1>Settings</h1><p className="intro-subtitle">Make Vinxa work the way your team does.</p><div className="settings-card mt-8"><div className="settings-card-heading"><h2>Notifications & AI</h2><p>Choose what you’d like Vinxa to take care of.</p></div>{options.map(({ key, title, description }) => <div key={key} className="setting-row"><span><b>{title}</b><small>{description}</small></span><button className={`toggle ${settings[key] ? "toggle-on" : ""}`} aria-label={`Toggle ${title}`} aria-pressed={settings[key]} onClick={() => onToggle(key)}><span /></button></div>)}</div><div className="settings-card mt-4"><div className="settings-card-heading"><h2>Your workspace</h2><p>Workspace details and membership.</p></div><div className="setting-row"><span><b>Workspace name</b><small>Vinxa workspace</small></span><button className="secondary-button !h-8" onClick={() => window.alert("Workspace name editing will be available soon.")}>Edit</button></div><div className="setting-row"><span><b>Plan</b><small>Pro · 4 team members</small></span><span className="plan-pill">PRO</span></div></div></section>;
}
