export type MeetingStatus = "Ready" | "Processing" | "In progress";

export type Meeting = {
  id: string;
  title: string;
  date: string;
  duration: string;
  speakers: { name: string; initials: string; color: string }[];
  status: MeetingStatus;
  category: string;
  audioUrl?: string;
  audioType?: string;
};

export const initialMeetings: Meeting[] = [
  { id: "m1", title: "Product roadmap — Q3 planning", date: "Today, 10:30 AM", duration: "48 min", speakers: [{ name: "Alex Morgan", initials: "AM", color: "#e8e5ff" }, { name: "Sarah Chen", initials: "SC", color: "#fde8df" }, { name: "Jordan Lee", initials: "JL", color: "#dff3ed" }, { name: "Maya Patel", initials: "MP", color: "#fff0cf" }], status: "Ready", category: "Product" },
  { id: "m2", title: "Design system sync", date: "Today, 9:15 AM", duration: "32 min", speakers: [{ name: "Sarah Chen", initials: "SC", color: "#fde8df" }, { name: "Alex Morgan", initials: "AM", color: "#e8e5ff" }, { name: "Chris Park", initials: "CP", color: "#e5edff" }], status: "Ready", category: "Design" },
  { id: "m3", title: "Weekly team standup", date: "Yesterday, 2:00 PM", duration: "26 min", speakers: [{ name: "Jordan Lee", initials: "JL", color: "#dff3ed" }, { name: "Maya Patel", initials: "MP", color: "#fff0cf" }, { name: "Alex Morgan", initials: "AM", color: "#e8e5ff" }], status: "Processing", category: "Team" },
  { id: "m4", title: "Customer interview — Acme Inc.", date: "Yesterday, 11:00 AM", duration: "54 min", speakers: [{ name: "Maya Patel", initials: "MP", color: "#fff0cf" }, { name: "Chris Park", initials: "CP", color: "#e5edff" }], status: "Ready", category: "Research" },
  { id: "m5", title: "Growth strategy brainstorm", date: "May 20, 4:30 PM", duration: "1 hr 12 min", speakers: [{ name: "Alex Morgan", initials: "AM", color: "#e8e5ff" }, { name: "Chris Park", initials: "CP", color: "#e5edff" }, { name: "Sarah Chen", initials: "SC", color: "#fde8df" }, { name: "Maya Patel", initials: "MP", color: "#fff0cf" }], status: "Ready", category: "Strategy" },
];

export const navigation = [
  { id: "Overview", label: "Overview", icon: "layout" },
  { id: "Meetings", label: "Meetings", icon: "calendar" },
  { id: "Search", label: "Search", icon: "search" },
  { id: "Settings", label: "Settings", icon: "settings" },
] as const;
