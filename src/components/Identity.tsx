import Image from "next/image";

export function Brand() {
  return (
    <span className="brand">
      <Image alt="" src="/jobster.svg" width={38} height={38} unoptimized />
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
      <path d="M15 9h24l-5.6 8H9.5zm-1 11h18l-5.6 8H8.5zm-1 11h11l-5.6 8h-11z" />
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
};

export function CompanyMark({ company }: { company: string }) {
  const key = company.split(" ")[0].toLowerCase();
  const mark = Object.hasOwn(marks, key) ? marks[key as keyof typeof marks] : null;
  return (
    <span className={`company-mark ${mark ? key : ""}`} aria-hidden="true">
      {mark ?? initials(company)}
    </span>
  );
}

export function Portrait({ image, name }: { image?: string; name: string }) {
  return image ? (
    <Image className="portrait" src={image} width={96} height={96} unoptimized alt="" />
  ) : (
    <span className="portrait" aria-hidden="true">{initials(name)}</span>
  );
}
