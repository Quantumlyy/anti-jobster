import { z } from "zod";
import { jobTypes, levels, workModes, type Profile, type Role } from "../lib/jobster";

export class Problem extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

const short = z.string().trim().max(140);
const text = z.string().trim().max(4000);
const money = z.int().min(0).max(100000000);
const items = (length: number) => z.array(z.string().trim().min(1).max(length)).max(40)
  .transform(values => [...new Map(values.map(s => [s.toLowerCase(), s])).values()]);
const uuid = z.uuid();
const profile = z.object({
  name: short.min(1), headline: short, company: short, industry: short, location: short,
  level: z.enum(levels), availability: short, about: text, skills: items(80),
  qualifications: items(500), achievements: items(500), experience: text, goals: text,
  cvUrl: z.union([z.literal(""), z.url({ protocol: /^https$/ }).max(1500)]),
  workModes: z.array(z.enum(workModes)).max(workModes.length),
  jobTypes: z.array(z.enum(jobTypes)).max(jobTypes.length),
  salaryMin: money, salaryMax: money, openToWork: z.boolean(),
});

export function checkPay({ salaryMin, salaryMax }: { salaryMin: number; salaryMax: number }) {
  if (salaryMax && salaryMin > salaryMax) throw new Problem("Maximum salary must be at least the minimum.");
}

const opening = z.object({
  id: uuid.optional(), title: short.min(1), location: short.min(1),
  workMode: z.enum(workModes), jobType: z.enum(jobTypes),
  salaryMin: money, salaryMax: money, description: text.min(1),
  requirements: items(500), benefits: items(500), skills: items(80), active: z.boolean(),
});
const pair = { jobId: uuid, candidateId: uuid };
const mutation = z.object({ actorId: uuid });
export const commandSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("load") }),
  mutation.extend({ type: z.literal("switchRole"), role: z.enum(["seeker", "recruiter"]) }),
  mutation.extend({ type: z.literal("profile"), profile: profile.partial() }),
  mutation.extend({ type: z.literal("opening"), opening }),
  mutation.extend({ type: z.literal("selectOpening"), id: uuid }),
  mutation.extend({ type: z.literal("decide"), ...pair, decision: z.enum(["interested", "pass"]) }),
  mutation.extend({ type: z.literal("save"), ...pair, saved: z.boolean() }),
  mutation.extend({ type: z.literal("undo"), decisionId: z.string().regex(/^[0-9]{1,19}$/) }),
  mutation.extend({ type: z.literal("message"), matchId: uuid, text: text.min(1) }),
  mutation.extend({ type: z.literal("read"), matchId: uuid }),
  mutation.extend({ type: z.literal("resetDemo") }),
]);
export type Command = z.infer<typeof commandSchema>;

export function blankProfile(role: Role): Profile {
  return {
    id: crypto.randomUUID(), role, name: "New member", avatar: "", company: "", industry: "",
    headline: "", location: "", level: "Mid-level", availability: "", about: "", skills: [],
    qualifications: [], achievements: [], experience: "", goals: "", cvUrl: "",
    workModes: [], jobTypes: [], salaryMin: 0, salaryMax: 0, openToWork: false,
  };
}
