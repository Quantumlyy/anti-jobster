import type { JobType, Opening, Profile, WorkMode } from "../lib/jobster";
import type { Sql } from "./database";
import { blankProfile } from "./model";

const day = 86400000;
const ago = (days: number) => new Date(Date.now() - days * day).toISOString();
const portrait = (n: number) => `/art/${n}.webp`;
const skills = ["React", "TypeScript", "Next.js", "Tailwind CSS", "GraphQL"];

function candidate(name: string, photo: number, location: string, headline: string, stack: string[], about: string): Profile {
  return {
    ...blankProfile("seeker"), name, avatar: portrait(photo), headline, location,
    level: "Senior", availability: "In 1 month", about, skills: stack, workModes: ["Hybrid", "Remote"],
    jobTypes: ["Full-time"], salaryMin: 55000, salaryMax: 72000, openToWork: true,
  };
}

function contact(company: string, name: string, photo: number, industry: string): Profile {
  return {
    ...blankProfile("recruiter"), company, name, avatar: portrait(photo),
    headline: `Talent partner at ${company}`, industry,
    about: `I work with the product and engineering teams at ${company}. Ask me about the team or the interview process.`,
  };
}

export async function seedDemo(sql: Sql, space: string) {
  const luka = candidate("Luka Novak", 1, "Maribor, Slovenia", "Senior Frontend Developer",
    [...skills.slice(0, 4), "CSS"],
    "I build fast, accessible web apps and design systems. I enjoy working closely with product designers and mentoring junior developers.");
  Object.assign(luka, {
    qualifications: ["German C1", "Slovene native"],
    achievements: ["Cut booking load time from 6 to 1.4 seconds.", "Mentored two juniors who now lead their own features."],
    experience: "Frontend Developer · Alpine Labs · 2022 – Present\nBuilt a shared UI library and shipped a scheduling tool for distributed teams.",
    goals: "I'd like to own a product area with a small team and keep one foot in hands-on work.",
  });
  const nina = contact("Forma", "Nina Kovač", 2, "Software development");
  nina.location = "Maribor, Slovenia";
  nina.about = "I hire for Forma’s design tools team. Our interview starts with a walkthrough of a project you’re proud of.";
  const candidates = [
    luka,
    candidate("Maja Horvat", 4, "Ljubljana, Slovenia", "Frontend Engineer",
      ["React", "TypeScript", "Next.js", "GraphQL", "Figma"], "I build collaboration tools for creative teams, from real-time comments to accessible keyboard controls."),
    candidate("Theo Bauer", 3, "Graz, Austria", "Design Engineer",
      ["React", "CSS", "Figma", "Storybook"], "I turn design prototypes into tested, reusable components for web and mobile."),
    candidate("Amira Costa", 6, "Vienna, Austria", "Product Designer",
      ["Figma", "Prototyping", "Research", "CSS"], "I pair interviews with rapid prototyping to make complex editor workflows easier to learn."),
    candidate("Arun Patel", 5, "Berlin, Germany", "Full Stack Developer",
      ["Node.js", "TypeScript", "GraphQL", "SQL"], "I build typed APIs, collaborative workspaces and the tools that keep them running."),
  ];
  candidates[1].availability = "Immediately";
  candidates[2].level = "Mid-level";
  candidates[2].salaryMin = 45000;
  candidates[3].workModes = ["Remote"];
  candidates[3].jobTypes = ["Contract"];
  candidates[4].level = "Lead";
  candidates[4].salaryMax = 95000;

  const orbit = contact("Orbit", "Oskar Meyer", 3, "Aerospace");
  const layers = contact("Layers", "Frida Lind", 4, "Design tools");
  const vertex = contact("Vertex", "Ravi Kumar", 5, "Data visualization");
  const north = contact("Northlight Labs", "Livia Moser", 6, "Creative software");
  const tide = contact("Tide Studio", "Noah Klein", 3, "Digital products");
  const ember = contact("Ember", "Sofia Reyes", 4, "Climate tech");
  const moss = contact("Moss", "Jonas Weber", 5, "Health tech");
  const path = contact("Pathways", "Alice Ford", 6, "Education");
  const profiles = [...candidates, nina, orbit, layers, vertex, north, tide, ember, moss, path];
  for (const p of profiles) {
    const subject = p === luka || p === nina ? "preview" : p.id;
    await sql.query("insert into jobster.accounts (space,subject) values ($1,$2) on conflict do nothing", [space, subject]);
    await sql.query("insert into jobster.profiles values ($1,$2,$3,$4,$5)", [space, subject, p.role, p.id, p]);
  }

  const jobs: Opening[] = [];
  function job(owner: Profile, title: string, location: string, workMode: WorkMode, jobType: JobType,
    min: number, max: number, stack: string[], description: string) {
    const job: Opening = {
      id: crypto.randomUUID(), recruiterId: owner.id, title, location, workMode, jobType,
      salaryMin: min, salaryMax: max, skills: stack, description, active: true,
      postedAt: ago(jobs.length + 1), cover: ["/art/hero.webp", "/art/hero-2.webp", "/art/hero-3.webp"][jobs.length % 3],
      requirements: [`Hands-on experience with ${stack.slice(0, 2).join(" and ")}.`, "A portfolio or project you can walk the team through."],
      benefits: ["Flexible working hours", "Annual learning budget", "Equipment of your choice"],
    };
    jobs.push(job);
    return job;
  }
  const forma = job(nina, "Senior Frontend Developer", "Maribor, Slovenia", "Hybrid", "Full-time", 65000, 85000, skills,
    "Build collaborative design tools used by thousands of architects. Work closely with designers to shape the future of our web platform.");
  forma.requirements.push("Enjoy mentoring engineers and taking ownership of an accessible component library.");
  job(north, "Frontend Engineer", "Vienna, Austria", "Remote", "Full-time", 70000, 92000,
    ["React", "TypeScript", "Canvas", "GraphQL"], "Make our multiplayer whiteboard feel as natural as drawing on paper, even with dozens of people on the same canvas.");
  job(tide, "Design Engineer", "Ljubljana, Slovenia", "Hybrid", "Contract", 58000, 74000,
    ["Figma", "React", "CSS", "Storybook"], "Partner with a small studio to create a shared design system for museums and cultural institutions.");
  job(ember, "Full Stack Developer", "Berlin, Germany", "Remote", "Full-time", 75000, 100000,
    ["Next.js", "TypeScript", "Node.js", "SQL"], "Help city planners see the impact of building retrofits on neighborhood energy use.");
  job(moss, "UI Developer", "Graz, Austria", "On-site", "Part-time", 35000, 48000,
    ["JavaScript", "CSS", "Vue"], "Simplify the daily appointment board for nurses, clinicians and their patients.");
  job(path, "Web Developer", "Prague, Czechia", "Remote", "Internship", 24000, 30000,
    ["HTML", "CSS", "React"], "Work with a mentor on interactive lessons for people learning to code.");
  job(nina, "Product Designer", "Maribor, Slovenia", "Hybrid", "Full-time", 53000, 70000,
    ["Figma", "Prototyping", "Research", "CSS"], "Rethink how architects review shared floor plans and give each other feedback.");
  const recent = [
    job(orbit, "Frontend Engineer", "Munich, Germany", "Remote", "Full-time", 68000, 88000, ["React", "TypeScript"], "Build a live dashboard for small satellite operators."),
    job(layers, "Design Engineer", "Stockholm, Sweden", "Hybrid", "Full-time", 62000, 79000, ["CSS", "React"], "Create a more expressive interface for our design library."),
    job(vertex, "Senior UI Engineer", "Vienna, Austria", "Remote", "Full-time", 72000, 96000, ["React", "CSS"], "Bring complex datasets to life with interactive charts."),
  ];
  for (const opening of jobs) {
    await sql.query("insert into jobster.openings values ($1,$2,$3)", [opening.id, opening.recruiterId, opening]);
  }
  await sql.query("update jobster.accounts set selected=$2 where space=$1 and subject='preview'", [space, forma.id]);
  await sql.query(`insert into jobster.pairs (job_id,candidate_id,recruiter_vote) values ($1,$2,'interested')`, [forma.id, luka.id]);
  await sql.query(`insert into jobster.pairs (job_id,candidate_id,seeker_vote) values ($1,$2,'interested')`, [forma.id, candidates[1].id]);
  const greetings = [
    "Hi Luka! Could we talk about your work on real-time interfaces this week?",
    "Your component library sounds interesting. What did you learn rolling it out?",
    "Thanks for connecting! I’d be happy to walk you through our engineering process.",
  ];
  for (const [i, opening] of recent.entries()) {
    const matchId = crypto.randomUUID();
    await sql.query(`insert into jobster.pairs (job_id,candidate_id,seeker_vote,recruiter_vote,match_id,matched_at,seeker_unread)
      values ($1,$2,'interested','interested',$3,$4,$5)`, [opening.id, luka.id, matchId, ago(i + 1), i < 2]);
    await sql.query("insert into jobster.messages (match_id,message) values ($1,$2)", [matchId, {
      id: crypto.randomUUID(), senderId: opening.recruiterId, text: greetings[i], createdAt: ago(i + 0.5),
    }]);
  }
}
