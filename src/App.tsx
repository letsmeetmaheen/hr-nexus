import { FormEvent, ReactNode, useEffect, useMemo, useRef, useState } from "react";
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  getRedirectResult,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithRedirect,
  signInWithPopup,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { auth, db, firebaseConfigured, organizationId } from "./firebase";
import {
  createEmployee,
  createEmployees,
  createLeaveRequest,
  createModuleRecord,
  createModuleRecords,
  getUserProfile,
  subscribeModuleRecords,
  subscribeEmployees,
  subscribeLeaveRequests,
  updateLeaveRequestStatus,
  type EmployeeRecord,
  type LeaveRequestRecord,
  type ModuleRecord,
  type NewEmployee,
  type UserProfile,
} from "./hrRecords";
import { askHrAssistant } from "./hrAssistant";

type IconName =
  | "grid"
  | "users"
  | "building"
  | "clock"
  | "calendar"
  | "repeat"
  | "wallet"
  | "briefcase"
  | "userPlus"
  | "target"
  | "book"
  | "heart"
  | "receipt"
  | "file"
  | "spark"
  | "headphones"
  | "laptop"
  | "chart"
  | "bot"
  | "workflow"
  | "shield"
  | "settings"
  | "search"
  | "plus"
  | "bell"
  | "help"
  | "sun"
  | "chevron"
  | "menu"
  | "arrow"
  | "check"
  | "download"
  | "filter"
  | "more"
  | "mail"
  | "phone"
  | "map"
  | "close"
  | "logout"
  | "send"
  | "lock"
  | "eye"
  | "moon"
  | "upload";

function getAuthErrorCode(error: unknown): string {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = error.code;
    return typeof code === "string" ? code : "";
  }
  return "";
}

function getAuthErrorMessage(error: unknown): string {
  const code = getAuthErrorCode(error);
  if (code === "auth/operation-not-allowed") {
    return "Google sign-in is disabled in Firebase Authentication.";
  }
  if (code === "auth/unauthorized-domain") {
    return "Add localhost to Firebase Authentication's Authorized domains.";
  }
  if (code === "auth/popup-blocked" || code === "auth/popup-closed-by-user") {
    return "The sign-in popup did not finish. Allow popups and try again.";
  }
  if (code === "auth/api-key-not-valid.-please-pass-a-valid-api-key.") {
    return "The Firebase API key is invalid. Check the local Firebase configuration.";
  }
  return error instanceof Error ? error.message : "Google sign-in failed.";
}

