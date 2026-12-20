import Image from "next/image";

export function Brand() {
  return (
    <span className="brand">
      <Image alt="" src="/jobster.svg" width={34} height={34} unoptimized />
      AntiJobster
    </span>
  );
}

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase();
}

const marks = {
  forma: (
    <svg viewBox="0 0 48 48" fill="white">
      <path d="M14 9h25l-5 8H9zM9 20h22l-5 8H9zM9 31h14l-5 8H9z" />
    </svg>
  ),
  orbit: (
    <svg viewBox="0 0 48 48" fill="none" stroke="white" strokeWidth="2.6">
      <circle cx="24" cy="24" r="13.3" />
      <ellipse cx="24" cy="24" rx="19" ry="7.2" transform="rotate(-44 24 24)" />
    </svg>
  ),
  layers: (
    <svg viewBox="0 0 48 48" fill="white">
      <path d="m24 9 16 8-16 8-16-8zM8 24l4-2 12 6 12-6 4 2-16 8zM8 31l4-2 12 6 12-6 4 2-16 8z" />
    </svg>
  ),
  vertex: (
    <svg viewBox="0 0 48 48">
      <path d="M7 11h9.5L29 34.5 27 38h-6z" fill="white" />
      <path d="M32 11h9.5L29 34.5l-5-9z" fill="#ffdfba" />
    </svg>
  ),
  northlight: (
    <svg viewBox="0 0 48 48">
      <path fill="white" d="m22 5 4 13 13 4-13 4-4 13-4-13-13-4 13-4z" />
      <circle cx="35" cy="35" r="4" fill="#7dafff" />
    </svg>
  ),
  tide: (
    <svg viewBox="0 0 48 48" fill="none" stroke="white" strokeWidth="4" strokeLinecap="round">
      <path d="M9 19c10 3 17-13 30-9M9 28c10 3 17-13 30-9M9 37c10 3 17-13 30-9" />
    </svg>
  ),
  ember: (
    <svg viewBox="0 0 48 48" fill="white">
      <path d="M23 5c2 11-12 12-12 23 0 6 4 11 11 13-6-10 10-10 6-23 4 5 10 14 2 22 17-7 7-26-7-35z" />
    </svg>
  ),
  moss: (
    <svg viewBox="0 0 48 48" fill="#163c30">
      <path d="M8 35V21q0-9 9-9v14q0 9-9 9zm12 0V16q0-9 9-9v19q0 9-9 9zm12 0V24q0-9 9-9v11q0 9-9 9z" />
    </svg>
  ),
  pathways: (
    <svg viewBox="0 0 48 48" stroke="white" strokeWidth="5" fill="none">
      <path d="M10 37V21a14 14 0 1 1 14 14M20 37V21a4 4 0 1 1 4 4" />
    </svg>
  ),
};

function brand(company: string) {
  const key = company.split(" ")[0].toLowerCase();
  return Object.hasOwn(marks, key) ? key as keyof typeof marks : null;
}

export function CompanyMark({ company }: { company: string }) {
  const key = brand(company);
  return (
    <span className={`company-mark ${key ?? ""}`} aria-hidden="true">
      {key ? marks[key] : initials(company)}
    </span>
  );
}

const contours = {
  forma: "M-5 146C100 143 51-7 135 2S172 186 257 127 268-49 361 24",
  northlight: "M-15 130C117 113 120 103 142-15 173 79 201 93 338 44",
  tide: "M0 22C101 7 101 160 180 104S193 10 320 47",
  ember: "M17 157C116 124 100 71 183-7 165 35 190 147 279 53L337 6",
  moss: "M0 168Q30 50 150 1A169 169 0 0 1 39 141Q195 103 307 0",
  pathways: "M70 170V61a81 81 0 1 1 82 81",
};

export function Motif({ company }: { company: string }) {
  const name = brand(company);
  const path = name && name in contours ? contours[name as keyof typeof contours] : contours.tide;
  return (
    <svg aria-hidden="true" className={`motif ${name ?? ""}`} viewBox="0 0 320 170" fill="none" stroke="currentColor" strokeWidth="1.3">
      {Array.from({ length: 28 }, (_, i) => (
        <path key={i} d={path} transform={`translate(${i * 2.6} ${i * .98}) rotate(${i * -.9} 180 100)`} />
      ))}
    </svg>
  );
}

export function Portrait({ image, name }: { image?: string; name: string }) {
  return image ? (
    <Image className="portrait" src={image} width={96} height={96} unoptimized alt="" />
  ) : (
    <span className="portrait" aria-hidden="true">{initials(name)}</span>
  );
}
