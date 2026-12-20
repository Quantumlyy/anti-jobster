export type Role = "seeker" | "recruiter";
export const workModes = ["Remote", "Hybrid", "On-site"] as const;
export const jobTypes = ["Full-time", "Part-time", "Contract", "Internship"] as const;
export const levels = ["Junior", "Mid-level", "Senior", "Lead"] as const;
export type WorkMode = (typeof workModes)[number];
export type JobType = (typeof jobTypes)[number];
export type Level = (typeof levels)[number];

export interface Profile {
  id: string;
  role: Role;
  name: string;
  avatar: string;
  company: string;
  industry: string;
  headline: string;
  location: string;
  level: Level;
  availability: string;
  about: string;
  skills: string[];
  qualifications: string[];
  achievements: string[];
  experience: string;
  goals: string;
  cvUrl: string;
  workModes: WorkMode[];
  jobTypes: JobType[];
  salaryMin: number;
  salaryMax: number;
  openToWork: boolean;
}

export interface Opening {
  id: string;
  recruiterId: string;
  title: string;
  location: string;
  workMode: WorkMode;
  jobType: JobType;
  salaryMin: number;
  salaryMax: number;
  description: string;
  requirements: string[];
  benefits: string[];
  skills: string[];
  active: boolean;
  postedAt: string;
  cover: string;
}

export type OpeningInput = Omit<Opening, "id" | "recruiterId" | "postedAt" | "cover"> & { id?: string };

export interface Card {
  job: Opening;
  recruiter: Profile;
  candidate: Profile;
  sharedSkills: string[];
  saved: boolean;
}

export interface Message {
  id: string;
  senderId: string;
  text: string;
  createdAt: string;
}

export interface Match extends Card {
  id: string;
  matchedAt: string;
  messages: Message[];
  unread: boolean;
}

export interface Snapshot {
  demo: boolean;
  me: Profile;
  openings: Opening[];
  activeOpeningId: string | null;
  cards: Card[];
  matches: Match[];
  canUndo: boolean;
  undoDecisionId: string | null;
}

export type Action =
  | { type: "switchRole"; role: Role }
  | { type: "profile"; profile: Partial<Profile> }
  | { type: "opening"; opening: OpeningInput }
  | { type: "selectOpening"; id: string }
  | { type: "decide"; card: Card; decision: "pass" | "interested" }
  | { type: "save"; card: Card; saved: boolean }
  | { type: "undo" }
  | { type: "message"; matchId: string; text: string }
  | { type: "read"; matchId: string }
  | { type: "resetDemo" };

export interface ActionResult {
  data: Snapshot;
  match?: Match;
}

export interface JobsterAPI {
  accountKey: string;
  data: Snapshot | null;
  busy: boolean;
  error: string | null;
  act: (action: Action) => Promise<ActionResult | null>;
  refresh: () => Promise<void>;
  clearError: () => void;
  canSignIn: boolean;
  signedIn: boolean;
  signIn: () => void;
  signOut: () => void;
  manageAccount: () => void;
}
