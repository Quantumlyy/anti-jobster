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

function contact(company: string, name: string, photo: number, industry: string, about: string): Profile {
  return {
    ...blankProfile("recruiter"), company, name, avatar: portrait(photo),
    headline: `Talent partner at ${company}`, industry, about,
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
  const nina = contact("Forma", "Nina Kovač", 2, "Software development",
    "I hire for Forma’s design tools team. We start with a walkthrough of a project you’re proud of.");
  nina.location = "Maribor, Slovenia";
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

  const orbit = contact("Orbit", "Oskar Meyer", 3, "Aerospace",
    "I’ll introduce you to a flight operator so you can see the dashboard in use before the technical interview.");
  const layers = contact("Layers", "Frida Lind", 4, "Design tools",
    "Bring a component you built. A designer and an engineer will review it with you.");
  const vertex = contact("Vertex", "Ravi Kumar", 5, "Data visualization",
    "Our team likes to hear how you chose a chart and what people learned from it.");
  const north = contact("Northlight Labs", "Livia Moser", 6, "Creative software",
    "I recruit for the canvas team. We pair on a rendering problem instead of sending a take-home exercise.");
  const tide = contact("Tide Studio", "Noah Klein", 3, "Digital products",
    "I can walk you through the museum brief, delivery milestones and contract terms on our first call.");
  const ember = contact("Ember", "Sofia Reyes", 4, "Climate tech",
    "I’m happy to explain how our engineers work with city planners. Climate experience is optional.");
  const moss = contact("Moss", "Jonas Weber", 5, "Health tech",
    "We’ll agree on your clinic days together. I can arrange a visit to our Graz team before you decide.");
  const path = contact("Pathways", "Alice Ford", 6, "Education",
    "I run our internship program. School projects and self-taught examples are equally welcome.");
  const profiles = [...candidates, nina, orbit, layers, vertex, north, tide, ember, moss, path];
  for (const p of profiles) {
    const subject = p === luka || p === nina ? "preview" : p.id;
    await sql.query("insert into jobster.accounts (space,subject) values ($1,$2) on conflict do nothing", [space, subject]);
    await sql.query("insert into jobster.profiles values ($1,$2,$3,$4,$5)", [space, subject, p.role, p.id, p]);
  }

  const jobs: Opening[] = [];
  function job(owner: Profile, title: string, location: string, workMode: WorkMode, jobType: JobType,
    min: number, max: number, stack: string[], description: string, requirements: string[], benefits: string[]) {
    const job: Opening = {
      id: crypto.randomUUID(), recruiterId: owner.id, title, location, workMode, jobType,
      salaryMin: min, salaryMax: max, skills: stack, description, active: true,
      postedAt: ago(jobs.length + 1), cover: ["/art/hero.webp", "/art/hero-2.webp", "/art/hero-3.webp"][jobs.length % 3],
      requirements, benefits,
    };
    jobs.push(job);
    return job;
  }
  const forma = job(nina, "Senior Frontend Developer", "Maribor, Slovenia", "Hybrid", "Full-time", 65000, 85000, skills,
    "Build the editor architects use to review floor plans together. You’ll lead the frontend work on live annotations, from the first prototype to keyboard navigation.",
    ["Shipped a complex React and TypeScript app", "Built accessible components with designers", "Mentored engineers through code reviews"],
    ["Three remote days a week", "€1,500 annual learning budget", "28 days of paid leave"]);
  job(north, "Frontend Engineer", "Vienna, Austria", "Remote", "Full-time", 70000, 92000,
    ["React", "TypeScript", "Canvas", "GraphQL"],
    "Keep our shared whiteboard responsive when dozens of people draw at once. Your first project is smoothing pen strokes on older tablets.",
    ["Profiled rendering performance in a browser", "Worked with Canvas or another drawing API"],
    ["€900 home studio allowance", "Twice-yearly Vienna meetups", "No meetings on Fridays"]);
  job(tide, "Design Engineer", "Ljubljana, Slovenia", "Hybrid", "Contract", 58000, 74000,
    ["Figma", "React", "CSS", "Storybook"],
    "Turn exhibition prototypes into a shared set of components for three museums. You’ll deliver the first collection pages and document the patterns for their teams.",
    ["Translated Figma layouts into responsive React components", "Documented component states in Storybook"],
    ["Six-month initial contract", "Paid museum visits", "Choice of studio days"]);
  job(ember, "Full Stack Developer", "Berlin, Germany", "Remote", "Full-time", 75000, 100000,
    ["Next.js", "TypeScript", "Node.js", "SQL"],
    "Help city planners compare the energy savings of different building upgrades. Own a feature from the SQL query to the neighborhood map.",
    ["Designed APIs in Node.js", "Optimized SQL queries on large datasets", "Built data-heavy interfaces in Next.js"],
    ["Monthly coworking credit", "Public transport pass", "Five paid volunteering days"]);
  job(moss, "UI Developer", "Graz, Austria", "On-site", "Part-time", 35000, 48000,
    ["JavaScript", "CSS", "Vue"],
    "Work alongside nurses in Graz to simplify the clinic’s appointment board. Start with a faster way to reschedule a visit without losing the day’s overview.",
    ["Built forms and tables in Vue", "Tested workflows with keyboard-only users"],
    ["Predictable 24-hour week", "Subsidized lunches", "On-site childcare"]);
  job(path, "Web Developer", "Prague, Czechia", "Remote", "Internship", 24000, 30000,
    ["HTML", "CSS", "React"],
    "Pair with a mentor to build short coding exercises. Watch learners try your work and use their questions to improve the hints.",
    ["Built a webpage with HTML and CSS", "Can explain a small React project"],
    ["Weekly one-to-one mentoring", "Loaner laptop", "Hours arranged around classes"]);
  job(nina, "Product Designer", "Maribor, Slovenia", "Hybrid", "Full-time", 53000, 70000,
    ["Figma", "Prototyping", "Research", "CSS"],
    "Observe how architects review revisions, then prototype a clearer way to compare plans and resolve comments with clients.",
    ["Led user interviews and usability tests", "Prototyped multi-step workflows in Figma"],
    ["Three remote days a week", "Design conference pass", "28 days of paid leave"]);
  const recent = [
    job(orbit, "Frontend Engineer", "Munich, Germany", "Remote", "Full-time", 68000, 88000, ["React", "TypeScript"],
      "Help satellite operators spot a missed signal. Build a live timeline that stays legible through bursts of telemetry.",
      ["Handled streaming updates in React", "Tested interfaces for interrupted connections"],
      ["Paid satellite operations training", "Quarterly team trips to Munich"]),
    job(layers, "Design Engineer", "Stockholm, Sweden", "Hybrid", "Full-time", 62000, 79000, ["CSS", "React"],
      "Build a preview tool that lets teams check color and spacing changes across a whole design library before publishing.",
      ["Maintained CSS design tokens", "Built visual regression tests for React components"],
      ["Studio materials budget", "Monthly prototype days", "Wellness allowance"]),
    job(vertex, "Senior UI Engineer", "Vienna, Austria", "Remote", "Full-time", 72000, 96000, ["React", "CSS"],
      "Make financial reports easier to explore. Design linked charts and accessible tables with analysts who use them every day.",
      ["Built interactive charts for production", "Designed accessible alternatives to visual data"],
      ["Data visualization training", "Four-day summer weeks", "Pension contributions"]),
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