const paths: Record<IconName, ReactNode> = {
  grid: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="2" />
      <rect x="14" y="3" width="7" height="7" rx="2" />
      <rect x="3" y="14" width="7" height="7" rx="2" />
      <rect x="14" y="14" width="7" height="7" rx="2" />
    </>
  ),
  users: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </>
  ),
  building: (
    <>
      <path d="M3 21h18M6 21V4h9v17M15 9h4v12M9 8h2M9 12h2M9 16h2" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 10h18" />
    </>
  ),
  repeat: (
    <>
      <path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3" />
    </>
  ),
  wallet: (
    <>
      <path d="M20 7V5a2 2 0 0 0-2-2H5a3 3 0 0 0 0 6h16v11H5a3 3 0 0 1-3-3V6" />
      <path d="M16 14h2" />
    </>
  ),
  briefcase: (
    <>
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2" />
    </>
  ),
  userPlus: (
    <>
      <path d="M15 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="8" cy="7" r="4" />
      <path d="M19 8v6M16 11h6" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1" />
    </>
  ),
  book: (
    <>
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14z" />
      <path d="M8 7h8M8 11h6" />
    </>
  ),
  heart: (
    <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8z" />
  ),
  receipt: (
    <>
      <path d="M6 2h12v20l-3-2-3 2-3-2-3 2V2z" />
      <path d="M9 7h6M9 11h6M9 15h3" />
    </>
  ),
  file: (
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6M8 13h8M8 17h6" />
    </>
  ),
  spark: (
    <>
      <path d="m12 3 1.4 4.1L17.5 8.5l-4.1 1.4L12 14l-1.4-4.1-4.1-1.4 4.1-1.4L12 3z" />
      <path d="m19 14 .8 2.2L22 17l-2.2.8L19 20l-.8-2.2L16 17l2.2-.8L19 14z" />
    </>
  ),
  headphones: (
    <>
      <path d="M4 14a8 8 0 0 1 16 0" />
      <path d="M4 14v5h4v-5H4zM16 14v5h4v-5h-4z" />
    </>
  ),
  laptop: (
    <>
      <rect x="4" y="4" width="16" height="12" rx="2" />
      <path d="M2 20h20M9 20v-1h6v1" />
    </>
  ),
  chart: (
    <>
      <path d="M3 3v18h18" />
      <path d="m7 16 4-5 3 3 5-7" />
    </>
  ),
  bot: (
    <>
      <rect x="4" y="6" width="16" height="14" rx="3" />
      <path d="M12 2v4M8 11h.01M16 11h.01M8 16h8" />
    </>
  ),
  workflow: (
    <>
      <rect x="3" y="3" width="6" height="5" rx="1" />
      <rect x="15" y="16" width="6" height="5" rx="1" />
      <rect x="3" y="16" width="6" height="5" rx="1" />
      <path d="M6 8v3h12v5M6 11v5" />
    </>
  ),
  shield: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 .6 1.7 1.7 0 0 0-.4 1.1V21H9.6v-.1A1.7 1.7 0 0 0 8.5 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.1 15a1.7 1.7 0 0 0-1.5-1H2.5v-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 8.5 4.6a1.7 1.7 0 0 0 1-1.5V3h4v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.4 9a1.7 1.7 0 0 0 1.5 1h.1v4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  bell: (
    <>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
    </>
  ),
  help: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9a2.7 2.7 0 1 1 4.2 2.2c-1 .7-1.7 1.2-1.7 2.8M12 18h.01" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  chevron: <path d="m9 18 6-6-6-6" />,
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  arrow: <path d="m9 18 6-6-6-6" />,
  check: <path d="m5 12 4 4L19 6" />,
  download: (
    <>
      <path d="M12 3v12M7 10l5 5 5-5" />
      <path d="M5 21h14" />
    </>
  ),
  filter: <path d="M4 5h16l-6 7v5l-4 2v-7L4 5z" />,
  more: (
    <>
      <circle cx="5" cy="12" r="1" />
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
    </>
  ),
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </>
  ),
  phone: (
    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2.1z" />
  ),
  map: (
    <>
      <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0z" />
      <circle cx="12" cy="10" r="2" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6 6 18" />,
  logout: (
    <>
      <path d="M10 17l5-5-5-5M15 12H3" />
      <path d="M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5" />
    </>
  ),
  send: (
    <>
      <path d="m22 2-7 20-4-9-9-4 20-7z" />
      <path d="M22 2 11 13" />
    </>
  ),
  lock: (
    <>
      <rect x="4" y="10" width="16" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  moon: <path d="M21 12.8A8.5 8.5 0 1 1 11.2 3 6.6 6.6 0 0 0 21 12.8z" />,
  upload: (
    <>
      <path d="M12 21V8M7 13l5-5 5 5" />
      <path d="M5 3h14" />
    </>
  ),
};

function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

const nav = [
  ["Dashboard", "grid"],
  ["Approval Center", "check"],
  ["Employees", "users"],
  ["Organization", "building"],
  ["Attendance", "clock"],
  ["Leave Management", "calendar"],
  ["Shift & Roster", "repeat"],
  ["Payroll", "wallet"],
  ["Recruitment", "briefcase"],
  ["Onboarding", "userPlus"],
  ["Performance", "target"],
  ["Learning & Development", "book"],
  ["Benefits", "heart"],
  ["Expenses", "receipt"],
  ["Documents", "file"],
  ["Employee Engagement", "spark"],
  ["HR Helpdesk", "headphones"],
  ["Asset Management", "laptop"],
  ["Reports & Analytics", "chart"],
  ["AI Assistant", "bot"],
  ["Workflow Automation", "workflow"],
  ["Compliance & Audit", "shield"],
  ["Settings", "settings"],
] as [string, IconName][];

const departments = [
  "Product & Design",
  "Engineering",
  "Human Resources",
  "Finance",
  "Marketing & Communications",
  "Sales",
  "Operations",
  "IT & Security",
  "Legal & Compliance",
  "Customer Success",
  "Customer Support",
  "Data & Analytics",
  "Business Development",
  "Research & Development",
  "Quality Assurance",
];

const people = [
  {
    name: "Sophia Martinez",
    initials: "SM",
    role: "VP, People & Culture",
    dept: "Human Resources",
    id: "NX-1024",
    date: "Mar 12, 2019",
    status: "Active",
    tone: "coral",
  },
  {
    name: "Liam Anderson",
    initials: "LA",
    role: "Senior Product Designer",
    dept: "Product & Design",
    id: "NX-1189",
    date: "Aug 21, 2021",
    status: "Active",
    tone: "blue",
  },
  {
    name: "Olivia Chen",
    initials: "OC",
    role: "Engineering Manager",
    dept: "Engineering",
    id: "NX-1217",
    date: "Jan 10, 2020",
    status: "Active",
    tone: "violet",
  },
  {
    name: "Noah Williams",
    initials: "NW",
    role: "Finance Analyst",
    dept: "Finance",
    id: "NX-1302",
    date: "Jun 05, 2022",
    status: "On leave",
    tone: "green",
  },
  {
    name: "Emma Thompson",
    initials: "ET",
    role: "Talent Acquisition Lead",
    dept: "Human Resources",
    id: "NX-1348",
    date: "Sep 18, 2022",
    status: "Active",
    tone: "amber",
  },
  {
    name: "Ethan Walker",
    initials: "EW",
    role: "Account Executive",
    dept: "Sales",
    id: "NX-1421",
    date: "Feb 13, 2023",
    status: "Active",
    tone: "navy",
  },
];

const sampleEntityEmployees = [
  ["Adnan Sami Maheen", "NX-TEST-1001", "Product Designer", "Product & Design"],
  ["James Wilson", "NX-TEST-1002", "Frontend Engineer", "Engineering"],
  ["Amara Okafor", "NX-TEST-1003", "People Partner", "Human Resources"],
  ["Daniel Kim", "NX-TEST-1004", "Finance Analyst", "Finance"],
  ["Elena Rossi", "NX-TEST-1005", "Marketing Specialist", "Marketing & Communications"],
  ["Noah Williams", "NX-TEST-1006", "Operations Coordinator", "Operations"],
  ["Aisha Rahman", "NX-TEST-1007", "Data Analyst", "Data & Analytics"],
  ["Lucas Martin", "NX-TEST-1008", "Customer Success Manager", "Customer Success"],
  ["Sofia Garcia", "NX-TEST-1009", "Security Engineer", "IT & Security"],
  ["Ethan Brown", "NX-TEST-1010", "Talent Acquisition Specialist", "Human Resources"],
].map(([name, employeeId, role, department], index) => ({
  name,
  employeeId,
  role,
  department,
  email: `${name.toLowerCase().replace(/\s+/g, ".")}@example.com`,
  tone: ["blue", "violet", "green", "amber", "coral"][index % 5],
}));

function Avatar({
  person,
  size = "md",
}: {
  person: { initials: string; tone: string };
  size?: "sm" | "md" | "lg" | "xl";
}) {
  return <div className={`avatar ${person.tone} ${size}`}>{person.initials}</div>;
}

function Badge({ children, tone = "green" }: { children: ReactNode; tone?: string }) {
  return (
    <span className={`badge ${tone}`}>
      <i />
      {children}
    </span>
  );
}

function Button({
  children,
  kind = "primary",
  icon,
  onClick,
  type,
  disabled,
}: {
  children: ReactNode;
  kind?: string;
  icon?: IconName;
  onClick?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
}) {
  return (
    <button className={`btn ${kind}`} onClick={onClick} type={type} disabled={disabled}>
      {icon && <Icon name={icon} size={16} />} {children}
    </button>
  );
}

function Header({
  title,
  eyebrow = "HR Operations",
  action,
  onMenu,
  dark,
  onTheme,
  onSearch,
  onNotifications,
  company,
  onCompany,
  onProfile,
}: {
  title: string;
  eyebrow?: string;
  action?: ReactNode;
  onMenu: () => void;
  dark: boolean;
  onTheme: () => void;
  onSearch: () => void;
  onNotifications: () => void;
  company: string;
  onCompany: () => void;
  onProfile: () => void;
}) {
  return (
    <header className="topbar">
      <button className="icon-btn mobile-menu" onClick={onMenu}>
        <Icon name="menu" />
      </button>
      <button className="company-context" onClick={onCompany} aria-label="Switch company">
        <i>{company.slice(0, 2).toUpperCase()}</i>
        <span>{company}</span>
        <Icon name="chevron" size={13} />
      </button>
      <div className="page-heading">
        <span>{eyebrow}</span>
        <h1>{title}</h1>
      </div>
      <div className="top-actions">
        <button className="global-search" onClick={onSearch} aria-label="Open global search">
          <Icon name="search" />
          <span>Search people, documents, reports...</span>
          <kbd>⌘ K</kbd>
        </button>
        {action || <Button icon="plus">Quick action</Button>}
        <button className="icon-btn hide-mobile" aria-label="Toggle color theme" onClick={onTheme}>
          <Icon name={dark ? "sun" : "moon"} />
        </button>
        <button
          className="icon-btn notification"
          aria-label="Open notifications"
          onClick={onNotifications}
        >
          <Icon name="bell" />
          <b>3</b>
        </button>
        <button
          className="user-chip"
          onClick={onProfile}
          type="button"
          aria-label="Open account settings"
        >
          <div className="avatar navy sm">ASM</div>
          <div>
            <strong>Adnan Sami Maheen</strong>
            <span>HR Director</span>
          </div>
          <Icon name="chevron" size={14} />
        </button>
      </div>
    </header>
  );
}

function Sidebar({
  active,
  onNav,
  open,
  close,
  onSignOut,
  onHelp,
}: {
  active: string;
  onNav: (x: string) => void;
  open: boolean;
  close: () => void;
  onSignOut: () => void;
  onHelp: () => void;
}) {
  return (
    <>
      {open && <div className="scrim" onClick={close} />}
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">
            <span />
            <span />
            <span />
          </div>
          <div>
            <strong>HR NEXUS</strong>
            <small>People. Process. Performance.</small>
          </div>
        </div>
        <div className="nav-label">WORKSPACE</div>
        <nav>
          {nav.map(([label, icon]) => (
            <button
              key={label}
              className={active === label ? "active" : ""}
              onClick={() => {
                onNav(label);
                close();
              }}
            >
              <Icon name={icon} />
              <span>{label}</span>
              {label === "HR Helpdesk" && <em>6</em>}
            </button>
          ))}
        </nav>
        <div className="side-footer">
          <button onClick={onHelp}>
            <Icon name="help" />
            <span>Help & Support</span>
          </button>
          <button onClick={onSignOut}>
            <Icon name="logout" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>
    </>
  );
}

function Metric({
  title,
  value,
  delta,
  icon,
  color,
}: {
  title: string;
  value: string;
  delta: string;
  icon: IconName;
  color: string;
}) {
  return (
    <div className="metric card">
      <div className={`metric-icon ${color}`}>
        <Icon name={icon} />
      </div>
      <div className="metric-head">
        <span>{title}</span>
        <Icon name="more" size={18} />
      </div>
      <strong>{value}</strong>
      <small className={delta.startsWith("-") ? "down" : ""}>
        {delta.startsWith("-") ? "" : "↗ "}
        {delta} <span>vs last month</span>
      </small>
    </div>
  );
}

function Dashboard({ go, notify }: { go: (x: string) => void; notify: (x: string) => void }) {
  const bars = [42, 48, 46, 56, 61, 68, 66, 76, 82, 86, 92, 98];
  const [customize, setCustomize] = useState(false);
  const [widgets, setWidgets] = useState([
    "growth",
    "attendance",
    "approvals",
    "pipeline",
    "celebrations",
  ]);
  const toggleWidget = (widget: string) =>
    setWidgets((current) =>
      current.includes(widget) ? current.filter((item) => item !== widget) : [...current, widget],
    );
  return (
    <div className="content">
      <section className="welcome">
        <div>
          <p>Tuesday, 14 May</p>
          <h2>Good morning, Adnan Sami Maheen.</h2>
          <span>Here’s what’s happening across your organization today.</span>
        </div>
        <div>
          <Button kind="secondary" icon="settings" onClick={() => setCustomize(true)}>
            Customize
          </Button>
          <Button kind="secondary" icon="download">
            Export report
          </Button>
          <Button icon="plus" onClick={() => go("Employees")}>
            Add employee
          </Button>
        </div>
      </section>
      <div className="metrics">
        <Metric title="Total employees" value="1,248" delta="+4.2%" icon="users" color="blue" />
        <Metric title="Active employees" value="1,196" delta="+3.8%" icon="check" color="violet" />
        <Metric title="New hires" value="34" delta="+12.5%" icon="userPlus" color="green" />
        <Metric title="On leave today" value="27" delta="-2.1%" icon="calendar" color="amber" />
      </div>
      <div className="dashboard-grid">
        {widgets.includes("growth") && (
          <section className="card chart-card span2">
            <div className="card-title">
              <div>
                <h3>Employee growth</h3>
                <p>Workforce growth over the last 12 months</p>
              </div>
              <select>
                <option>Last 12 months</option>
              </select>
            </div>
            <div className="growth-summary">
              <strong>1,248</strong>
              <Badge>+16.4% growth</Badge>
            </div>
            <div className="bar-chart">
              <div className="axis">
                <span>1,300</span>
                <span>1,200</span>
                <span>1,100</span>
                <span>1,000</span>
              </div>
              <div className="bars">
                {bars.map((h, i) => (
                  <div className="bar-col" key={i}>
                    <div className="bar" style={{ height: `${h}%` }} />
                    <span>
                      {
                        [
                          "Jun",
                          "Jul",
                          "Aug",
                          "Sep",
                          "Oct",
                          "Nov",
                          "Dec",
                          "Jan",
                          "Feb",
                          "Mar",
                          "Apr",
                          "May",
                        ][i]
                      }
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
        {widgets.includes("attendance") && (
          <section className="card attendance-card">
            <div className="card-title">
              <div>
                <h3>Attendance today</h3>
                <p>Updated 10 mins ago</p>
              </div>
              <Icon name="more" />
            </div>
            <div className="donut">
              <div>
                <strong>94.2%</strong>
                <span>Attendance rate</span>
              </div>
            </div>
            <div className="legend">
              <span>
                <i className="lg-blue" />
                Present <b>1,134</b>
              </span>
              <span>
                <i className="lg-violet" />
                Remote <b>62</b>
              </span>
              <span>
                <i className="lg-amber" />
                Late <b>25</b>
              </span>
              <span>
                <i className="lg-gray" />
                Absent <b>27</b>
              </span>
            </div>
          </section>
        )}
        {widgets.includes("approvals") && (
          <section className="card approvals">
            <div className="card-title">
              <div>
                <h3>Pending approvals</h3>
                <p>Requests awaiting your review</p>
              </div>
              <button onClick={() => go("Approval Center")}>
                View all <Icon name="arrow" size={14} />
              </button>
            </div>
            {people.slice(0, 3).map((p, i) => (
              <div className="approval-row" key={p.name}>
                <Avatar person={p} />
                <div>
                  <strong>{p.name}</strong>
                  <span>
                    {
                      [
                        "Annual leave · 20–24 May",
                        "Expense claim · $840.00",
                        "Attendance correction · 13 May",
                      ][i]
                    }
                  </span>
                </div>
                <div className="approval-actions">
                  <button>
                    <Icon name="close" size={15} />
                  </button>
                  <button className="approve">
                    <Icon name="check" size={15} />
                  </button>
                </div>
              </div>
            ))}
          </section>
        )}
        {widgets.includes("pipeline") && (
          <section className="card pipeline">
            <div className="card-title">
              <div>
                <h3>Recruitment pipeline</h3>
                <p>8 open roles · 142 candidates</p>
              </div>
              <button onClick={() => go("Recruitment")}>
                View pipeline <Icon name="arrow" size={14} />
              </button>
            </div>
            {[
              ["Applied", 48, "blue"],
              ["Screening", 34, "violet"],
              ["Interview", 25, "amber"],
              ["Offer", 11, "green"],
            ].map(([n, v, c]) => (
              <div className="progress-row" key={n}>
                <span>{n}</span>
                <div>
                  <i className={c as string} style={{ width: `${Number(v) * 1.8}%` }} />
                </div>
                <b>{v}</b>
              </div>
            ))}
          </section>
        )}
        {widgets.includes("celebrations") && (
          <section className="card celebrations">
            <div className="card-title">
              <div>
                <h3>Celebrations</h3>
                <p>Birthdays & work anniversaries</p>
              </div>
              <Icon name="more" />
            </div>
            {people.slice(3, 6).map((p, i) => (
              <div className="person-row" key={p.name}>
                <Avatar person={p} />
                <div>
                  <strong>{p.name}</strong>
                  <span>
                    {i === 0
                      ? "Birthday today"
                      : i === 1
                        ? "3 year anniversary"
                        : "Birthday tomorrow"}
                  </span>
                </div>
                <Badge tone={i === 1 ? "violet" : "amber"}>
                  {i === 1 ? "Anniversary" : "Birthday"}
                </Badge>
              </div>
            ))}
          </section>
        )}
      </div>
      {customize && (
        <div className="modal-layer">
          <div className="modal card widget-modal">
            <div className="modal-head">
              <div>
                <h3>Customize dashboard</h3>
                <p>Choose the insights that matter most to your role.</p>
              </div>
              <button className="icon-btn" onClick={() => setCustomize(false)}>
                <Icon name="close" />
              </button>
            </div>
            <div className="widget-options">
              {[
                ["growth", "Employee growth", "chart"],
                ["attendance", "Attendance overview", "clock"],
                ["approvals", "Pending approvals", "check"],
                ["pipeline", "Recruitment pipeline", "briefcase"],
                ["celebrations", "Team celebrations", "spark"],
              ].map(([id, label, icon]) => (
                <label key={id} className={widgets.includes(id) ? "selected" : ""}>
                  <i>
                    <Icon name={icon as IconName} />
                  </i>
                  <span>
                    <strong>{label}</strong>
                    <small>Live organization data</small>
                  </span>
                  <input
                    type="checkbox"
                    checked={widgets.includes(id)}
                    onChange={() => toggleWidget(id)}
                  />
                </label>
              ))}
            </div>
            <div className="modal-foot">
              <Button
                kind="secondary"
                onClick={() =>
                  setWidgets(["growth", "attendance", "approvals", "pipeline", "celebrations"])
                }
              >
                Reset
              </Button>
              <Button
                onClick={() => {
                  setCustomize(false);
                  notify("Dashboard layout saved");
                }}
              >
                Save layout
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Employees({
  go,
  uid,
  role,
}: {
  go: (x: string) => void;
  uid: string;
  role: UserProfile["role"];
}) {
  const [view, setView] = useState<"list" | "profile">("list");
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [sort, setSort] = useState("Name A–Z");
  const [departmentFilter, setDepartmentFilter] = useState("All departments");
  const [statusFilter, setStatusFilter] = useState("All status");
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [selected, setSelected] = useState<EmployeeRecord | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    try {
      return subscribeEmployees(
        (records) => {
          setEmployees(records);
          setError("");
        },
        (reason) => setError(reason.message),
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load employees.");
    }
  }, []);
  const filtered = employees.filter(
    (p) =>
      p.name.toLowerCase().includes(query.toLowerCase()) ||
      p.dept.toLowerCase().includes(query.toLowerCase()) ||
      p.employeeId.toLowerCase().includes(query.toLowerCase()),
  );
  const departmentFiltered = filtered.filter(
    (employee) => departmentFilter === "All departments" || employee.dept === departmentFilter,
  );
  const statusFiltered = departmentFiltered.filter(
    (employee) => statusFilter === "All status" || employee.status === statusFilter,
  );
  const sorted = [...statusFiltered].sort((a, b) => {
    if (sort === "Department") return a.dept.localeCompare(b.dept);
    if (sort === "Newest first") return b.date.localeCompare(a.date);
    return a.name.localeCompare(b.name);
  });
  if (view === "profile" && selected)
    return <EmployeeProfile person={selected} back={() => setView("list")} />;
  async function saveEmployee(input: NewEmployee) {
    await createEmployee(input);
  }
  async function importEmployeeRecords(input: NewEmployee[]) {
    await createEmployees(input);
  }
  function exportEmployees() {
    const rows = [
      [
        "Name",
        "Email",
        "Employee ID",
        "Department",
        "Job title",
        "Start date",
        "Status",
        "Employment type",
      ],
      ...sorted.map((employee) => [
        employee.name,
        employee.email,
        employee.employeeId,
        employee.dept,
        employee.role,
        employee.date,
        employee.status,
        employee.employmentType,
      ]),
    ];
    const csv = rows
      .map((row) => row.map((field) => `"${field.replace(/"/g, '""')}"`).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "employees.csv";
    link.click();
    URL.revokeObjectURL(url);
  }
  function exportEmployeesPdf() {
    downloadPdfReport(
      "Employee directory",
      sorted.map(
        (employee) =>
          `${employee.name} | ${employee.employeeId} | ${employee.dept} | ${employee.role} | ${employee.email} | ${employee.status}`,
      ),
    );
  }
  return (
    <div className="content">
      <section className="welcome">
        <div>
          <p>People directory</p>
          <h2>Employees</h2>
          <span>Manage your workforce, profiles, and employment records.</span>
        </div>
        <div>
          <Button
            kind="secondary"
            icon="upload"
            disabled={role === "employee"}
            onClick={() => setImportOpen(true)}
          >
            Bulk import
          </Button>
          <Button kind="secondary" icon="file" onClick={exportEmployeesPdf}>
            PDF
          </Button>
          <Button icon="plus" disabled={role === "employee"} onClick={() => setModal(true)}>
            Add employee
          </Button>
        </div>
      </section>
      {role === "employee" && (
        <p className="permission-note" role="status">
          Your account has Employee access. Only Admin or HR accounts can add employees. In Firebase
          Console, change this account's role in the users collection to admin or hr, then sign out
          and back in.
        </p>
      )}
      <div className="mini-stats">
        {[
          ["Total employees", String(employees.length), "users"],
          [
            "Full-time",
            String(employees.filter((employee) => employee.status === "Active").length),
            "briefcase",
          ],
          [
            "Contractors",
            String(employees.filter((employee) => employee.employmentType === "Contract").length),
            "file",
          ],
          [
            "On leave",
            String(employees.filter((employee) => employee.status === "On leave").length),
            "calendar",
          ],
        ].map(([a, b, c]) => (
          <div className="card" key={a}>
            <span>
              <Icon name={c as IconName} />
              {a}
            </span>
            <strong>{b}</strong>
          </div>
        ))}
      </div>
      <section className="card table-card">
        <div className="table-tools">
          <label className="table-search">
            <Icon name="search" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name, ID, or department"
            />
          </label>
          <select
            aria-label="Filter by department"
            value={departmentFilter}
            onChange={(event) => setDepartmentFilter(event.target.value)}
          >
            <option>All departments</option>
            {[...new Set([...departments, ...employees.map((employee) => employee.dept)])]
              .sort((a, b) => a.localeCompare(b))
              .map((department) => (
                <option key={department}>{department}</option>
              ))}
          </select>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option>All status</option>
            <option>Active</option>
            <option>On leave</option>
          </select>
          <Button
            kind="secondary"
            icon="filter"
            onClick={() => {
              setQuery("");
              setDepartmentFilter("All departments");
              setStatusFilter("All status");
              setSort("Name A–Z");
            }}
          >
            Reset filters
          </Button>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort employees"
          >
            <option>Name A–Z</option>
            <option>Newest first</option>
            <option>Department</option>
          </select>
          <Button kind="secondary" icon="download" onClick={exportEmployees}>
            Sheets CSV
          </Button>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>
                  <input type="checkbox" />
                </th>
                <th>EMPLOYEE</th>
                <th>EMPLOYEE ID</th>
                <th>DEPARTMENT</th>
                <th>JOINING DATE</th>
                <th>STATUS</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {sorted.map((p) => (
                <tr
                  key={p.id}
                  onClick={() => {
                    setSelected(p);
                    setView("profile");
                  }}
                >
                  <td onClick={(e) => e.stopPropagation()}>
                    <input type="checkbox" />
                  </td>
                  <td>
                    <div className="employee-cell">
                      <Avatar person={p} />
                      <div>
                        <strong>{p.name}</strong>
                        <span>{p.role}</span>
                      </div>
                    </div>
                  </td>
                  <td>{p.employeeId}</td>
                  <td>{p.dept}</td>
                  <td>{p.date}</td>
                  <td>
                    <Badge tone={p.status === "Active" ? "green" : "amber"}>{p.status}</Badge>
                  </td>
                  <td>
                    <button className="icon-btn small">
                      <Icon name="more" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {error && <p role="alert">{error}</p>}
        <div className="pagination">
          <span>
            Showing {sorted.length} of {employees.length} employees
          </span>
        </div>
      </section>
      {modal && <AddEmployee close={() => setModal(false)} onSave={saveEmployee} />}
      {importOpen && (
        <ImportEmployees close={() => setImportOpen(false)} onImport={importEmployeeRecords} />
      )}
    </div>
  );
}

function ImportEmployees({
  close,
  onImport,
}: {
  close: () => void;
  onImport: (records: NewEmployee[]) => Promise<void>;
}) {
  const [stage, setStage] = useState<"upload" | "mapping" | "done">("upload");
  const [records, setRecords] = useState<NewEmployee[]>([]);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const [importing, setImporting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function selectFile(file?: File) {
    if (!file) return;
    setError("");
    if (file.size > 10 * 1024 * 1024) {
      setError("CSV file must be 10 MB or smaller.");
      return;
    }
    try {
      const importedRecords = parseEmployeeCsv(await file.text());
      setRecords(importedRecords);
      setFileName(file.name);
      setStage("mapping");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not read the employee CSV.");
    }
  }

  async function importRecords() {
    setImporting(true);
    setError("");
    try {
      await onImport(records);
      setStage("done");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not import employee records.");
    } finally {
      setImporting(false);
    }
  }

  function downloadImportReport() {
    downloadModuleCsv(
      "employee-import-report",
      records.map((record, index) => ({
        id: record.employeeId,
        category: record.dept,
        title: record.name,
        details: `${record.role} | ${record.email} | ${record.date} | ${record.status}`,
        createdBy: "Adnan Sami Maheen",
        createdAt: index,
      })),
    );
  }

  return (
    <div className="modal-layer">
      <div className="modal card import-modal">
        <div className="modal-head">
          <div>
            <h3>Bulk import employees</h3>
            <p>Upload, map, and validate workforce records.</p>
          </div>
          <button className="icon-btn" onClick={close}>
            <Icon name="close" />
          </button>
        </div>
        <div className="stepper">
          {["Upload file", "Map columns", "Complete"].map((step, i) => (
            <span
              className={
                (stage === "upload" ? 0 : stage === "mapping" ? 1 : 2) >= i ? "active" : ""
              }
              key={step}
            >
              <i>{i + 1}</i>
              {step}
            </span>
          ))}
        </div>
        {stage === "upload" && (
          <>
            <input
              ref={inputRef}
              type="file"
              accept=".csv,text/csv"
              hidden
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                void selectFile(file);
              }}
            />
            <button className="upload-zone" onClick={() => inputRef.current?.click()}>
              <i>
                <Icon name="upload" size={28} />
              </i>
              <h3>Choose an employee CSV file</h3>
              <p>Export as CSV from Google Sheets or Excel, then select it here.</p>
              <strong>CSV · Maximum 10 MB · Up to 450 employees</strong>
            </button>
          </>
        )}
        {stage === "mapping" && (
          <div className="mapping">
            <div className="file-ready">
              <i>
                <Icon name="file" />
              </i>
              <div>
                <strong>{fileName}</strong>
                <span>{records.length} employee records</span>
              </div>
              <Badge>Validated</Badge>
            </div>
            <h4>Detected employee fields</h4>
            {[
              ["Name", "Employee name"],
              ["Email", "Work email"],
              ["Employee ID", "Unique employee ID"],
              ["Department", "Department"],
              ["Job title", "Job title"],
              ["Start date", "Joining date"],
            ].map((row) => (
              <div className="map-row" key={row[0]}>
                <span>{row[0]}</span>
                <Icon name="arrow" />
                <span>{row[1]}</span>
                <Icon name="check" />
              </div>
            ))}
          </div>
        )}
        {stage === "done" && (
          <div className="success-state">
            <div>
              <Icon name="check" size={34} />
            </div>
            <h3>{records.length} employees imported</h3>
            <p>Employee records were saved to Firestore.</p>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="modal-foot">
          <Button kind="tertiary" onClick={close}>
            {stage === "done" ? "Close" : "Cancel"}
          </Button>
          {stage === "mapping" && (
            <Button onClick={() => void importRecords()} disabled={importing}>
              {importing ? "Importing..." : `Import ${records.length} employees`}
            </Button>
          )}
          {stage === "done" && (
            <Button icon="download" onClick={downloadImportReport}>
              Download report
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function AddEmployee({
  close,
  onSave,
}: {
  close: () => void;
  onSave: (input: NewEmployee) => Promise<void>;
}) {
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [sampleEmployeeId] = useState(() => `HR-TEST-${Date.now().toString(36).toUpperCase()}`);
  return (
    <div className="modal-layer">
      <div className="modal card">
        <div className="modal-head">
          <div>
            <h3>{done ? "Employee added" : "Add new employee"}</h3>
            <p>
              {done ? "The profile is ready to use." : "Create a new employee record in HR NEXUS."}
            </p>
          </div>
          <button className="icon-btn" onClick={close}>
            <Icon name="close" />
          </button>
        </div>
        {done ? (
          <div className="success-state">
            <div>
              <Icon name="check" size={34} />
            </div>
            <h3>Welcome aboard!</h3>
            <p>The employee profile has been created and an invitation email has been sent.</p>
            <Button onClick={close}>Return to directory</Button>
          </div>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              const firstName = String(form.get("firstName") ?? "").trim();
              const lastName = String(form.get("lastName") ?? "").trim();
              setSaving(true);
              setError("");
              try {
                await onSave({
                  name: `${firstName} ${lastName}`.trim(),
                  email: String(form.get("email") ?? "").trim(),
                  employeeId: String(form.get("employeeId") ?? "").trim(),
                  dept: String(form.get("department") ?? ""),
                  role: String(form.get("jobTitle") ?? "").trim(),
                  date: String(form.get("startDate") ?? ""),
                  status: "Active",
                  employmentType: String(form.get("employmentType") ?? "Full-time"),
                });
                setDone(true);
              } catch (reason) {
                setError(reason instanceof Error ? reason.message : "Could not save employee.");
              } finally {
                setSaving(false);
              }
            }}
          >
            <p className="sample-note">
              Sample test values are prefilled. Saving adds this employee to Firestore.
            </p>
            <div className="form-grid">
              <label>
                First name
                <input
                  name="firstName"
                  required
                  placeholder="e.g. Adnan"
                  defaultValue="Adnan Sami"
                />
              </label>
              <label>
                Last name
                <input name="lastName" required placeholder="e.g. Maheen" defaultValue="Maheen" />
              </label>
              <label>
                Work email
                <input
                  name="email"
                  required
                  type="email"
                  placeholder="adnan.sami.maheen@company.com"
                  defaultValue="adnan.sami.maheen@example.com"
                />
              </label>
              <label>
                Employee ID
                <input name="employeeId" required defaultValue={sampleEmployeeId} />
              </label>
              <label>
                Department
                <select name="department">
                  {departments.map((department) => (
                    <option key={department}>{department}</option>
                  ))}
                </select>
              </label>
              <label>
                Job title
                <input
                  name="jobTitle"
                  required
                  placeholder="Product Designer"
                  defaultValue="Product Designer"
                />
              </label>
              <label>
                Employment type
                <select name="employmentType">
                  <option>Full-time</option>
                  <option>Contract</option>
                </select>
              </label>
              <label>
                Start date
                <input name="startDate" required type="date" defaultValue="2027-01-04" />
              </label>
            </div>
            {error && <p role="alert">{error}</p>}
            <div className="modal-foot">
              <Button kind="tertiary" type="button" onClick={close}>
                Cancel
              </Button>
              <Button icon="userPlus" type="submit">
                {saving ? "Saving..." : "Create employee"}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function EmployeeProfile({ person, back }: { person: EmployeeRecord; back: () => void }) {
  const [tab, setTab] = useState("Overview");
  const tabs = [
    "Overview",
    "Personal Information",
    "Employment",
    "Attendance",
    "Leave",
    "Payroll",
    "Performance",
    "Documents",
    "Assets",
    "Activity",
  ];
  return (
    <div className="content profile-page">
      <button className="back-link" onClick={back}>
        ‹ Back to employees
      </button>
      <section className="profile-hero card">
        <div className="profile-cover" />
        <div className="profile-main">
          <Avatar person={person} size="xl" />
          <div>
            <div className="name-line">
              <h2>{person.name}</h2>
              <Badge>Active</Badge>
            </div>
            <p>
              {person.role} · {person.dept}
            </p>
            <span>
              <Icon name="map" size={15} /> London, United Kingdom <b>•</b> {person.id}
            </span>
          </div>
          <div className="profile-actions">
            <Button kind="secondary" icon="mail">
              Message
            </Button>
            <Button icon="more">Actions</Button>
          </div>
        </div>
        <div className="tabs">
          {tabs.map((t) => (
            <button className={tab === t ? "active" : ""} onClick={() => setTab(t)} key={t}>
              {t}
            </button>
          ))}
        </div>
      </section>
      <div className="profile-grid">
        <section className="card details-card">
          <div className="card-title">
            <div>
              <h3>{tab === "Overview" ? "Personal details" : tab}</h3>
              <p>Employee information and records</p>
            </div>
            <button>Edit</button>
          </div>
          {tab === "Overview" ? (
            <div className="detail-grid">
              <Detail icon="mail" label="Work email" value="liam.anderson@hrnexus.co" />
              <Detail icon="phone" label="Phone" value="+44 20 7946 0982" />
              <Detail icon="calendar" label="Date of birth" value="24 September 1992" />
              <Detail icon="map" label="Address" value="18 Clerkenwell Road, London" />
              <Detail icon="building" label="Department" value="Product & Design" />
              <Detail icon="briefcase" label="Employment type" value="Full-time" />
            </div>
          ) : (
            <div className="empty-tab">
              <div>
                <Icon name={tab === "Documents" ? "file" : "chart"} size={28} />
              </div>
              <h3>{tab} record</h3>
              <p>
                Detailed {tab.toLowerCase()} information is securely available for this employee.
              </p>
              <Button kind="secondary">View full record</Button>
            </div>
          )}
        </section>
        <aside className="card reporting">
          <div className="card-title">
            <div>
              <h3>Reporting to</h3>
              <p>Direct manager</p>
            </div>
          </div>
          <div className="manager">
            <Avatar person={people[0]} size="lg" />
            <strong>{people[0].name}</strong>
            <span>{people[0].role}</span>
            <Button kind="secondary">View profile</Button>
          </div>
          <hr />
          <h4>
            Direct reports <span>4</span>
          </h4>
          {people.slice(2, 5).map((p) => (
            <div className="mini-person" key={p.id}>
              <Avatar person={p} size="sm" />
              <div>
                <strong>{p.name}</strong>
                <span>{p.role}</span>
              </div>
            </div>
          ))}
        </aside>
        <section className="card timeline">
          <div className="card-title">
            <div>
              <h3>Recent activity</h3>
              <p>Latest changes to this profile</p>
            </div>
            <button>View all</button>
          </div>
          {[
            ["Performance review completed", "May 10, 2025"],
            ["Annual leave request approved", "May 6, 2025"],
            ["New document uploaded · NDA.pdf", "Apr 28, 2025"],
          ].map((x, i) => (
            <div className="timeline-row" key={x[0]}>
              <i className={i === 0 ? "blue" : i === 1 ? "green" : "violet"}>
                <Icon name={i === 0 ? "target" : i === 1 ? "check" : "file"} size={16} />
              </i>
              <div>
                <strong>{x[0]}</strong>
                <span>{x[1]} · by Sophia Martinez</span>
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}

function Detail({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <div className="detail">
      <i>
        <Icon name={icon} />
      </i>
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
    </div>
  );
}

function Leave({
  uid,
  role,
  userName,
}: {
  uid: string;
  role: UserProfile["role"];
  userName: string;
}) {
  const [modal, setModal] = useState(false);
  const [requests, setRequests] = useState<LeaveRequestRecord[]>([]);
  const [error, setError] = useState("");
  const isHr = role === "admin" || role === "hr";
  useEffect(() => {
    try {
      return subscribeLeaveRequests(uid, isHr, setRequests, (reason) => setError(reason.message));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load leave requests.");
    }
  }, [uid, isHr]);

  async function saveRequest(input: Omit<LeaveRequestRecord, "id" | "status" | "createdAt">) {
    await createLeaveRequest(input);
    setModal(false);
  }

  async function decideRequest(requestId: string, status: "approved" | "rejected") {
    setError("");
    try {
      await updateLeaveRequestStatus(requestId, status);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update the leave request.");
    }
  }

  function exportLeaveRequestsCsv() {
    const records: ModuleRecord[] = requests.map((request) => ({
      id: request.id,
      category: request.type,
      title: `${request.employeeName} · ${request.status}`,
      details: `${request.startDate} to ${request.endDate} — ${request.reason}`,
      createdBy: request.uid,
      createdAt: request.createdAt,
    }));
    downloadModuleCsv("Leave Management", records);
  }

  function exportLeaveRequestsPdf() {
    downloadPdfReport(
      "Leave management report",
      requests.map(
        (request) =>
          `${request.employeeName} | ${request.type} | ${request.startDate} to ${request.endDate} | ${request.status} | ${request.reason}`,
      ),
    );
  }

  return (
    <div className="content">
      <section className="welcome">
        <div>
          <p>Time off</p>
          <h2>Leave management</h2>
          <span>Manage policies, balances, requests, and team availability.</span>
        </div>
        <div>
          <Button kind="secondary" icon="download" onClick={exportLeaveRequestsCsv}>
            Sheets CSV
          </Button>
          <Button kind="secondary" icon="file" onClick={exportLeaveRequestsPdf}>
            PDF
          </Button>
          <Button icon="plus" onClick={() => setModal(true)}>
            Apply for leave
          </Button>
        </div>
      </section>
      <div className="metrics leave-metrics">
        <Metric
          title="Available leave"
          value="18.5 days"
          delta="+2.0 days"
          icon="calendar"
          color="blue"
        />
        <Metric
          title="Used this year"
          value="8 days"
          delta="+1.0 day"
          icon="check"
          color="violet"
        />
        <Metric
          title="Pending requests"
          value="12"
          delta="-3 requests"
          icon="clock"
          color="amber"
        />
        <Metric title="Team on leave" value="27" delta="-2.1%" icon="users" color="green" />
      </div>
      <div className="leave-grid">
        <section className="card request-list">
          <div className="card-title">
            <div>
              <h3>{isHr ? "Leave requests" : "My leave requests"}</h3>
              <p>
                {isHr ? "Review your team’s upcoming time off" : "Track your submitted time off"}
              </p>
            </div>
          </div>
          {requests.map((request) => {
            const person = {
              initials: request.employeeName
                .split(/\s+/)
                .filter(Boolean)
                .map((part) => part[0])
                .join("")
                .slice(0, 2)
                .toUpperCase(),
              tone: "blue",
            };
            return (
              <div className="leave-request" key={request.id}>
                <Avatar person={person} size="lg" />
                <div className="request-info">
                  <div>
                    <strong>{request.employeeName}</strong>
                    <Badge tone={request.status === "pending" ? "amber" : "green"}>
                      {request.type} · {request.status}
                    </Badge>
                  </div>
                  <p>
                    {request.startDate} – {request.endDate}
                  </p>
                  <span>{request.reason || "No reason provided."}</span>
                </div>
                {request.status !== "pending" ? (
                  <Badge tone={request.status === "approved" ? "green" : "red"}>
                    {request.status}
                  </Badge>
                ) : isHr ? (
                  <div className="request-actions">
                    <Button
                      kind="tertiary"
                      onClick={() => void decideRequest(request.id, "rejected")}
                    >
                      Reject
                    </Button>
                    <Button onClick={() => void decideRequest(request.id, "approved")}>
                      Approve
                    </Button>
                  </div>
                ) : (
                  <Badge tone="amber">Pending</Badge>
                )}
              </div>
            );
          })}
          {!requests.length && !error && <p>No leave requests yet.</p>}
          {error && <p role="alert">{error}</p>}
        </section>
        <section className="card balance-card">
          <div className="card-title">
            <div>
              <h3>My leave balance</h3>
              <p>Calendar year 2025</p>
            </div>
          </div>
          {[
            ["Annual leave", 18.5, 25, "blue"],
            ["Sick leave", 8, 12, "violet"],
            ["Personal leave", 3, 5, "amber"],
          ].map(([a, b, c, d]) => (
            <div className="balance" key={a}>
              <div>
                <strong>{a}</strong>
                <span>
                  {b} of {c} days available
                </span>
              </div>
              <div className="balance-track">
                <i className={d as string} style={{ width: `${(Number(b) / Number(c)) * 100}%` }} />
              </div>
            </div>
          ))}
          <Button kind="secondary">View leave policy</Button>
        </section>
      </div>
      {modal && (
        <LeaveModal
          close={() => setModal(false)}
          onSave={saveRequest}
          uid={uid}
          userName={userName}
        />
      )}
    </div>
  );
}

function LeaveModal({
  close,
  onSave,
  uid,
  userName,
}: {
  close: () => void;
  onSave: (input: Omit<LeaveRequestRecord, "id" | "status" | "createdAt">) => Promise<void>;
  uid: string;
  userName: string;
}) {
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="modal-layer">
      <div className="modal card">
        <div className="modal-head">
          <div>
            <h3>{done ? "Request submitted" : "Apply for leave"}</h3>
            <p>{done ? "Your manager has been notified." : "Submit time off for approval."}</p>
          </div>
          <button className="icon-btn" onClick={close}>
            <Icon name="close" />
          </button>
        </div>
        {done ? (
          <div className="success-state">
            <div>
              <Icon name="check" size={34} />
            </div>
            <h3>All set</h3>
            <p>Your annual leave request is now pending approval.</p>
            <Button onClick={close}>Done</Button>
          </div>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              const startDate = String(form.get("startDate") ?? "");
              const endDate = String(form.get("endDate") ?? "");
              if (endDate < startDate) {
                setError("End date must be on or after the start date.");
                return;
              }
              setSaving(true);
              setError("");
              try {
                await onSave({
                  uid,
                  employeeName: userName,
                  type: String(form.get("type") ?? "Annual leave"),
                  startDate,
                  endDate,
                  reason: String(form.get("reason") ?? "").trim(),
                });
                setDone(true);
              } catch (reason) {
                setError(
                  reason instanceof Error ? reason.message : "Could not submit the request.",
                );
              } finally {
                setSaving(false);
              }
            }}
          >
            <p className="sample-note">
              Sample test values are prefilled. Saving creates a real leave request in Firestore.
            </p>
            <div className="form-grid">
              <label className="full">
                Leave type
                <select name="type">
                  <option>Annual leave</option>
                  <option>Sick leave</option>
                  <option>Personal leave</option>
                </select>
              </label>
              <label>
                Start date
                <input name="startDate" required type="date" defaultValue="2027-01-11" />
              </label>
              <label>
                End date
                <input name="endDate" required type="date" defaultValue="2027-01-12" />
              </label>
              <label className="full">
                Reason
                <textarea
                  name="reason"
                  defaultValue="Sample test request: family appointment."
                  placeholder="Add a short note for your manager..."
                  rows={4}
                />
              </label>
            </div>
            {error && <p role="alert">{error}</p>}
            <div className="modal-foot">
              <Button kind="tertiary" type="button" onClick={close}>
                Cancel
              </Button>
              <Button type="submit">{saving ? "Submitting..." : "Submit request"}</Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

const candidates = [
  {
    name: "Adnan Sami Maheen",
    initials: "ASM",
    tone: "coral",
    role: "Senior Product Designer",
    tag: "Applied 2d ago",
  },
  {
    name: "James Wilson",
    initials: "JW",
    tone: "blue",
    role: "Frontend Engineer",
    tag: "Applied 3d ago",
  },
  {
    name: "Amara Okafor",
    initials: "AO",
    tone: "violet",
    role: "People Partner",
    tag: "Applied 4d ago",
  },
  {
    name: "Daniel Kim",
    initials: "DK",
    tone: "green",
    role: "Frontend Engineer",
    tag: "Interview tomorrow",
  },
  {
    name: "Elena Rossi",
    initials: "ER",
    tone: "amber",
    role: "Product Designer",
    tag: "Assessment due",
  },
  {
    name: "Marcus Reed",
    initials: "MR",
    tone: "navy",
    role: "Sales Director",
    tag: "Offer pending",
  },
];

function Recruitment() {
  const [selected, setSelected] = useState<(typeof candidates)[number] | null>(null);
  const columns = [
    ["Applied", candidates.slice(0, 3), "blue"],
    ["Screening", candidates.slice(3, 4), "violet"],
    ["Interview", candidates.slice(4, 5), "amber"],
    ["Offer", candidates.slice(5), "green"],
  ];
  return (
    <div className="content recruitment">
      <section className="welcome">
        <div>
          <p>Talent acquisition</p>
          <h2>Recruitment pipeline</h2>
          <span>Track candidates from first contact to signed offer.</span>
        </div>
        <div>
          <Button kind="secondary" icon="calendar">
            Interviews
          </Button>
          <Button icon="plus">Create job</Button>
        </div>
      </section>
      <div className="pipeline-stats">
        {[
          ["Open positions", "8"],
          ["Total candidates", "142"],
          ["Interviews this week", "18"],
          ["Offers pending", "6"],
        ].map((x) => (
          <div className="card" key={x[0]}>
            <span>{x[0]}</span>
            <strong>{x[1]}</strong>
          </div>
        ))}
      </div>
      <div className="kanban">
        {columns.map(([title, list, tone]) => (
          <section className="kanban-col" key={title as string}>
            <div className="kanban-head">
              <div>
                <i className={tone as string} />
                <strong>{title as string}</strong>
                <span>{(list as typeof candidates).length}</span>
              </div>
              <Icon name="more" />
            </div>
            {(list as typeof candidates).map((p) => (
              <button className="candidate card" key={p.name} onClick={() => setSelected(p)}>
                <div className="candidate-top">
                  <Avatar person={p} />
                  <Badge tone="gray">92% match</Badge>
                </div>
                <strong>{p.name}</strong>
                <span>{p.role}</span>
                <div className="skills">
                  <i>Figma</i>
                  <i>Research</i>
                  <i>+2</i>
                </div>
                <footer>
                  <span>
                    <Icon name="clock" size={13} />
                    {p.tag}
                  </span>
                  <Icon name="more" />
                </footer>
              </button>
            ))}
            <button className="add-card">
              <Icon name="plus" /> Add candidate
            </button>
          </section>
        ))}
      </div>
      {selected && (
        <div className="drawer-layer" onClick={() => setSelected(null)}>
          <aside className="candidate-drawer" onClick={(e) => e.stopPropagation()}>
            <button className="icon-btn drawer-close" onClick={() => setSelected(null)}>
              <Icon name="close" />
            </button>
            <div className="candidate-profile">
              <Avatar person={selected} size="xl" />
              <h2>{selected.name}</h2>
              <p>{selected.role}</p>
              <Badge tone="blue">Interview stage</Badge>
            </div>
            <div className="candidate-actions">
              <Button icon="calendar">Schedule interview</Button>
              <Button kind="secondary" icon="mail">
                Email
              </Button>
            </div>
            <hr />
            <h3>Candidate overview</h3>
            <div className="detail-stack">
              <Detail
                icon="mail"
                label="Email"
                value={`${selected.name.toLowerCase().replace(/\s+/g, ".")}@mail.com`}
              />
              <Detail icon="map" label="Location" value="London, United Kingdom" />
              <Detail icon="briefcase" label="Experience" value="7 years" />
            </div>
            <h3>Skills</h3>
            <div className="skills large">
              <i>Product strategy</i>
              <i>Figma</i>
              <i>Research</i>
              <i>Design systems</i>
            </div>
            <h3>Recruiter notes</h3>
            <p className="note">
              Strong portfolio and excellent communication. Recommended to advance to the panel
              interview.
            </p>
          </aside>
        </div>
      )}
    </div>
  );
}

function AIPage() {
  const [messages, setMessages] = useState<{ from: string; text: string }[]>([
    {
      from: "ai",
      text: "Good morning, Adnan Sami Maheen. I’m NEXUS Intelligence. Ask me an HR question, and I’ll give you a practical answer. I don’t have access to your company’s private policies unless you provide them.",
    },
  ]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const messagesEnd = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy]);

  async function send(value = text) {
    const question = value.trim();
    if (!question || busy) return;
    setText("");
    setError("");
    setBusy(true);
    const nextMessages = [...messages, { from: "user", text: question }];
    setMessages(nextMessages);
    try {
      const history = nextMessages
        .slice(1)
        .slice(-12)
        .map((message) => ({
          role: message.from === "ai" ? ("model" as const) : ("user" as const),
          text: message.text,
        }));
      while (history[0]?.role === "model") history.shift();
      const answer = await askHrAssistant(history);
      setMessages((current) => [...current, { from: "ai", text: answer }]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The HR assistant could not answer.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="ai-layout">
      <aside className="ai-history">
        <Button
          icon="plus"
          disabled={busy}
          onClick={() => {
            setMessages([
              {
                from: "ai",
                text: "Hi Adnan Sami Maheen. Ask me an HR question. I can provide general guidance, but I don’t have access to your company’s private policies.",
              },
            ]);
            setText("");
            setError("");
          }}
        >
          New conversation
        </Button>
        <span>RECENT</span>
        {[
          "Workforce turnover analysis",
          "Q2 hiring plan",
          "Leave policy summary",
          "Payroll variance report",
        ].map((x, i) => (
          <button key={x} onClick={() => void send(x)} disabled={busy}>
            <Icon name={i === 0 ? "chart" : "file"} />
            {x}
          </button>
        ))}
      </aside>
      <main className="ai-main">
        <div className="ai-brand">
          <div className="ai-orb">
            <Icon name="spark" size={28} />
          </div>
          <div>
            <span>HR NEXUS</span>
            <h2>INTELLIGENCE</h2>
          </div>
          <Button
            kind="secondary"
            icon="download"
            onClick={() =>
              downloadPdfReport(
                "HR NEXUS AI conversation",
                messages.map(
                  (message) =>
                    `${message.from === "ai" ? "Assistant" : "Adnan Sami Maheen"}: ${message.text}`,
                ),
              )
            }
          >
            PDF
          </Button>
          <Badge tone="violet">Gemini AI</Badge>
        </div>
        <div className="messages">
          {messages.map((m, i) => (
            <div className={`message ${m.from}`} key={i}>
              {m.from === "ai" && (
                <div className="ai-avatar">
                  <Icon name="spark" />
                </div>
              )}
              <div>{m.text}</div>
            </div>
          ))}
          {busy && (
            <p className="ai-status" role="status">
              NEXUS is preparing an answer...
            </p>
          )}
          <div ref={messagesEnd} />
        </div>
        {messages.length === 1 && (
          <div className="suggestions">
            {[
              "Analyze employee turnover trends",
              "Summarize our leave policy",
              "Create a monthly HR report",
              "Show recruitment bottlenecks",
            ].map((x, i) => (
              <button key={x} onClick={() => void send(x)} disabled={busy}>
                <i>
                  <Icon name={["chart", "book", "file", "briefcase"][i] as IconName} />
                </i>
                <span>
                  {x}
                  <small>
                    {
                      [
                        "Compare teams and identify risk",
                        "Answer from company policies",
                        "Build an executive-ready summary",
                        "Find where candidates drop off",
                      ][i]
                    }
                  </small>
                </span>
                <Icon name="arrow" />
              </button>
            ))}
          </div>
        )}
        <form
          className="ai-input"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            void send();
          }}
        >
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Ask anything about your workforce..."
            rows={1}
            disabled={busy}
          />
          <div>
            <span>
              General HR guidance only. Verify legal and company-policy decisions with HR.
            </span>
            <button disabled={busy || !text.trim()} aria-label="Send message">
              <Icon name="send" />
            </button>
          </div>
        </form>
        {error && (
          <p role="alert" className="ai-error">
            {error}
          </p>
        )}
      </main>
    </div>
  );
}

function SettingsPage() {
  const [section, setSection] = useState("Roles & permissions");
  const settings = [
    "Company profile",
    "User management",
    "Roles & permissions",
    "Notifications",
    "Security settings",
    "Attendance policies",
    "Leave policies",
    "Payroll configuration",
    "Localization",
    "Theme",
  ];
  return (
    <div className="content">
      <section className="welcome">
        <div>
          <p>Administration</p>
          <h2>Settings</h2>
          <span>Configure your organization, access, policies, and preferences.</span>
        </div>
        <Button>Save changes</Button>
      </section>
      <div className="settings-layout">
        <aside className="card settings-nav">
          {settings.map((x) => (
            <button className={section === x ? "active" : ""} onClick={() => setSection(x)} key={x}>
              <Icon
                name={x.includes("Role") ? "shield" : x.includes("User") ? "users" : "settings"}
              />
              {x}
              <Icon name="arrow" size={14} />
            </button>
          ))}
        </aside>
        <section className="card settings-panel">
          <div className="card-title">
            <div>
              <h3>{section}</h3>
              <p>
                {section === "Roles & permissions"
                  ? "Control what each role can view and manage."
                  : `Manage organization-wide ${section.toLowerCase()}.`}
              </p>
            </div>
            {section === "Roles & permissions" && <Button icon="plus">Create role</Button>}
          </div>
          {section === "Roles & permissions" ? (
            <div className="roles-table">
              {[
                ["Super Admin", "4", "Full system access", "navy"],
                ["HR Director", "8", "People, analytics, approvals", "violet"],
                ["HR Manager", "14", "Employees, leave, attendance", "blue"],
                ["Finance Manager", "6", "Payroll, expenses, reports", "green"],
                ["Employee", "1,216", "Self-service access", "amber"],
              ].map((x) => (
                <div key={x[0]}>
                  <i className={x[3]}>
                    <Icon name="shield" />
                  </i>
                  <div>
                    <strong>{x[0]}</strong>
                    <span>{x[2]}</span>
                  </div>
                  <b>{x[1]} users</b>
                  <button className="icon-btn">
                    <Icon name="more" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="settings-form">
              <label>
                Organization display name
                <input defaultValue="HR NEXUS Global" />
              </label>
              <label>
                Default configuration
                <select>
                  <option>Enterprise standard</option>
                </select>
              </label>
              <label className="toggle-row">
                <span>
                  <strong>Enable {section}</strong>
                  <small>Apply this configuration across the organization.</small>
                </span>
                <input type="checkbox" defaultChecked />
              </label>
              <label className="toggle-row">
                <span>
                  <strong>Manager approvals</strong>
                  <small>Require an additional approval step.</small>
                </span>
                <input type="checkbox" />
              </label>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

const moduleData: Record<string, { subtitle: string; stats: string[]; items: string[] }> = {
  Dashboard: {
    subtitle: "Organization-wide people, operations, and approvals overview.",
    stats: ["1,248 Employees", "94.2% Attendance", "12 Pending approvals", "34 New hires"],
    items: ["Workforce overview", "Attendance snapshot", "Approval follow-up", "Hiring update"],
  },
  Organization: {
    subtitle: "Structure teams, departments, branches, and reporting lines.",
    stats: ["12 Departments", "8 Global offices", "146 Managers", "1,248 Positions"],
    items: [
      "Company structure",
      "Branch management",
      "Department management",
      "Organization chart",
    ],
  },
  Attendance: {
    subtitle: "Monitor working hours, presence, and schedule adherence.",
    stats: ["94.2% Attendance", "1,134 Present", "25 Late arrivals", "46 Remote"],
    items: ["Daily attendance", "Attendance calendar", "Correction requests", "Overtime records"],
  },
  "Shift & Roster": {
    subtitle: "Plan schedules, coverage, rotations, and shift changes.",
    stats: ["18 Active shifts", "96% Coverage", "7 Swap requests", "3 Conflicts"],
    items: ["Weekly roster", "Employee scheduling", "Shift creation", "Swap requests"],
  },
  Payroll: {
    subtitle: "Process global payroll accurately, securely, and on time.",
    stats: ["$4.28M Gross payroll", "$842K Deductions", "$3.44M Net payroll", "1,196 Paid"],
    items: ["Payroll processing", "Salary structure", "Payslip management", "Tax configuration"],
  },
  Onboarding: {
    subtitle: "Deliver consistent employee journeys from offer to day one.",
    stats: ["34 New hires", "87% Complete", "128 Open tasks", "12 Starting soon"],
    items: ["New hire checklist", "Document collection", "Task assignment", "Offboarding requests"],
  },
  Performance: {
    subtitle: "Align goals, reviews, feedback, and career development.",
    stats: ["82% Review completion", "4.3 Avg. rating", "684 Active goals", "91% Goal alignment"],
    items: ["Performance reviews", "KPI management", "OKR management", "Feedback"],
  },
  "Learning & Development": {
    subtitle: "Develop skills with curated learning and certifications.",
    stats: ["42 Active courses", "74% Completion", "318 Certificates", "1,826 Learning hours"],
    items: ["Course library", "Training programs", "Learning progress", "Training calendar"],
  },
  Benefits: {
    subtitle: "Manage employee benefits, enrollment, and compensation.",
    stats: ["92% Enrolled", "14 Benefit plans", "$1.8M Plan value", "23 Pending choices"],
    items: ["Employee benefits", "Compensation structure", "Benefit enrollment", "Benefit reports"],
  },
  Expenses: {
    subtitle: "Streamline expense submissions, approvals, and reimbursement.",
    stats: ["$84K This month", "142 Submissions", "18 Pending", "$6.2K Flagged"],
    items: ["Submit expense", "Expense requests", "Approval queue", "Reimbursement history"],
  },
  Documents: {
    subtitle: "A secure, searchable home for workforce documentation.",
    stats: ["8,492 Documents", "126 Expiring soon", "32 Categories", "99.8% Verified"],
    items: ["Employee documents", "Company documents", "Document categories", "Expiring documents"],
  },
  "Employee Engagement": {
    subtitle: "Build a connected, recognized, and engaged workforce.",
    stats: ["78 eNPS score", "86% Survey response", "142 Recognitions", "8 Upcoming events"],
    items: ["Announcements", "Employee surveys", "Recognition & rewards", "Company events"],
  },
  "HR Helpdesk": {
    subtitle: "Resolve employee questions with speed and transparency.",
    stats: ["38 Open tickets", "2.4h Response time", "94% SLA met", "4.8 CSAT"],
    items: ["Support tickets", "Create ticket", "Knowledge base", "Ticket assignment"],
  },
  "Asset Management": {
    subtitle: "Track, assign, and recover company equipment.",
    stats: ["2,418 Total assets", "2,192 Assigned", "42 In repair", "18 Returns due"],
    items: ["Company assets", "Assign asset", "Return asset", "Asset history"],
  },
  "Reports & Analytics": {
    subtitle: "Turn people data into clear, actionable decisions.",
    stats: ["24 Live dashboards", "68 Saved reports", "12 Scheduled exports", "99.2% Data quality"],
    items: ["Workforce analytics", "Attendance reports", "Payroll reports", "Turnover analysis"],
  },
  "Workflow Automation": {
    subtitle: "Automate repetitive work and multi-step approvals.",
    stats: [
      "42 Active workflows",
      "1,284 Runs this month",
      "286 Hours saved",
      "98.6% Success rate",
    ],
    items: ["Workflow builder", "Approval management", "Templates", "Automation history"],
  },
  "Compliance & Audit": {
    subtitle: "Protect the organization with robust controls and auditability.",
    stats: ["98% Compliance score", "2 Open risks", "8,426 Audit events", "0 Critical alerts"],
    items: ["Audit logs", "User activity", "Permission history", "Policy management"],
  },
  Recruitment: {
    subtitle: "Track candidates, interviews, hiring plans, and offers.",
    stats: ["8 Open roles", "142 Candidates", "26 Interviews", "11 Offers"],
    items: ["Open roles", "Candidate profiles", "Interview schedules", "Offer approvals"],
  },
  "AI Assistant": {
    subtitle: "Save workforce questions, insight requests, and report ideas.",
    stats: ["4 Saved prompts", "12 Reports", "6 Team insights", "3 Follow-ups"],
    items: ["Workforce questions", "Report requests", "Team insights", "Follow-up actions"],
  },
  Settings: {
    subtitle: "Review organization settings and administrative configuration changes.",
    stats: ["5 Roles", "12 Policies", "4 Regions", "2 Pending changes"],
    items: ["Company profile", "User access", "Policy updates", "Notification preferences"],
  },
  "Employee Self-Service": {
    subtitle: "Track personal requests, tasks, documents, and updates.",
    stats: ["3 My tasks", "2 Requests", "1 Document", "1 Profile update"],
    items: ["Personal tasks", "My requests", "Document requests", "Profile updates"],
  },
};

function getDemoModuleRecords(moduleName: string, categories: string[]): ModuleRecord[] {
  const people = ["Adnan Sami Maheen", "James Wilson", "Amara Okafor", "Daniel Kim"];
  const statuses = ["Ready for review", "In progress", "Completed", "Scheduled"];
  const demoDate = Date.UTC(2026, 11, 1);
  return categories.map((category, index) => ({
    id: `demo-${moduleName}-${index}`,
    category,
    title: `${people[index % people.length]} · ${category}`,
    details: `Sample ${moduleName.toLowerCase()} entry for testing. Status: ${statuses[index % statuses.length]}.`,
    createdBy: "Demo data",
    createdAt: demoDate - index * 86400000,
  }));
}

function parseCsvRows(csv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const input = csv.replace(/^\uFEFF/, "");

  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (quoted) {
      if (character === '"' && input[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        field += character;
      }
    } else if (character === '"' && field.length === 0) {
      quoted = true;
    } else if (character === ",") {
      row.push(field);
      field = "";
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && input[index + 1] === "\n") index += 1;
      row.push(field);
      if (row.some((cell) => cell.trim())) rows.push(row);
      row = [];
      field = "";
    } else {
      field += character;
    }
  }

  if (quoted) throw new Error("The CSV file has an unclosed quoted field.");
  row.push(field);
  if (row.some((cell) => cell.trim())) rows.push(row);
  return rows;
}

function parseEmployeeCsv(csv: string): NewEmployee[] {
  const rows = parseCsvRows(csv);
  const headers = rows[0]?.map((header) => header.trim().toLowerCase()) ?? [];
  const column = (...names: string[]) => headers.findIndex((header) => names.includes(header));
  const nameIndex = column("name", "full name", "employee name");
  const firstNameIndex = column("first name");
  const lastNameIndex = column("last name");
  const emailIndex = column("email", "work email", "email address");
  const idIndex = column("employee id", "employeeid", "id");
  const departmentIndex = column("department", "team");
  const jobTitleIndex = column("job title", "title", "role");
  const dateIndex = column("start date", "joining date", "date");
  const statusIndex = column("status");
  const employmentTypeIndex = column("employment type", "employmenttype");

  if (
    (nameIndex < 0 && (firstNameIndex < 0 || lastNameIndex < 0)) ||
    emailIndex < 0 ||
    idIndex < 0 ||
    departmentIndex < 0 ||
    jobTitleIndex < 0 ||
    dateIndex < 0
  ) {
    throw new Error(
      "CSV needs Name (or First Name and Last Name), Email, Employee ID, Department, Job title, and Start date columns.",
    );
  }
  const dataRows = rows.slice(1);
  if (!dataRows.length) throw new Error("The CSV has no employees to import.");
  if (dataRows.length > 450) throw new Error("Import up to 450 employees at a time.");

  return dataRows.map((row, index) => {
    const name =
      nameIndex >= 0
        ? (row[nameIndex] ?? "").trim()
        : `${row[firstNameIndex] ?? ""} ${row[lastNameIndex] ?? ""}`.trim();
    const email = (row[emailIndex] ?? "").trim();
    const employeeId = (row[idIndex] ?? "").trim();
    const dept = (row[departmentIndex] ?? "").trim();
    const jobTitle = (row[jobTitleIndex] ?? "").trim();
    const date = (row[dateIndex] ?? "").trim();
    if (!name || !email || !employeeId || !dept || !jobTitle || !date) {
      throw new Error(`Row ${index + 2}: required employee values cannot be empty.`);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error(`Row ${index + 2}: "${email}" is not a valid email address.`);
    }
    return {
      name,
      email,
      employeeId,
      dept,
      role: jobTitle,
      date,
      status: statusIndex >= 0 ? (row[statusIndex] || "Active").trim() : "Active",
      employmentType:
        employmentTypeIndex >= 0 ? (row[employmentTypeIndex] || "Full-time").trim() : "Full-time",
    };
  });
}

function getCsvModuleRecords(
  csv: string,
  moduleName: string,
  categories: string[],
  uid: string,
): Omit<ModuleRecord, "id" | "createdAt">[] {
  const rows = parseCsvRows(csv);
  const headers = rows[0]?.map((header) => header.trim().toLowerCase()) ?? [];
  const categoryIndex = headers.indexOf("category");
  const titleIndex = headers.indexOf("title");
  const detailsIndex = headers.indexOf("details");
  if (categoryIndex < 0 || titleIndex < 0 || detailsIndex < 0) {
    throw new Error("CSV needs Category, Title, and Details columns.");
  }

  const dataRows = rows.slice(1);
  if (!dataRows.length) throw new Error("The CSV has no records to import.");
  if (dataRows.length > 500) throw new Error("Import up to 500 records at a time.");

  return dataRows.map((row, index) => {
    const category = row[categoryIndex]?.trim() ?? "";
    const title = row[titleIndex]?.trim() ?? "";
    const details = row[detailsIndex]?.trim() ?? "";
    if (!categories.includes(category)) {
      throw new Error(`Row ${index + 2}: "${category}" is not a workspace in ${moduleName}.`);
    }
    if (!title) throw new Error(`Row ${index + 2}: Title cannot be empty.`);
    return { category, title, details, createdBy: uid };
  });
}

function downloadModuleCsv(moduleName: string, records: ModuleRecord[]) {
  const csvRows = [
    ["Category", "Title", "Details", "Created by"],
    ...records.map((record) => [record.category, record.title, record.details, record.createdBy]),
  ];
  const csv = csvRows
    .map((row) => row.map((field) => `"${field.replace(/"/g, '""')}"`).join(","))
    .join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${moduleName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function downloadPdfReport(title: string, rows: string[]) {
  const toAscii = (value: string) => value.normalize("NFKD").replace(/[^\x20-\x7E]/g, "?");
  const wrap = (value: string) => {
    const text = toAscii(value);
    const lines: string[] = [];
    for (let start = 0; start < text.length; start += 96) {
      lines.push(text.slice(start, start + 96));
    }
    return lines.length ? lines : [""];
  };
  const contentLines = [`Generated ${new Date().toLocaleString()}`, "", ...rows.flatMap(wrap)];
  const pageLines: string[][] = [];
  for (let index = 0; index < contentLines.length; index += 48) {
    pageLines.push(contentLines.slice(index, index + 48));
  }
  if (!pageLines.length) pageLines.push([]);

  const escape = (value: string) => value.replace(/([\\()])/g, "\\$1");
  const objects: string[] = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${pageLines.map((_, index) => `${4 + index * 2} 0 R`).join(" ")}] /Count ${pageLines.length} >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];

  pageLines.forEach((lines, index) => {
    const pageObject = 4 + index * 2;
    const contentObject = pageObject + 1;
    const commands = [
      "BT",
      "/F1 16 Tf",
      "50 750 Td",
      `(${escape(toAscii(title))}) Tj`,
      "/F1 9 Tf",
      "0 -28 Td",
      ...lines.flatMap((line) => [`(${escape(line)}) Tj`, "0 -14 Td"]),
      "ET",
    ].join("\n");
    objects[pageObject - 1] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentObject} 0 R >>`;
    objects[contentObject - 1] = `<< /Length ${commands.length} >>\nstream\n${commands}\nendstream`;
  });

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  const url = URL.createObjectURL(new Blob([pdf], { type: "application/pdf" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.pdf`;
  link.click();
  URL.revokeObjectURL(url);
}

function downloadModulePdf(moduleName: string, records: ModuleRecord[]) {
  downloadPdfReport(
    `${moduleName} workspace report`,
    records.map(
      (record) => `${record.category} | ${record.title} | ${record.details} | ${record.createdBy}`,
    ),
  );
}

function GenericModule({
  name,
  uid,
  role,
}: {
  name: string;
  uid: string;
  role: UserProfile["role"];
}) {
  const d = moduleData[name] || moduleData.Organization;
  const [records, setRecords] = useState<ModuleRecord[]>([]);
  const [workspace, setWorkspace] = useState("");
  const [modal, setModal] = useState(false);
  const [error, setError] = useState("");
  const [importMessage, setImportMessage] = useState("");
  const [importing, setImporting] = useState(false);
  const importInput = useRef<HTMLInputElement>(null);
  const demoRecords = useMemo(() => getDemoModuleRecords(name, d.items), [name, d.items]);
  useEffect(() => {
    try {
      return subscribeModuleRecords(name, setRecords, (reason) => setError(reason.message));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : `Could not load ${name} records.`);
    }
  }, [name]);

  async function saveRecord(input: Omit<ModuleRecord, "id" | "createdAt">) {
    await createModuleRecord(name, { ...input, createdBy: uid });
    setModal(false);
  }

  async function importFromGoogleSheets(file: File) {
    setError("");
    setImportMessage("");
    setImporting(true);
    try {
      const newRecords = getCsvModuleRecords(await file.text(), name, d.items, uid);
      await createModuleRecords(name, newRecords);
      setImportMessage(`${newRecords.length} records imported from the Google Sheets CSV.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not import the CSV file.");
    } finally {
      setImporting(false);
      if (importInput.current) importInput.current.value = "";
    }
  }

  function exportRecords() {
    downloadModuleCsv(name, [...demoRecords, ...records]);
  }

  const allRecords = [...demoRecords, ...records];
  const visibleRecords = workspace
    ? allRecords.filter((record) => record.category === workspace)
    : allRecords;
  return (
    <div className="content">
      <section className="welcome">
        <div>
          <p>HR NEXUS workspace</p>
          <h2>{name}</h2>
          <span>{d.subtitle}</span>
        </div>
        <div>
          <input
            ref={importInput}
            type="file"
            accept=".csv,text/csv"
            hidden
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              if (file) void importFromGoogleSheets(file);
            }}
          />
          <Button kind="secondary" icon="download" onClick={exportRecords}>
            Sheets CSV
          </Button>
          <Button
            kind="secondary"
            icon="file"
            onClick={() => downloadModulePdf(name, [...demoRecords, ...records])}
          >
            PDF
          </Button>
          <Button
            kind="secondary"
            icon="upload"
            disabled={role === "employee" || importing}
            onClick={() => importInput.current?.click()}
          >
            {importing ? "Importing..." : "Import from Sheets"}
          </Button>
          <Button icon="plus" disabled={role === "employee"} onClick={() => setModal(true)}>
            Create new
          </Button>
        </div>
      </section>
      <div className="module-stats">
        {d.stats.map((s, i) => (
          <div className="card" key={s}>
            <i className={["blue", "violet", "green", "amber"][i]}>
              <Icon name={["chart", "users", "check", "clock"][i] as IconName} />
            </i>
            <strong>{s.split(" ").slice(0, -1).join(" ")}</strong>
            <span>{s.split(" ").slice(-1)}</span>
            <small>Updated today</small>
          </div>
        ))}
      </div>
      <div className="module-grid">
        {d.items.map((x, i) => (
          <section className="card module-card" key={x}>
            <div className={["blue", "violet", "green", "amber"][i]}>
              <Icon name={["chart", "users", "file", "calendar"][i] as IconName} />
            </div>
            <h3>{x}</h3>
            <p>View, manage, and review all {x.toLowerCase()} in one place.</p>
            <button
              onClick={() => {
                setWorkspace(x);
                document.getElementById("module-records")?.scrollIntoView({ behavior: "smooth" });
              }}
            >
              Open workspace <Icon name="arrow" size={14} />
            </button>
          </section>
        ))}
      </div>
      <section className="card activity-table" id="module-records">
        <div className="card-title">
          <div>
            <h3>{workspace || "Recent activity"}</h3>
            <p>
              {visibleRecords.length} records, including demo data, across {name.toLowerCase()}
            </p>
          </div>
          {workspace && <button onClick={() => setWorkspace("")}>View all</button>}
        </div>
        {importMessage && (
          <p className="success-note" role="status">
            {importMessage}
          </p>
        )}
        {visibleRecords.map((record) => (
          <div className="activity-row" key={record.id}>
            <Avatar
              person={{
                initials: record.createdBy.slice(0, 2).toUpperCase() || "HR",
                tone: "blue",
              }}
            />
            <div>
              <strong>{record.title}</strong>
              <span>
                {record.category} · {record.details || "No details added."}
              </span>
            </div>
            <Badge tone={record.id.startsWith("demo-") ? "amber" : "blue"}>
              {record.id.startsWith("demo-") ? "Demo" : name}
            </Badge>
            <time>{new Date(record.createdAt).toLocaleDateString()}</time>
          </div>
        ))}
        {!visibleRecords.length && !error && <p>No records in this workspace yet.</p>}
        {error && <p role="alert">{error}</p>}
      </section>
      {modal && (
        <ModuleRecordModal
          categories={d.items}
          close={() => setModal(false)}
          onSave={saveRecord}
          error={error}
          role={role}
        />
      )}
    </div>
  );
}

function WorkspaceDatabasePanel({
  name,
  uid,
  role,
}: {
  name: string;
  uid: string;
  role: UserProfile["role"];
}) {
  const definition = moduleData[name];
  const [records, setRecords] = useState<ModuleRecord[]>([]);
  const [modal, setModal] = useState(false);
  const [error, setError] = useState("");
  const [importMessage, setImportMessage] = useState("");
  const [importing, setImporting] = useState(false);
  const importInput = useRef<HTMLInputElement>(null);
  const demoRecords = useMemo(
    () => getDemoModuleRecords(name, definition.items),
    [name, definition.items],
  );

  useEffect(() => {
    try {
      return subscribeModuleRecords(name, setRecords, (reason) => setError(reason.message));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : `Could not load ${name} records.`);
    }
  }, [name]);

  async function saveRecord(input: Omit<ModuleRecord, "id" | "createdAt">) {
    await createModuleRecord(name, { ...input, createdBy: uid });
    setModal(false);
  }

  async function importCsv(file: File) {
    setError("");
    setImportMessage("");
    setImporting(true);
    try {
      const newRecords = getCsvModuleRecords(await file.text(), name, definition.items, uid);
      await createModuleRecords(name, newRecords);
      setImportMessage(`${newRecords.length} records imported from the Google Sheets CSV.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not import the CSV file.");
    } finally {
      setImporting(false);
      if (importInput.current) importInput.current.value = "";
    }
  }

  const allRecords = [...demoRecords, ...records];
  return (
    <section className="card activity-table workspace-database">
      <div className="card-title">
        <div>
          <h3>{name} database</h3>
          <p>Demo examples and records saved to Firestore.</p>
        </div>
        <div className="workspace-database-actions">
          <input
            ref={importInput}
            type="file"
            accept=".csv,text/csv"
            hidden
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              if (file) void importCsv(file);
            }}
          />
          <Button
            kind="secondary"
            icon="download"
            onClick={() => downloadModuleCsv(name, allRecords)}
          >
            Sheets CSV
          </Button>
          <Button kind="secondary" icon="file" onClick={() => downloadModulePdf(name, allRecords)}>
            PDF
          </Button>
          <Button
            kind="secondary"
            icon="upload"
            disabled={role === "employee" || importing}
            onClick={() => importInput.current?.click()}
          >
            {importing ? "Importing..." : "Import from Sheets"}
          </Button>
          <Button icon="plus" disabled={role === "employee"} onClick={() => setModal(true)}>
            Add record
          </Button>
        </div>
      </div>
      {importMessage && (
        <p className="success-note" role="status">
          {importMessage}
        </p>
      )}
      {allRecords.map((record) => (
        <div className="activity-row" key={record.id}>
          <Avatar
            person={{
              initials: record.createdBy.slice(0, 2).toUpperCase() || "HR",
              tone: "blue",
            }}
          />
          <div>
            <strong>{record.title}</strong>
            <span>
              {record.category} · {record.details || "No details added."}
            </span>
          </div>
          <Badge tone={record.id.startsWith("demo-") ? "amber" : "blue"}>
            {record.id.startsWith("demo-") ? "Demo" : name}
          </Badge>
          <time>{new Date(record.createdAt).toLocaleDateString()}</time>
        </div>
      ))}
      {error && <p role="alert">{error}</p>}
      {modal && (
        <ModuleRecordModal
          categories={definition.items}
          close={() => setModal(false)}
          onSave={saveRecord}
          error={error}
          role={role}
        />
      )}
    </section>
  );
}

function ModuleRecordModal({
  categories,
  close,
  onSave,
  error,
  role,
}: {
  categories: string[];
  close: () => void;
  onSave: (input: Omit<ModuleRecord, "id" | "createdAt">) => Promise<void>;
  error: string;
  role: UserProfile["role"];
}) {
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  return (
    <div className="modal-layer">
      <div className="modal card">
        <div className="modal-head">
          <div>
            <h3>Create workspace record</h3>
            <p>Save a record to this module in Firestore.</p>
          </div>
          <button className="icon-btn" onClick={close} aria-label="Close">
            <Icon name="close" />
          </button>
        </div>
        {role === "employee" && <p>Only HR staff can create records in this workspace.</p>}
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            setSaving(true);
            setSaveError("");
            try {
              await onSave({
                title: String(form.get("title") ?? "").trim(),
                details: String(form.get("details") ?? "").trim(),
                category: String(form.get("category") ?? ""),
                createdBy: "",
              });
            } catch (reason) {
              setSaveError(
                reason instanceof Error ? reason.message : "Could not save this record.",
              );
            } finally {
              setSaving(false);
            }
          }}
        >
          <p className="sample-note">
            Sample test values are prefilled. Saving creates a real record in Firestore.
          </p>
          <div className="form-grid">
            <label className="full">
              Workspace
              <select name="category">
                {categories.map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </select>
            </label>
            <label className="full">
              Title
              <input
                name="title"
                required
                maxLength={120}
                defaultValue={`Sample ${categories[0] ?? "workspace"} test record`}
              />
            </label>
            <label className="full">
              Details
              <textarea
                name="details"
                rows={4}
                maxLength={2000}
                defaultValue="Demo entry for testing this workspace. Edit or replace this sample before saving."
              />
            </label>
          </div>
          {(saveError || error) && <p role="alert">{saveError || error}</p>}
          <div className="modal-foot">
            <Button kind="tertiary" type="button" onClick={close}>
              Cancel
            </Button>
            <Button type="submit">{saving ? "Saving..." : "Save record"}</Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Login({
  onLogin,
  onGoogle,
  onRegister,
  onReset,
  configured,
  externalError,
}: {
  onLogin: (email: string, password: string, remember: boolean) => Promise<void>;
  onGoogle: (remember: boolean) => Promise<void>;
  onRegister: (email: string, password: string) => Promise<void>;
  onReset: (email: string) => Promise<void>;
  configured: boolean;
  externalError: string;
}) {
  const [show, setShow] = useState(false);
  const [mode, setMode] = useState<"signIn" | "signUp">("signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [remember, setRemember] = useState(true);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setBusy(true);
    try {
      if (mode === "signIn") await onLogin(email, password, remember);
      else await onRegister(email, password);
    } catch (error) {
      setMessage(getAuthErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword() {
    setMessage("");
    if (!email.trim()) {
      setMessage("Enter your work email first, then choose Forgot password.");
      return;
    }
    setBusy(true);
    try {
      await onReset(email);
      setMessage("Password reset email sent. Check your inbox.");
    } catch (error) {
      setMessage(getAuthErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function signInWithGoogle() {
    setMessage("");
    setBusy(true);
    try {
      await onGoogle(remember);
    } catch (error) {
      setMessage(getAuthErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-page">
      <section className="login-visual">
        <div className="login-brand">
          <div className="brand-mark light">
            <span />
            <span />
            <span />
          </div>
          <strong>HR NEXUS</strong>
        </div>
        <div className="visual-copy">
          <Badge tone="light">THE OPERATING SYSTEM FOR PEOPLE</Badge>
          <h1>
            Where great teams
            <br />
            do their best work.
          </h1>
          <p>One intelligent platform for your people, processes, and performance.</p>
          <div className="visual-proof">
            <div className="stacked">
              {people.slice(0, 4).map((p) => (
                <Avatar key={p.id} person={p} />
              ))}
            </div>
            <span>
              <strong>4,000+ HR teams</strong>
              <br />
              building better workplaces
            </span>
          </div>
        </div>
        <div className="visual-art">
          <div className="art-card a1">
            <Icon name="users" />
            <div>
              <strong>1,248</strong>
              <span>People thriving</span>
            </div>
            <Badge>+16.4%</Badge>
          </div>
          <div className="art-card a2">
            <Icon name="spark" />
            <span>Retention risk reduced by</span>
            <strong>24%</strong>
          </div>
          <div className="art-ring" />
          <div className="art-dots" />
        </div>
      </section>
      <section className="login-form">
        <div className="login-inner">
          <span className="mobile-brand">HR NEXUS</span>
          <h2>{mode === "signIn" ? "Welcome back" : "Create your account"}</h2>
          <p>
            {mode === "signIn"
              ? "Sign in to continue to your HR workspace."
              : "Create an employee account for your HR workspace."}
          </p>
          {!configured && (
            <p role="alert">
              Firebase is not connected yet. Add the values from your Firebase Web app to
              .env.local, then restart the dev server.
            </p>
          )}
          {(message || externalError) && <p role="alert">{message || externalError}</p>}
          <form onSubmit={submit}>
            <label>
              Work email
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            <label>
              Password
              <div className="password">
                <input
                  type={show ? "text" : "password"}
                  required
                  minLength={6}
                  autoComplete={mode === "signIn" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
                <button type="button" onClick={() => setShow((visible) => !visible)}>
                  <Icon name="eye" />
                </button>
              </div>
            </label>
            <div className="form-meta">
              {mode === "signIn" ? (
                <>
                  <label>
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(event) => setRemember(event.target.checked)}
                    />
                    Remember me
                  </label>
                  <button type="button" onClick={resetPassword} disabled={busy}>
                    Forgot password?
                  </button>
                </>
              ) : (
                <span>Use at least 6 characters.</span>
              )}
            </div>
            <Button>
              {busy
                ? "Please wait..."
                : mode === "signIn"
                  ? "Sign in to HR NEXUS"
                  : "Create account"}
            </Button>
          </form>
          <div className="divider">
            <span>or</span>
          </div>
          <button
            className="sso"
            type="button"
            onClick={signInWithGoogle}
            disabled={!configured || busy}
          >
            <b>G</b> Sign in with Google
          </button>
          <button
            type="button"
            onClick={() => {
              setMessage("");
              setMode(mode === "signIn" ? "signUp" : "signIn");
            }}
          >
            {mode === "signIn" ? "Create an account" : "Already have an account? Sign in"}
          </button>
          <small>
            {remember
              ? "Session will stay signed in on this device."
              : "Session ends when this browser closes."}
          </small>
          <small className="secure">
            <Icon name="lock" size={14} /> Secured with enterprise-grade encryption
          </small>
        </div>
      </section>
    </div>
  );
}

function SelfService({ go }: { go: (x: string) => void }) {
  return (
    <div className="content ess">
      <section className="ess-hero">
        <div>
          <p>Tuesday, 14 May</p>
          <h2>Welcome back, Adnan Sami Maheen.</h2>
          <span>Make today count. Here’s your day at a glance.</span>
        </div>
        <div className="weather">
          <span>London · 18°C</span>
          <Icon name="sun" size={30} />
        </div>
      </section>
      <div className="ess-grid">
        <section className="card checkin">
          <span>TODAY’S ATTENDANCE</span>
          <strong>08:54 AM</strong>
          <p>Checked in · London Office</p>
          <Button icon="clock">Check out</Button>
          <small>7h 24m worked today</small>
        </section>
        <section className="card leave-quick">
          <div className="card-title">
            <div>
              <h3>Leave balance</h3>
              <p>Calendar year 2025</p>
            </div>
            <button onClick={() => go("Leave Management")}>View all</button>
          </div>
          <div className="leave-days">
            <div>
              <strong>18.5</strong>
              <span>Annual</span>
            </div>
            <div>
              <strong>8</strong>
              <span>Sick</span>
            </div>
            <div>
              <strong>3</strong>
              <span>Personal</span>
            </div>
          </div>
          <Button kind="secondary" icon="plus" onClick={() => go("Leave Management")}>
            Apply for leave
          </Button>
        </section>
        <section className="card announcement">
          <Badge tone="violet">Company news</Badge>
          <h3>Summer wellness week starts Monday</h3>
          <p>
            Join daily activities, talks, and team challenges designed to support your wellbeing.
          </p>
          <button>
            Read announcement <Icon name="arrow" size={14} />
          </button>
        </section>
        <section className="card tasks">
          <div className="card-title">
            <div>
              <h3>My tasks</h3>
              <p>3 actions need your attention</p>
            </div>
          </div>
          {["Complete security training", "Submit Q2 self-review", "Verify emergency contact"].map(
            (x, i) => (
              <label key={x}>
                <input type="checkbox" />
                <span>
                  <strong>{x}</strong>
                  <small>
                    {i === 0 ? "Due tomorrow" : i === 1 ? "Due Friday" : "Due in 6 days"}
                  </small>
                </span>
              </label>
            ),
          )}
        </section>
        <section className="card payslip">
          <div>
            <i>
              <Icon name="file" />
            </i>
            <span>
              <strong>April payslip</strong>
              <small>Net pay · $6,482.50</small>
            </span>
          </div>
          <Button kind="secondary" icon="download">
            Download
          </Button>
        </section>
        <section className="card holiday">
          <div className="card-title">
            <div>
              <h3>Upcoming</h3>
              <p>Holidays & events</p>
            </div>
          </div>
          {[
            ["26", "May", "Spring Bank Holiday"],
            ["12", "Jun", "Company Town Hall"],
            ["18", "Jun", "Adnan Sami Maheen’s work anniversary"],
          ].map((x) => (
            <div className="event" key={x[2]}>
              <i>
                <strong>{x[0]}</strong>
                <span>{x[1]}</span>
              </i>
              <span>{x[2]}</span>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}

function ApprovalCenter({
  notify,
  uid,
  role,
}: {
  notify: (x: string) => void;
  uid: string;
  role: UserProfile["role"];
}) {
  const [tab, setTab] = useState("All requests");
  const [requests, setRequests] = useState<LeaveRequestRecord[]>([]);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("Newest first");
  const [error, setError] = useState("");
  const isHr = role === "admin" || role === "hr";
  useEffect(() => {
    try {
      return subscribeLeaveRequests(
        uid,
        isHr,
        (records) => {
          setRequests(records);
          setError("");
        },
        (reason) => setError(reason.message),
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load approval requests.");
    }
  }, [uid, isHr]);
  const pendingCount = requests.filter((request) => request.status === "pending").length;
  const approvedCount = requests.filter((request) => request.status === "approved").length;
  const filteredRequests = requests
    .filter((request) => {
      const matchesTab = tab === "All requests" || tab === "Leave";
      const matchesSearch = `${request.employeeName} ${request.type} ${request.reason}`
        .toLowerCase()
        .includes(search.toLowerCase());
      return matchesTab && matchesSearch;
    })
    .sort((a, b) =>
      sort === "Newest first" ? b.createdAt - a.createdAt : a.startDate.localeCompare(b.startDate),
    );

  async function resolveRequest(requestId: string, status: "approved" | "rejected") {
    setError("");
    try {
      await updateLeaveRequestStatus(requestId, status);
      notify(`Leave request ${status}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update this request.");
    }
  }

  function exportApprovalCsv() {
    downloadModuleCsv(
      "Approval Center",
      filteredRequests.map((request) => ({
        id: request.id,
        category: request.type,
        title: `${request.employeeName} · ${request.status}`,
        details: `${request.startDate} to ${request.endDate} — ${request.reason}`,
        createdBy: request.uid,
        createdAt: request.createdAt,
      })),
    );
  }

  function exportApprovalPdf() {
    downloadPdfReport(
      "Approval Center report",
      filteredRequests.map(
        (request) =>
          `${request.employeeName} | ${request.type} | ${request.startDate} to ${request.endDate} | ${request.status} | ${request.reason}`,
      ),
    );
  }

  return (
    <div className="content">
      <section className="welcome">
        <div>
          <p>Unified workflow</p>
          <h2>Approval Center</h2>
          <span>Review and resolve requests across the organization.</span>
        </div>
        <div>
          <Button kind="secondary" icon="filter" onClick={() => setTab("Leave")}>
            Leave only
          </Button>
          <Button kind="secondary" icon="download" onClick={exportApprovalCsv}>
            Sheets CSV
          </Button>
          <Button kind="secondary" icon="file" onClick={exportApprovalPdf}>
            PDF
          </Button>
        </div>
      </section>
      <div className="approval-summary">
        {[
          ["Awaiting review", String(pendingCount), "amber"],
          ["Due today", "—", "red"],
          ["Approved", String(approvedCount), "green"],
          ["Request types", String(new Set(requests.map((request) => request.type)).size), "blue"],
        ].map(([a, b, c]) => (
          <div className="card" key={a}>
            <i className={c}>
              <Icon name={c === "green" ? "check" : c === "blue" ? "clock" : "bell"} />
            </i>
            <span>{a}</span>
            <strong>{b}</strong>
          </div>
        ))}
      </div>
      <section className="card approval-workspace">
        <div className="approval-tabs">
          {["All requests", "Leave", "Expenses", "People", "Access"].map((item) => (
            <button
              className={tab === item ? "active" : ""}
              onClick={() => setTab(item)}
              key={item}
            >
              {item}
              <span>{item === "All requests" || item === "Leave" ? requests.length : 0}</span>
            </button>
          ))}
        </div>
        <div className="approval-toolbar">
          <label className="table-search">
            <Icon name="search" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search requests..."
            />
          </label>
          <select value={sort} onChange={(event) => setSort(event.target.value)}>
            <option>Newest first</option>
            <option>Due date</option>
            <option>Priority</option>
          </select>
          <span>{filteredRequests.length} requests</span>
        </div>
        <div className="approval-list">
          {filteredRequests.map((request) => (
            <article className={request.status !== "pending" ? "resolved" : ""} key={request.id}>
              <Avatar
                person={{
                  initials: request.employeeName
                    .split(/\s+/)
                    .filter(Boolean)
                    .map((part) => part[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase(),
                  tone: "blue",
                }}
                size="lg"
              />
              <div className="approval-copy">
                <div>
                  <strong>{request.type}</strong>
                  <Badge tone={request.status === "pending" ? "amber" : "green"}>
                    {request.status}
                  </Badge>
                </div>
                <span>{request.employeeName}</span>
                <p>
                  {request.startDate} – {request.endDate}
                  {request.reason ? ` · ${request.reason}` : ""}
                </p>
              </div>
              <b>{request.status === "pending" ? "Pending" : request.status}</b>
              {request.status !== "pending" ? (
                <Badge tone={request.status === "approved" ? "green" : "red"}>
                  {request.status}
                </Badge>
              ) : isHr ? (
                <div className="approval-cta">
                  <Button
                    kind="tertiary"
                    onClick={() => notify(request.reason || "No additional details.")}
                  >
                    Review
                  </Button>
                  <Button
                    kind="secondary"
                    onClick={() => void resolveRequest(request.id, "rejected")}
                  >
                    Reject
                  </Button>
                  <Button onClick={() => void resolveRequest(request.id, "approved")}>
                    Approve
                  </Button>
                </div>
              ) : (
                <Badge tone="amber">Awaiting HR</Badge>
              )}
            </article>
          ))}
          {!filteredRequests.length && !error && <p>No requests found for this filter.</p>}
          {error && <p role="alert">{error}</p>}
        </div>
      </section>
    </div>
  );
}

function OrganizationEnterprise() {
  const branches = [
    {
      name: "United Kingdom HQ",
      city: "London",
      employees: 10,
      status: "Primary entity",
      tone: "navy",
      region: "United Kingdom",
      currency: "GBP",
      offices: ["Manchester Office"],
    },
    {
      name: "NEXUS Americas Inc.",
      city: "New York",
      employees: 328,
      status: "Active",
      tone: "blue",
      region: "North America",
      currency: "USD",
      offices: ["San Francisco Office"],
    },
    {
      name: "NEXUS Europe GmbH",
      city: "Berlin",
      employees: 264,
      status: "Active",
      tone: "violet",
      region: "Europe",
      currency: "EUR",
      offices: ["Munich Office"],
    },
    {
      name: "NEXUS APAC Pte. Ltd.",
      city: "Singapore",
      employees: 170,
      status: "Active",
      tone: "green",
      region: "Asia Pacific",
      currency: "SGD",
      offices: ["Sydney Office"],
    },
  ];
  const [selectedEntity, setSelectedEntity] = useState<(typeof branches)[number] | null>(null);

  if (selectedEntity) {
    return (
      <div className="content">
        <button className="back-link" onClick={() => setSelectedEntity(null)}>
          ‹ Back to companies & branches
        </button>
        <section className="welcome">
          <div>
            <p>Legal entity · {selectedEntity.region}</p>
            <h2>{selectedEntity.name}</h2>
            <span>Entity details, workforce, and associated offices.</span>
          </div>
          <Badge tone={selectedEntity.status === "Primary entity" ? "violet" : "green"}>
            {selectedEntity.status}
          </Badge>
        </section>
        <div className="mini-stats">
          <div className="card">
            <span>
              <Icon name="users" /> Employees
            </span>
            <strong>{selectedEntity.employees}</strong>
          </div>
          <div className="card">
            <span>
              <Icon name="map" /> Headquarters
            </span>
            <strong>{selectedEntity.city}</strong>
          </div>
          <div className="card">
            <span>
              <Icon name="building" /> Region
            </span>
            <strong>{selectedEntity.region}</strong>
          </div>
          <div className="card">
            <span>
              <Icon name="wallet" /> Payroll currency
            </span>
            <strong>{selectedEntity.currency}</strong>
          </div>
        </div>
        <section className="card company-table">
          <div className="card-title">
            <div>
              <h3>Offices in {selectedEntity.name}</h3>
              <p>Branches associated with this legal entity</p>
            </div>
          </div>
          {selectedEntity.offices.map((office) => (
            <div className="company-row" key={office}>
              <i>{office.slice(0, 2).toUpperCase()}</i>
              <div>
                <strong>{office}</strong>
                <span>{selectedEntity.name}</span>
              </div>
              <b>Office</b>
              <span>{selectedEntity.city} region</span>
              <Badge>Active</Badge>
              <Icon name="building" />
            </div>
          ))}
        </section>
        <section className="card table-card entity-employee-table">
          <div className="card-title">
            <div>
              <h3>Sample employees</h3>
              <p>10 fictional demo profiles for testing this entity view</p>
            </div>
            <Badge tone="blue">{sampleEntityEmployees.length} employees</Badge>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>EMPLOYEE</th>
                  <th>EMPLOYEE ID</th>
                  <th>DEPARTMENT</th>
                  <th>WORK EMAIL</th>
                  <th>STATUS</th>
                </tr>
              </thead>
              <tbody>
                {sampleEntityEmployees.map((employee) => (
                  <tr key={employee.employeeId}>
                    <td>
                      <div className="employee-cell">
                        <Avatar
                          person={{
                            initials: employee.name
                              .split(" ")
                              .map((part) => part[0])
                              .join(""),
                            tone: employee.tone,
                          }}
                        />
                        <div>
                          <strong>{employee.name}</strong>
                          <span>{employee.role}</span>
                        </div>
                      </div>
                    </td>
                    <td>{employee.employeeId}</td>
                    <td>{employee.department}</td>
                    <td>{employee.email}</td>
                    <td>
                      <Badge>Demo</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="content">
      <section className="welcome">
        <div>
          <p>Global organization</p>
          <h2>Companies & branches</h2>
          <span>Manage legal entities, branches, reporting lines, and regional policies.</span>
        </div>
        <Button icon="plus">Add entity</Button>
      </section>
      <div className="org-overview card">
        <div>
          <span>GLOBAL WORKFORCE</span>
          <strong>1,248</strong>
          <small>Across 4 legal entities and 8 offices</small>
        </div>
        <div className="world-map">
          <i className="pin p1" />
          <i className="pin p2" />
          <i className="pin p3" />
          <i className="pin p4" />
          <span>Global coverage</span>
        </div>
        <div>
          <Badge>All systems operational</Badge>
          <p>
            Payroll in 6 currencies
            <br />
            Policies in 4 regions
          </p>
        </div>
      </div>
      <div className="branch-grid">
        {branches.map((branch) => (
          <section className="card branch-card" key={branch.name}>
            <div className={`branch-icon ${branch.tone}`}>
              <Icon name="building" />
            </div>
            <button className="icon-btn small" aria-label={`More options for ${branch.name}`}>
              <Icon name="more" />
            </button>
            <h3>{branch.name}</h3>
            <p>
              <Icon name="map" size={13} /> {branch.city}
            </p>
            <hr />
            <div>
              <span>
                Workforce<strong>{branch.employees} employees</strong>
              </span>
              <Badge tone={branch.status === "Primary entity" ? "violet" : "green"}>
                {branch.status}
              </Badge>
            </div>
            <button onClick={() => setSelectedEntity(branch)}>
              Manage entity <Icon name="arrow" size={14} />
            </button>
          </section>
        ))}
      </div>
      <section className="card company-table">
        <div className="card-title">
          <div>
            <h3>Branch directory</h3>
            <p>Operational offices and local ownership</p>
          </div>
          <Button kind="secondary" icon="download">
            Export
          </Button>
        </div>
        {[
          ["Manchester Office", "United Kingdom HQ", "164", "Sophia Martinez"],
          ["San Francisco Office", "NEXUS Americas Inc.", "142", "Olivia Chen"],
          ["Munich Office", "NEXUS Europe GmbH", "98", "Liam Anderson"],
          ["Sydney Office", "NEXUS APAC Pte. Ltd.", "74", "Emma Thompson"],
        ].map((row, i) => (
          <div className="company-row" key={row[0]}>
            <i>{["MA", "SF", "MU", "SY"][i]}</i>
            <div>
              <strong>{row[0]}</strong>
              <span>{row[1]}</span>
            </div>
            <b>{row[2]} people</b>
            <span>{row[3]}</span>
            <Badge>Active</Badge>
            <Icon name="more" />
          </div>
        ))}
      </section>
    </div>
  );
}

function CommandCenter({ close, go }: { close: () => void; go: (x: string) => void }) {
  const [query, setQuery] = useState("");
  const results = [
    {
      label: "Sophia Martinez",
      meta: "VP, People & Culture · NX-1024",
      icon: "users",
      target: "Employees",
    },
    {
      label: "Approval Center",
      meta: "24 requests awaiting review",
      icon: "check",
      target: "Approval Center",
    },
    {
      label: "May payroll report",
      meta: "Report · Updated 2 hours ago",
      icon: "file",
      target: "Payroll",
    },
    {
      label: "Workforce analytics",
      meta: "Dashboard · Global workforce",
      icon: "chart",
      target: "Reports & Analytics",
    },
    {
      label: "Companies & branches",
      meta: "4 entities · 8 offices",
      icon: "building",
      target: "Organization",
    },
  ].filter((item) => `${item.label} ${item.meta}`.toLowerCase().includes(query.toLowerCase()));
  return (
    <div className="command-layer" onClick={close}>
      <section className="command card" onClick={(e) => e.stopPropagation()}>
        <label>
          <Icon name="search" size={21} />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search HR NEXUS or type a command..."
          />
          <kbd>ESC</kbd>
        </label>
        <div className="command-groups">
          <span>{query ? "SEARCH RESULTS" : "QUICK ACCESS"}</span>
          {results.map((item) => (
            <button
              key={item.label}
              onClick={() => {
                go(item.target);
                close();
              }}
            >
              <i>
                <Icon name={item.icon as IconName} />
              </i>
              <span>
                <strong>{item.label}</strong>
                <small>{item.meta}</small>
              </span>
              <kbd>↵</kbd>
            </button>
          ))}
          {!results.length && (
            <div className="command-empty">
              <Icon name="search" size={28} />
              <strong>No results found</strong>
              <span>Try searching by employee, module, report, or document.</span>
            </div>
          )}
        </div>
        <footer>
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> Navigate
          </span>
          <span>
            <kbd>↵</kbd> Open
          </span>
          <span>
            <kbd>ESC</kbd> Close
          </span>
          <b>Search across 12,480 records</b>
        </footer>
      </section>
    </div>
  );
}

function NotificationCenter({ close, go }: { close: () => void; go: (x: string) => void }) {
  return (
    <div className="drawer-layer" onClick={close}>
      <aside className="notification-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <div>
            <h2>Notifications</h2>
            <p>Stay updated across your workspace</p>
          </div>
          <button className="icon-btn" onClick={close}>
            <Icon name="close" />
          </button>
        </div>
        <div className="notification-tabs">
          <button className="active">
            All <span>6</span>
          </button>
          <button>Approvals</button>
          <button>Mentions</button>
        </div>
        <span className="notification-day">TODAY</span>
        {[
          [
            "Leave request needs approval",
            "Noah Williams requested 5 days annual leave.",
            "calendar",
            "2 min",
          ],
          [
            "Payroll processing completed",
            "May payroll completed for 1,196 employees.",
            "wallet",
            "32 min",
          ],
          [
            "You were mentioned",
            "Sophia mentioned you in the Q2 workforce report.",
            "mail",
            "1 hr",
          ],
          [
            "New candidate interview",
            "Adnan Sami Maheen’s panel interview is tomorrow at 10:00.",
            "briefcase",
            "3 hr",
          ],
        ].map((n, i) => (
          <button
            className={`notification-item ${i < 2 ? "unread" : ""}`}
            key={n[0]}
            onClick={() => {
              if (i === 0) go("Approval Center");
              close();
            }}
          >
            <i>
              <Icon name={n[2] as IconName} />
            </i>
            <div>
              <strong>{n[0]}</strong>
              <p>{n[1]}</p>
              <span>{n[3]}</span>
            </div>
            {i < 2 && <b />}
          </button>
        ))}
        <div className="notification-footer">
          <button
            onClick={() => {
              go("Approval Center");
              close();
            }}
          >
            View all activity
          </button>
        </div>
      </aside>
    </div>
  );
}

function CompanySwitcher({
  close,
  company,
  setCompany,
  go,
}: {
  close: () => void;
  company: string;
  setCompany: (x: string) => void;
  go: (x: string) => void;
}) {
  return (
    <div className="popover-scrim" onClick={close}>
      <section className="company-popover card" onClick={(e) => e.stopPropagation()}>
        <div>
          <strong>Switch company</strong>
          <span>Global organization view</span>
        </div>
        {["HR NEXUS Global", "NEXUS Americas", "NEXUS Europe", "NEXUS APAC"].map((item, i) => (
          <button
            className={company === item ? "active" : ""}
            key={item}
            onClick={() => {
              setCompany(item);
              close();
            }}
          >
            <i className={["navy", "blue", "violet", "green"][i]}>
              {item
                .split(" ")
                .map((x) => x[0])
                .join("")
                .slice(0, 2)}
            </i>
            <span>
              <strong>{item}</strong>
              <small>{[1248, 328, 264, 170][i]} employees</small>
            </span>
            {company === item && <Icon name="check" />}
          </button>
        ))}
        <footer>
          <button
            onClick={() => {
              go("Organization");
              close();
            }}
          >
            <Icon name="settings" /> Manage companies
          </button>
        </footer>
      </section>
    </div>
  );
}

export default function App() {
  const [active, setActive] = useState("Dashboard");
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState("");
  const [side, setSide] = useState(false);
  const [dark, setDark] = useState(false);
  const [command, setCommand] = useState(false);
  const [notifications, setNotifications] = useState(false);
  const [companyMenu, setCompanyMenu] = useState(false);
  const [company, setCompany] = useState("HR NEXUS Global");
  const [toast, setToast] = useState("");
  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }

    void getRedirectResult(auth).catch((error: unknown) => {
      setAuthError(getAuthErrorMessage(error));
      setAuthReady(true);
    });

    return onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setProfile(null);
      setAuthError("");
      if (!currentUser) {
        setAuthReady(true);
        return;
      }

      try {
        let currentProfile = await getUserProfile(currentUser.uid);
        if (!currentProfile) {
          currentProfile = {
            email: currentUser.email ?? "",
            organizationId,
            role: "employee",
          };
          if (!db) throw new Error("Firebase is not configured.");
          await setDoc(doc(db, "users", currentUser.uid), currentProfile);
        }
        setProfile(currentProfile);
        setActive("Dashboard");
      } catch (error) {
        setAuthError(
          error instanceof Error ? error.message : "Could not load your account profile.",
        );
      } finally {
        setAuthReady(true);
      }
    });
  }, []);

  async function handleLogin(email: string, password: string, remember: boolean) {
    if (!auth) throw new Error("Firebase is not configured. Add the values to .env.local first.");
    await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
    await signInWithEmailAndPassword(auth, email, password);
  }

  async function handleGoogleLogin(remember: boolean) {
    if (!auth) throw new Error("Firebase is not configured. Add the values to .env.local first.");
    await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      const code = getAuthErrorCode(error);
      if (code !== "auth/popup-blocked" && code !== "auth/popup-closed-by-user") throw error;
      await signInWithRedirect(auth, provider);
    }
  }

  async function handleRegister(email: string, password: string) {
    if (!auth) throw new Error("Firebase is not configured. Add the values to .env.local first.");
    await createUserWithEmailAndPassword(auth, email, password);
  }

  async function handlePasswordReset(email: string) {
    if (!auth) throw new Error("Firebase is not configured.");
    await sendPasswordResetEmail(auth, email);
  }

  async function handleSignOut() {
    if (auth) await signOut(auth);
  }

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);
  useEffect(() => {
    const keyboard = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommand(true);
      }
      if (event.key === "Escape") {
        setCommand(false);
        setNotifications(false);
        setCompanyMenu(false);
      }
    };
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  }, []);
  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2800);
  };
  const page = useMemo(() => {
    if (active === "Employees")
      return <Employees go={setActive} uid={user?.uid ?? ""} role={profile?.role ?? "employee"} />;
    if (active === "Leave Management")
      return (
        <Leave
          uid={user?.uid ?? ""}
          role={profile?.role ?? "employee"}
          userName={user?.email ?? ""}
        />
      );
    if (active === "Recruitment") return <Recruitment />;
    if (active === "AI Assistant") return <AIPage />;
    if (active === "Settings") return <SettingsPage />;
    if (active === "Approval Center")
      return (
        <ApprovalCenter notify={notify} uid={user?.uid ?? ""} role={profile?.role ?? "employee"} />
      );
    if (active === "Organization") return <OrganizationEnterprise />;
    if (active === "Employee Self-Service") return <SelfService go={setActive} />;
    if (active === "Dashboard") return <Dashboard go={setActive} notify={notify} />;
    return <GenericModule name={active} uid={user?.uid ?? ""} role={profile?.role ?? "employee"} />;
  }, [active, profile?.role, user?.email, user?.uid]);
  const needsWorkspaceDatabase = [
    "Dashboard",
    "Organization",
    "Recruitment",
    "AI Assistant",
    "Settings",
    "Employee Self-Service",
  ].includes(active);
  if (!authReady || !user || !profile || active === "Login")
    return (
      <Login
        onLogin={handleLogin}
        onGoogle={handleGoogleLogin}
        onRegister={handleRegister}
        onReset={handlePasswordReset}
        configured={firebaseConfigured}
        externalError={authError}
      />
    );
  return (
    <div className="app-shell">
      <Sidebar
        active={active}
        onNav={setActive}
        open={side}
        close={() => setSide(false)}
        onSignOut={handleSignOut}
        onHelp={() =>
          notify("For access or HR questions, contact your organization administrator.")
        }
      />
      <main className="main">
        <Header
          title={active}
          action={
            <Button icon="plus" onClick={() => setActive("Employees")}>
              Quick action
            </Button>
          }
          onMenu={() => setSide(true)}
          dark={dark}
          onTheme={() => setDark(!dark)}
          onSearch={() => setCommand(true)}
          onNotifications={() => setNotifications(true)}
          company={company}
          onCompany={() => setCompanyMenu(true)}
          onProfile={() => setActive("Settings")}
        />
        {page}
        {needsWorkspaceDatabase && (
          <div className="content">
            <WorkspaceDatabasePanel name={active} uid={user.uid} role={profile.role} />
          </div>
        )}
      </main>
      <button
        className="ess-switch"
        onClick={() =>
          setActive(active === "Employee Self-Service" ? "Dashboard" : "Employee Self-Service")
        }
      >
        <Icon name={active === "Employee Self-Service" ? "shield" : "users"} />
        <span>{active === "Employee Self-Service" ? "Admin view" : "My portal"}</span>
      </button>
      {command && <CommandCenter close={() => setCommand(false)} go={setActive} />}
      {notifications && <NotificationCenter close={() => setNotifications(false)} go={setActive} />}
      {companyMenu && (
        <CompanySwitcher
          close={() => setCompanyMenu(false)}
          company={company}
          setCompany={setCompany}
          go={setActive}
        />
      )}
      {toast && (
        <div className="toast">
          <i>
            <Icon name="check" />
          </i>
          <div>
            <strong>Success</strong>
            <span>{toast}</span>
          </div>
          <button onClick={() => setToast("")}>
            <Icon name="close" size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
