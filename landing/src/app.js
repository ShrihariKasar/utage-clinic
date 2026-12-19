/**
 * Kindlecare landing page: all behaviour, sample data and animation.
 * Built into dist/index.html by scripts/build.cjs (see docs/HANDOVER.md).
 * Everything shown is FICTIONAL sample data. Nothing here talks to a backend.
 * At build time, an @[...] token (Lucide icon id inside the brackets) becomes an inline icon,
 * and the %%brand%% placeholder becomes the product name.
 */

// ====================================================================================================
// Integration settings: change these when connecting to the main product
// ====================================================================================================
const CONFIG = {
  // "Sign in" for existing teams opens the clinical portal sign-in route.
  portalUrl:
    location.hostname === "localhost" || location.hostname === "127.0.0.1"
      ? "/sign-in"
      : "https://kindlecare.in/sign-in",
  // The footer demo form (#contactForm) opens the visitor's email app addressed to this inbox.
  contactEmail: "care@kindlecare.in",
};

// ====================================================================================================
// Core helpers, motion preference (quiet = reduced motion or Pause motion), reveal helpers
// ====================================================================================================
// The site has two pages (Home for families, /centres for centres) built from one template and one script.
// When a page does not include a section, $() returns a detached placeholder element, so every
// section's setup code can run on both pages without guards.
const $ = (s) => document.querySelector(s) || document.createElement("div"),
  $$ = (s) => [...document.querySelectorAll(s)];
const motionQuery = matchMedia("(prefers-reduced-motion: reduce)"),
  desktop = matchMedia("(min-width:951px) and (min-height:700px)"),
  tallPhone = matchMedia("(max-width:950px) and (min-height:665px)");
const root = document.documentElement,
  dialog = $("#tour");
let quiet = motionQuery.matches,
  smooth = null,
  animationContext,
  storyIndex = -1,
  storyTrigger,
  role = 0,
  selected = 0;
gsap.registerPlugin(ScrollTrigger);
function reveal(el) {
  if (!quiet)
    gsap.fromTo(
      el,
      { y: 10, opacity: 0.42 },
      { opacity: 1, y: 0, duration: 0.35, ease: "power2.out", clearProps: "transform,opacity", overwrite: true }
    );
}
function wave() {
  return [
    15, 24, 45, 23, 58, 80, 56, 34, 85, 100, 67, 47, 20, 31, 52, 74, 23, 44, 82, 94, 56, 23, 35, 50, 33, 56, 82, 42, 18,
    34, 49, 25, 14,
  ]
    .map((v) => '<i style="height:' + v + '%"></i>')
    .join("");
}
$(".voice + .wave").innerHTML = wave();
// ====================================================================================================
// Header navigation and feature links
// ====================================================================================================
const featureLinks = [
  ["@[calendar-days] Appointments", "workflow"],
  ["@[stethoscope] Visit Pad", "workflow"],
  ["@[audio-lines] AI Voice Scribe", "workflow"],
  ["@[wallet] Billing", "workflow"],
  ["@[video] Tele Consults", "product"],
  ["@[clipboard-list] Assessment forms", "teams"],
  ["@[chart-no-axes-combined] Center analytics", "teams"],
  ["@[bell] Reminders", "teams"],
];
$("#ribbon").innerHTML = [0, 1, 2]
  .map(
    (k) =>
      '<div class="rgroup" ' +
      (k ? 'aria-hidden="true"' : "") +
      ">" +
      featureLinks
        .map(
          ([label, id], i) =>
            '<a href="#' + id + '" data-feature="' + i + '" ' + (k ? 'tabindex="-1"' : "") + ">" + label + "</a>"
        )
        .join("") +
      "</div>"
  )
  .join("");
// ====================================================================================================
// #platform: sample centre dashboard (fictional data, money formatting, stat cards)
// ====================================================================================================
const money = (n) => "₹" + n.toLocaleString("en-IN");
const badge = (t, c = "") => '<span class="status ' + c + '">' + t + "</span>";
const panel = (t, v, c = "") => '<div class="detail ' + c + '"><small>' + t + "</small>" + v + "</div>";
const line = (ico, title, sub, mark = "", active = false) =>
  '<div class="listline ' +
  (active ? "highlight" : "") +
  '"><span class="tile">' +
  ico +
  "</span><div><b>" +
  title +
  "</b><small>" +
  sub +
  "</small></div>" +
  mark +
  "</div>";
const balance = (paid, total) =>
  '<div class="balance" aria-hidden="true"><i style="width:' + (paid / total) * 100 + '%"></i></div>';
const pair = (t, v) => '<div class="key"><span>' + t + "</span><b>" + v + "</b></div>";
const amount = (t, v) => '<div class="stat"><small>' + t + "</small><b>" + money(v) + "</b></div>";
function drawn(node) {
  if (quiet) return;
  const bars = node.querySelectorAll(".balance i"),
    dots = node.querySelectorAll(".wave i"),
    paths = node.querySelectorAll("path.trace");
  if (bars.length) gsap.from(bars, { scaleX: 0, duration: 0.7, ease: "power2.out" });
  if (dots.length) gsap.from(dots, { scaleY: 0.1, stagger: 0.012, duration: 0.5, ease: "back.out(2)" });
  paths.forEach((path) => {
    const n = path.getTotalLength();
    gsap.fromTo(
      path,
      { strokeDasharray: n, strokeDashoffset: n },
      { strokeDashoffset: 0, duration: 1.1, ease: "power2.out" }
    );
  });
}
const data = [
  [
    "Clinic overview",
    "Today’s appointments",
    [
      ["07", "10:00 AM", "Assessment", "Reviewed"],
      ["08", "10:30 AM", "Follow-up", "Arrived"],
      ["09", "11:00 AM", "Consultation", "Booked"],
    ],
  ],
  [
    "Appointments",
    "Appointment queue",
    [
      ["07", "10:00 AM", "Assessment", "Reviewed"],
      ["08", "10:30 AM", "Follow-up", "Arrived"],
      ["09", "11:00 AM", "Consultation", "Booked"],
      ["10", "11:30 AM", "New visit", "Booked"],
    ],
  ],
  [
    "Consultations",
    "Recent visits",
    [
      ["05", "09:15 AM", "Case history", "Reviewed"],
      ["06", "09:30 AM", "Therapy", "Reviewed"],
      ["07", "10:00 AM", "Assessment", "Reviewed"],
    ],
  ],
  [
    "Tele Consults",
    "Virtual sessions",
    [
      ["11", "12:00 PM", "Consultation", "Booked"],
      ["12", "12:30 PM", "Assessment", "Booked"],
      ["13", "01:30 PM", "Follow-up", "Booked"],
    ],
  ],
  [
    "Billing",
    "Visit accounts",
    [
      ["05", "₹900", "₹900", "Paid"],
      ["06", "₹1,600", "₹1,000", "Partial"],
      ["07", "₹1,200", "₹1,200", "Paid"],
    ],
  ],
];
const stats = [
  [
    ["@[calendar-days] Appointments", "24"],
    ["@[users] Checked in", "12"],
    ["@[bell] Reminders", "08"],
  ],
  [
    ["@[calendar-days] Scheduled", "24"],
    ["@[clock] Waiting", "05"],
    ["@[check-check] Reviewed", "07"],
  ],
  [
    ["@[stethoscope] Visits", "07"],
    ["@[file-text] Notes", "07"],
    ["@[bell] Follow-ups", "04"],
  ],
  [
    ["@[video] Sessions", "06"],
    ["@[clock] Upcoming", "03"],
    ["@[check-check] Completed", "03"],
  ],
  [
    ["@[receipt] Billed", "₹3,700"],
    ["@[wallet] Collected", "₹3,100"],
    ["@[clock] Due", "₹600"],
  ],
];
const paths = [
  "M1 32 L13 27 25 29 37 18 48 23 62 13 72 15 87 4",
  "M1 32 L12 24 22 28 36 21 45 23 58 8 70 15 87 6",
  "M1 28 L11 22 25 28 39 12 52 16 65 6 74 13 87 4",
];
function stat([t, v], i) {
  const color = ["#0bab95", "#4382ee", "#a175de"][i];
  return (
    '<div class="stat" style="--chart:' +
    color +
    '"><span class="klabel">' +
    t +
    "</span><b>" +
    v +
    '</b><svg class="spark" viewBox="0 0 90 40" aria-hidden="true"><defs><linearGradient id="s' +
    i +
    '" x1="0" y1="0" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".25"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><path fill="url(#s' +
    i +
    ')" d="' +
    paths[i] +
    ' V40 H0 Z"/><path class="trace" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="' +
    paths[i] +
    '"/></svg></div>'
  );
}
function dashboard(i) {
  $("#dash").classList.toggle("accounts", i === 4);
  $$(".sideitems button").forEach((b, j) => b.setAttribute("aria-pressed", i === j));
  const [title, heading, rows] = data[i];
  const html = rows
    .map(([num, time, goal, state]) => {
      const example = num === "08",
        tag = example ? "button" : "div";
      return (
        "<" +
        tag +
        ' class="row ' +
        (example ? "featured" : "") +
        '" ' +
        (example ? 'data-demo="0" aria-label="Explore Token 08"' : "") +
        "><b>#" +
        num +
        "</b><span>" +
        time +
        "</span><span>" +
        goal +
        "</span>" +
        badge(state, /Partial|Booked/.test(state) ? "amber" : state === "Arrived" ? "blue" : "") +
        (example ? "@[chevron-right]" : "") +
        "</" +
        tag +
        ">"
      );
    })
    .join("");
  const stage = [0, 0, 1, 0, 3][i];
  $("#dash").innerHTML =
    '<div class="dashhead"><div><h3>' +
    title +
    "</h3><p>Center A &nbsp; · &nbsp; " +
    (i === 4 ? "Recent bills" : "Today") +
    '</p></div><button class="minibtn" data-demo="' +
    stage +
    '">' +
    ["Explore a visit", "Try check-in", "Visit Pad demo", "Try a visit", "Try billing"][i] +
    " @[arrow-up-right]</button></div>" +
    '<div class="statrow">' +
    stats[i].map(stat).join("") +
    '</div><div class="dtable"><div class="tabletop"><b>' +
    heading +
    "</b>" +
    (i === 0
      ? '<button data-page="1">Queue @[arrow-right]</button>'
      : '<button data-page="0">Overview @[arrow-right]</button>') +
    '</div><div class="row heading"><span>Token</span><span>' +
    (i === 4 ? "Billed" : "Time") +
    "</span><span>" +
    (i === 4 ? "Paid" : "Purpose") +
    "</span><span>Status</span></div>" +
    html +
    "</div>";
  if (i !== 0 || scrollY > 200) reveal($("#dash"));
  drawn($("#dash"));
}
dashboard(0);
let platformTimeline = null;
function endPlatform() {
  platformTimeline?.kill();
  platformTimeline = null;
  $("#guidePointer").hidden = true;
  platformPlay.innerHTML = "@[play] Tour the dashboard";
}
const platformPlay = document.createElement("button");
platformPlay.className = "btn pale tourbutton";
$("#product").after(platformPlay);
endPlatform();
platformPlay.onclick = () => {
  if (platformTimeline) {
    endPlatform();
    return;
  }
  if (quiet) {
    dashboard((+$(".sideitems [aria-pressed=true]").dataset.page + 1) % 5);
    return;
  }
  const cursor = $("#guidePointer");
  platformPlay.innerHTML = "@[square] Stop tour";
  cursor.hidden = false;
  const tl = (platformTimeline = gsap.timeline({ onComplete: endPlatform }));
  tl.set(cursor, { x: 100, y: 130, opacity: 0 });
  $$(".sideitems button").forEach((button, i) => {
    const target = () => {
      const base = $(".screen").getBoundingClientRect(),
        rect = button.getBoundingClientRect();
      return { x: rect.left - base.left + rect.width * 0.49, y: rect.top - base.top + rect.height * 0.6 };
    };
    tl.to(cursor, { x: () => target().x, y: () => target().y, opacity: 1, duration: 0.7, ease: "power2.inOut" })
      .to(cursor, { scale: 0.8, duration: 0.12, repeat: 1, yoyo: true })
      .call(() => dashboard(i))
      .to(cursor, { opacity: 0, duration: 0.22 }, "+=.6")
      .to(cursor, { duration: 1.1, opacity: 0 });
  });
};
$("#product").addEventListener("click", endPlatform, true);
new IntersectionObserver(([e]) => {
  if (!e.isIntersecting) endPlatform();
}).observe($("#product"));
// Role journeys. Each frame mirrors a real portal screen with fictional data: kind picks the screen layout, field is what the cursor fills, act is the button it presses, say is the character's line.
// ====================================================================================================
// #teams: six role journeys (receptionist, doctor, therapist, accountant, centre admin, super admin). F() builds one portal-style frame
// ====================================================================================================
const F = (t, tag, kind, rows, field, act, note, say, extra) =>
  Object.assign({ t, tag, kind, rows, field, act, note, say }, extra);
const journeys = [
  [
    "Receptionist",
    "@[calendar-days]",
    "Welcome the family.",
    "Register a child with parent consent, book the slot and check the family in.",
    [
      F(
        "Add new patient",
        "Front desk",
        "form",
        [
          ["Child", "6 Y · Male"],
          ["Phone", "98XXX XXX08"],
          ["Language", "मराठी"],
          ["Visit type", "Assessment"],
        ],
        ["DPDP Act 2023 consent", "Parent consent recorded"],
        "Add & book",
        "Registration started",
        "Let me register the child and record the parent’s consent."
      ),
      F(
        "Book appointment",
        "Centre A",
        "form",
        [
          ["Doctor", "Speech therapy"],
          ["Room", "02"],
          ["Date", "Today"],
          ["Mode", "In person"],
        ],
        ["Available slot", "10:30 AM · Token 08"],
        "Confirm booking",
        "Slot selected",
        "10:30 is free with the speech therapist. Booking it."
      ),
      F(
        "Today’s appointments",
        "Live queue",
        "table",
        [
          ["07", "10:00", "Assessment", "Reviewed"],
          ["08", "10:30", "Follow-up", "Booked", "amber", 1],
          ["09", "11:00", "Consultation", "Booked", "amber"],
        ],
        ["Token 08 · status", "Booked → Arrived"],
        "Mark arrived",
        "Appointment booked",
        "The family is here. Marking Token 08 as arrived."
      ),
      F(
        "Arrival confirmed",
        "Arrived",
        "bars",
        [
          ["Booked", 3, 30],
          ["Arrived", 5, 62],
          ["On-going", 2, 24],
          ["Reviewed", 6, 76],
        ],
        ["Doctor notified", "Token 08 · wait 4 min"],
        "View queue",
        "Doctor notified",
        "Done! The doctor can see them in the queue."
      ),
    ],
  ],
  [
    "Doctor",
    "@[stethoscope]",
    "Start with the child’s history.",
    "Open the Visit Pad, read the last plan, update today’s Rx and advice, and hand over to therapy.",
    [
      F(
        "Priority queue",
        "Token 08",
        "table",
        [
          ["08", "10:30", "Follow-up", "Arrived", "blue", 1],
          ["09", "11:00", "Consultation", "Booked", "amber"],
          ["10", "11:30", "Assessment", "Booked", "amber"],
        ],
        ["Next patient", "Token 08 · Follow-up · Room 02"],
        "Open Visit Pad",
        "Follow-up selected",
        "Token 08 is waiting. Opening the Visit Pad."
      ),
      F(
        "Case history",
        "Visit 02",
        "form",
        [
          ["Last visit", "2 weeks ago"],
          ["Complaint", "Speech delay"],
          ["Advice", "Home practice"],
          ["Tests", "Milestone checklist"],
        ],
        ["Previous plan", "Picture naming, 15 min daily"],
        "Create new visit",
        "History opened",
        "First, what did we plan last time?"
      ),
      F(
        "New visit · Rx & advice",
        "Draft",
        "rx",
        [
          ["Home practice", "20 min · daily", "14 days"],
          ["Speech therapy", "2 / week", "4 weeks"],
        ],
        ["Chief complaint", "Speech delay follow-up · improving"],
        "Save visit",
        "Assessment reviewed",
        "Good progress. Updating the plan and advice."
      ),
      F(
        "Visit saved",
        "Complete",
        "kpi",
        [
          ["Visit", "02"],
          ["Next visit", "2 weeks"],
          ["Share", "Print · Email"],
        ],
        ["Care plan", "Therapy follow-up requested"],
        "View history",
        "Plan ready for the team",
        "Saved. Therapy can pick up from here."
      ),
    ],
  ],
  [
    "Therapist",
    "@[clipboard-list]",
    "Build on the previous session.",
    "Start a tele-consult, fill the assigned form and leave the family one clear activity for home.",
    [
      F(
        "Tele consults today",
        "3 sessions",
        "table",
        [
          ["08", "10:30", "Speech therapy", "Live", "blue", 1],
          ["11", "12:00", "Occupational", "Booked", "amber"],
          ["12", "12:30", "Behaviour", "Booked", "amber"],
        ],
        ["Focus", "Picture naming · parent joins"],
        "Start tele-consult",
        "Assignment opened",
        "The parent is joining from home today. Starting the call."
      ),
      F(
        "Assigned clinical form",
        "Early intervention",
        "toggles",
        [
          ["Attention span", 1],
          ["Joint attention", 1],
          ["Fine motor", 0],
          ["Parent notes", 1],
        ],
        ["Notes / score", "Joint attention · 3 of 5"],
        "Save form",
        "Session started",
        "Recording today’s observations on the assigned form."
      ),
      F(
        "Session notes",
        "Visit 02",
        "form",
        [
          ["Activity", "Guided play"],
          ["Duration", "30 min"],
          ["Parent", "Present"],
          ["Mode", "Tele-consult"],
        ],
        ["Home activity", "Name 5 pictures every evening"],
        "Complete session",
        "Form saved",
        "One simple activity for home."
      ),
      F(
        "Session complete",
        "Saved",
        "kpi",
        [
          ["Sessions", "12"],
          ["This week", "2"],
          ["Next", "Thu 10:30"],
        ],
        ["Patient log", "Activity added to Visit 02"],
        "View timeline",
        "Session documented",
        "Logged. Progress stays in one timeline."
      ),
    ],
  ],
  [
    "Accountant",
    "@[wallet]",
    "Track every rupee.",
    "Add the bill, record a part payment and send a reminder in the family’s language.",
    [
      F(
        "Add bill",
        "Token 08",
        "form",
        [
          ["Service", "Speech therapy"],
          ["Unit price", "₹1,200"],
          ["Discount", "₹0"],
          ["Net amount", "₹1,200"],
        ],
        ["Paid today", "₹800 · UPI"],
        "Add bill",
        "Visit selected",
        "Adding today’s session and the part payment."
      ),
      F(
        "Recent bills & due",
        "Partial",
        "kpi",
        [
          ["Net", "₹1,200"],
          ["Paid", "₹800"],
          ["Due", "₹400"],
        ],
        ["Balance due", "₹400 · by next visit"],
        "Send reminder",
        "Bill created",
        "₹400 is pending. A gentle reminder will help.",
        { bar: [800, 1200] }
      ),
      F(
        "Payment reminder",
        "WhatsApp",
        "chat",
        ["नमस्कार! Token 08 साठी ₹400 बाकी आहेत. पुढील भेट 2 आठवड्यांनी.", "WhatsApp · मराठी · 10:42"],
        ["Language", "मराठी · English · हिंदी"],
        "Schedule",
        "Payment recorded",
        "Sending it in Marathi, the family’s language."
      ),
      F(
        "Reminder scheduled",
        "Sent",
        "kpi",
        [
          ["Billed", "₹1,200"],
          ["Collected", "₹800"],
          ["Due", "₹400"],
        ],
        ["Next visit", "Reminder · 2 days before"],
        "View account",
        "Reminder prepared",
        "All set. Accounts are up to date.",
        { bar: [800, 1200] }
      ),
    ],
  ],
  [
    "Center Admin",
    "@[building-2]",
    "Coordinate a busy morning.",
    "Assign the right doctor, watch the live queue and set what each role can access.",
    [
      F(
        "Appointments",
        "18 Dec",
        "table",
        [
          ["07", "10:00", "Assessment", "Reviewed"],
          ["08", "10:30", "Speech therapy", "Arrived", "blue", 1],
          ["09", "11:00", "Occupational", "Moved", "amber"],
        ],
        ["Assigned doctor", "Speech therapist · Room 02"],
        "Update",
        "Appointment selected",
        "Assigning Token 08 to the right therapist."
      ),
      F(
        "Queue status & modes",
        "Today",
        "bars",
        [
          ["Booked", 4, 30],
          ["Arrived", 10, 78],
          ["On-going", 7, 55],
          ["Reviewed", 16, 100],
        ],
        ["Average wait", "6 minutes"],
        "Open reports",
        "Therapist assigned",
        "The queue looks healthy this morning."
      ),
      F(
        "Doctor permissions",
        "Speech therapist",
        "toggles",
        [
          ["Appointments", 1],
          ["Consultations", 1],
          ["Tele-consult", 1],
          ["Billing", 0],
        ],
        ["Feature access", "Billing · off for therapists"],
        "Save access",
        "Report opened",
        "Therapists don’t need billing. Switching it off."
      ),
      F(
        "Centre updated",
        "Saved",
        "kpi",
        [
          ["Patients", "60"],
          ["Today", "40"],
          ["Reminders", "20"],
        ],
        ["Team schedule", "10:30 · Room 02 · confirmed"],
        "View dashboard",
        "Team schedule updated",
        "Everyone knows where to be."
      ),
    ],
  ],
  [
    "Super Admin",
    "@[layers]",
    "See every centre at once.",
    "Compare centres, assign clinical forms and act on alerts from one network view.",
    [
      F(
        "All centres",
        "2 centres",
        "cards",
        [
          ["Centre A", "84%"],
          ["Centre B", "74%"],
        ],
        ["Collections", "₹72,000 of ₹90,000"],
        "Open Centre A",
        "Network overview",
        "Comparing collections across our centres."
      ),
      F(
        "Clinical form templates",
        "Library",
        "toggles",
        [
          ["Early intervention", 1],
          ["Speech assessment", 1],
          ["Sensory profile", 0],
          ["Custom fields", 1],
        ],
        ["Assign to", "All therapists · Centre A"],
        "Assign form",
        "Centre A selected",
        "Every therapist will see the same assessment form."
      ),
      F(
        "Super Admin alerts",
        "3 new",
        "table",
        [
          ["A", "10:42", "Session completed", "New", "blue", 1],
          ["B", "10:15", "Bill paid", "New", "blue"],
          ["A", "09:50", "Rescheduled", "Read"],
        ],
        ["Alert", "Session completed · Centre A"],
        "Mark all read",
        "Form assigned",
        "A quick look at what’s happening right now."
      ),
      F(
        "Network overview",
        "Live",
        "kpi",
        [
          ["Centres", "2"],
          ["Collection", "80%"],
          ["Alerts", "0"],
        ],
        ["Access", "Role permissions reviewed"],
        "View settings",
        "Access reviewed",
        "Both centres are in sync."
      ),
    ],
  ],
  [
    "AI Voice Scribe",
    "@[audio-lines]",
    "Review the AI note.",
    "Compare the draft with the transcript before sharing guidance.",
    [
      F(
        "AI Voice Scribe",
        "Recording",
        "wave",
        ["English", "मराठी", "हिंदी"],
        ["Transcript", "“Let’s check in again in two weeks.”"],
        "Generate summary",
        "Session recorded"
      ),
      F(
        "AI clinical summary",
        "Draft",
        "soap",
        [
          ["S", "More words at home"],
          ["O", "Names 4 of 6 pictures"],
          ["A", "Expressive speech improving"],
          ["P", "Continue · review in 2 weeks"],
        ],
        ["For clinician review", "Draft generated from transcript"],
        "Review draft",
        "Draft generated"
      ),
      F(
        "Clinician review",
        "Visit 02",
        "form",
        [
          ["Reviewed by", "Doctor"],
          ["Edits", "1 change"],
          ["Language", "मराठी"],
          ["Share with", "Parents"],
        ],
        ["Next visit", "Follow-up in two weeks"],
        "Approve & send",
        "Draft reviewed"
      ),
      F(
        "Sent to parents",
        "Reviewed",
        "chat",
        ["Today we practised naming pictures. Next visit in two weeks.", "WhatsApp · English · मराठी · हिंदी"],
        ["Family guidance", "Shared in 3 languages"],
        "View note",
        "Review complete"
      ),
    ],
  ],
  [
    "Follow-up",
    "@[bell]",
    "Keep the next visit in sight.",
    "Check the plan, choose the next slot and prepare a family reminder.",
    [
      F(
        "Follow-up plan",
        "Token 08",
        "form",
        [
          ["Reviewed note", "Visit 02"],
          ["Plan", "Speech therapy"],
          ["Interval", "2 weeks"],
          ["Mode", "In person"],
        ],
        ["Next visit", "In two weeks"],
        "Find a slot",
        "Plan opened"
      ),
      F(
        "Select time",
        "Centre A",
        "table",
        [
          ["—", "10:00", "Room 01", "Booked", "amber"],
          ["—", "10:30", "Room 02", "Open", "", 1],
          ["—", "11:00", "Room 02", "Booked", "amber"],
        ],
        ["Available slot", "10:30 AM · Room 02"],
        "Book follow-up",
        "Time selected"
      ),
      F(
        "Appointment reminder",
        "WhatsApp",
        "chat",
        ["Reminder: Token 08 has a visit on 1 Jan at 10:30 AM.", "WhatsApp · SMS · Email"],
        ["Send to", "Parents · English"],
        "Schedule reminder",
        "Follow-up booked"
      ),
      F(
        "Next visit scheduled",
        "Ready",
        "kpi",
        [
          ["Date", "1 Jan"],
          ["Time", "10:30"],
          ["Reminder", "2 days before"],
        ],
        ["Appointment", "In two weeks · 10:30 AM"],
        "Review details",
        "Reminder prepared"
      ),
    ],
  ],
];
// ====================================================================================================
// #teams: portal screen renderer and animated-cursor simulation (machine)
// ====================================================================================================
function screenBody(p) {
  const r = p.rows,
    cell = (l, v) => '<div class="sf"><small>' + l + "</small><span>" + v + "</span></div>";
  return (
    '<div class="simbody">' +
    {
      form: () => '<div class="sgrid">' + r.map(([l, v]) => cell(l, v)).join("") + "</div>",
      table: () =>
        '<div class="stable">' +
        r
          .map(
            ([a, b, c, d, cls, on]) =>
              '<div class="srow' +
              (on ? " on" : "") +
              '"><b>' +
              (/^\d+$/.test(a) ? "#" + a : a) +
              "</b><span>" +
              b +
              "</span><span>" +
              c +
              "</span>" +
              badge(d, cls || "") +
              "</div>"
          )
          .join("") +
        "</div>",
      rx: () =>
        '<div class="stable rx"><div class="srow head"><span>Rx / advice</span><span>Dose</span><span>Duration</span></div>' +
        r
          .map(
            ([a, b, c]) => '<div class="srow"><span>' + a + "</span><span>" + b + "</span><span>" + c + "</span></div>"
          )
          .join("") +
        "</div>",
      bars: () =>
        '<div class="sbars">' +
        r
          .map(
            ([l, n, w]) => "<div><span>" + l + '</span><i><em style="width:' + w + '%"></em></i><b>' + n + "</b></div>"
          )
          .join("") +
        "</div>",
      toggles: () =>
        '<div class="stoggles">' +
        r.map(([l, on]) => "<div><span>" + l + '</span><i class="sw' + (on ? " on" : "") + '"></i></div>').join("") +
        "</div>",
      kpi: () =>
        '<div class="skpi">' +
        r.map(([l, v]) => "<div><small>" + l + "</small><b>" + v + "</b></div>").join("") +
        "</div>" +
        (p.bar ? balance(p.bar[0], p.bar[1]) : ""),
      cards: () =>
        '<div class="skpi two">' +
        r
          .map(
            ([l, v]) =>
              "<div><small>" +
              l +
              " · collected</small><b>" +
              v +
              '</b><i class="meter"><em style="width:' +
              v +
              '"></em></i></div>'
          )
          .join("") +
        "</div>",
      chat: () => '<div class="schat"><p>' + r[0] + "</p><small>" + r[1] + " @[check-check]</small></div>",
      soap: () =>
        '<div class="ssoap">' +
        r.map(([l, v]) => "<div><b>" + l + "</b><span>" + v + "</span></div>").join("") +
        "</div>",
      wave: () =>
        '<div class="swave"><div class="langs">' +
        r.map((l, i) => "<span" + (i ? "" : ' class="on"') + ">" + l + "</span>").join("") +
        '<em>@[mic] 00:42</em></div><div class="wave">' +
        wave() +
        "</div></div>",
    }[p.kind]() +
    "</div>"
  );
}
function machine(host, index, hook = () => {}) {
  host._kill?.();
  let j = 0,
    tl = null,
    paused = false,
    hover = false,
    visible = false,
    finished = false;
  const [who, icon, , , pages] = journeys[index];
  host.innerHTML =
    '<div class="sim"><div class="simbar">' +
    icon +
    " " +
    who +
    '<small>Interactive preview</small></div><div class="simcontent" aria-live="polite"></div><div class="pointer" aria-hidden="true"><svg viewBox="0 0 32 36"><path d="M3 3L27 21L16 22L10 32Z" fill="#0c2546" stroke="white" stroke-linejoin="round" stroke-width="2"/></svg><i></i><b>' +
    who +
    '</b></div></div><div class="playback"><button class="toggle" aria-label="Pause workflow"></button><div class="ticks">' +
    pages.map((p, k) => '<button aria-label="Show ' + p.t + '" data-frame="' + k + '"><i></i></button>').join("") +
    '</div><button class="repeat" aria-label="Replay workflow">@[rotate-ccw]</button></div>';
  const get = (s) => host.querySelector(s),
    all = (s) => [...host.querySelectorAll(s)],
    ptr = get(".pointer"),
    box = get(".sim"),
    screen = get(".simcontent");
  function update() {
    const btn = get(".toggle");
    btn.innerHTML = finished ? "@[rotate-ccw]" : paused || quiet ? "@[play]" : "@[pause]";
    btn.setAttribute(
      "aria-label",
      finished ? "Replay sequence" : quiet ? "Advance workflow" : paused ? "Resume workflow" : "Pause workflow"
    );
    box.classList.toggle("yourturn", (hover || paused) && !finished && j < 3);
    if (!visible || paused || hover || quiet || document.hidden || dialog.open) tl?.pause();
    else tl?.play();
  }
  function paint(k) {
    j = k;
    finished = false;
    tl?.kill();
    const p = pages[j];
    screen.innerHTML =
      '<div class="simtitle"><b>' +
      p.t +
      "</b>" +
      badge(p.tag) +
      "</div>" +
      screenBody(p) +
      '<div class="simfield"><small>' +
      p.field[0] +
      "</small><strong>" +
      p.field[1] +
      '</strong></div><div class="simfoot"><small>@[circle-check] ' +
      p.note +
      '</small><button class="simtarget" type="button">' +
      (j === 3 ? "@[rotate-ccw] Replay" : p.act + " @[arrow-right]") +
      "</button></div>";
    const bar = all(".ticks i");
    bar.forEach((el, n) => (el.style.transform = "scaleX(" + (n < j || (quiet && n === j) ? 1 : 0) + ")"));
    const target = get(".simtarget"),
      field = get(".simfield");
    // Visitors can press the highlighted button themselves; the character reacts the same way it does for the cursor.
    target.onclick = () => {
      paused = false;
      hook("tap", j, p);
      gsap.to(ptr, { opacity: 0, duration: 0.15 });
      paint((j + 1) % 4);
    };
    hook("frame", j, p);
    ptr.hidden = quiet || j === 3;
    if (quiet) {
      update();
      return;
    }
    const ring = get(".pointer i"),
      items = screen.querySelectorAll(".sf,.srow,.sbars>div,.stoggles>div,.skpi>div,.ssoap>div,.schat,.swave");
    function point(el, axis, fraction) {
      const a = box.getBoundingClientRect(),
        b = el.getBoundingClientRect();
      return axis === "x" ? b.left - a.left + b.width * fraction : b.top - a.top + b.height * fraction;
    }
    const move = (el, x, y) => ({
      x: () => point(el, "x", x),
      y: () => point(el, "y", y),
      ease: "power3.inOut",
      duration: 0.7,
    });
    tl = gsap.timeline({
      paused: true,
      onComplete: () => {
        if (j < 3) paint(j + 1);
        else {
          finished = true;
          update();
        }
      },
    });
    tl.fromTo(screen.firstChild, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.35, ease: "power2.out" }, 0)
      .from(items, { opacity: 0, y: 10, duration: 0.4, stagger: 0.06, ease: "power2.out" }, 0.08)
      .from(
        screen.querySelectorAll(".sbars em,.meter em,.balance i"),
        { scaleX: 0, duration: 0.8, stagger: 0.08, ease: "power3.out" },
        0.25
      )
      .from(
        screen.querySelectorAll(".wave i"),
        { scaleY: 0.15, duration: 0.5, stagger: { each: 0.012, repeat: 3, yoyo: true }, ease: "sine.inOut" },
        0.2
      )
      .from([field, get(".simfoot")], { opacity: 0, y: 8, duration: 0.35, stagger: 0.08 }, 0.3)
      .to(bar[j], { scaleX: 1, duration: j === 3 ? 2.4 : 4.1, ease: "none" }, 0);
    if (j < 3) {
      tl.fromTo(
        ptr,
        { x: () => point(box, "x", 0.85), y: () => point(box, "y", 0.95), opacity: 0 },
        { opacity: 1, duration: 0.25 },
        0.55
      )
        .to(ptr, move(field, 0.7, 0.5), 0.8)
        .call(() => hook("look", j, p), null, 0.9)
        .fromTo(
          field,
          { borderColor: "#d1dfeb", boxShadow: "0 0 0 0 #06b29500" },
          { borderColor: "#06b295", boxShadow: "0 0 0 4px #06b29522", duration: 0.3 },
          1.45
        )
        .fromTo(
          get(".simfield strong"),
          { clipPath: "inset(0 100% 0 0)" },
          { clipPath: "inset(0 0% 0 0)", duration: 0.9, ease: "steps(24)" },
          1.55
        )
        .to(ptr, move(target, 0.5, 0.55), 2.55)
        .call(() => hook("tap", j, p), null, 3.22)
        .fromTo(ring, { scale: 0.1, opacity: 1 }, { scale: 1.9, opacity: 0, duration: 0.6 }, 3.25)
        .to(target, { scale: 0.94, duration: 0.14, repeat: 1, yoyo: true }, 3.26)
        .to(ptr, { opacity: 0, duration: 0.24 }, 3.7);
    }
    update();
  }
  const obs = new IntersectionObserver(
    ([e]) => {
      visible = e.isIntersecting;
      update();
    },
    { threshold: 0.16 }
  );
  obs.observe(host);
  // Hovering a preview hands control to the visitor: autoplay waits and the next button pulses.
  if (matchMedia("(pointer:fine)").matches) {
    box.onmouseenter = () => {
      hover = true;
      update();
    };
    box.onmouseleave = () => {
      hover = false;
      update();
    };
  }
  host._kill = () => {
    tl?.kill();
    obs.disconnect();
    host._kill = null;
  };
  host._sync = update;
  get(".toggle").onclick = () => {
    if (quiet || finished) {
      paused = false;
      paint((j + 1) % 4);
    } else {
      paused = !paused;
      update();
    }
  };
  get(".repeat").onclick = () => {
    paused = false;
    paint(0);
  };
  all("[data-frame]").forEach(
    (b, k) =>
      (b.onclick = () => {
        paused = false;
        paint(k);
      })
  );
  paint(0);
}
// Illustrated team members, drawn in SVG so they stay crisp, themeable and animatable. Fictional, original characters.
// ====================================================================================================
// #teams: illustrated SVG role characters (persona, actor) and the role picker (cast)
// ====================================================================================================
const people = [
  {
    skin: "#c98e66",
    hair: "long",
    hc: "#1f1613",
    top: "cardigan",
    c1: "#2467be",
    c2: "#e8f1fb",
    prop: "calendar",
    extra: "headset",
    tint: "#3b82f6",
    chips: ["08", "10:30"],
  },
  {
    skin: "#a8714e",
    hair: "short",
    hc: "#191210",
    top: "coat",
    c1: "#f4f8fb",
    c2: "#0b8f84",
    prop: "clipboard",
    extra: "stethoscope",
    glasses: 1,
    tint: "#14b8a6",
    chips: ["Rx", "02"],
  },
  {
    skin: "#e3b48f",
    hair: "bun",
    hc: "#3a2418",
    top: "scrubs",
    c1: "#13a58e",
    c2: "#0e8273",
    prop: "blocks",
    tint: "#22c55e",
    chips: ["3/5", "▶"],
  },
  {
    skin: "#8a5636",
    hair: "side",
    hc: "#141010",
    top: "vest",
    c1: "#eef3f8",
    c2: "#173069",
    prop: "receipt",
    tint: "#f59e0b",
    chips: ["₹", "UPI"],
  },
  {
    skin: "#d7a07a",
    hair: "wavy",
    hc: "#2a1b14",
    top: "blazer",
    c1: "#0f5e6b",
    c2: "#e9f6f4",
    prop: "tablet",
    tint: "#06b6d4",
    chips: ["Rm 02", "6m"],
  },
  {
    skin: "#b67c57",
    hair: "crop",
    hc: "#6b6e76",
    top: "blazer",
    c1: "#122a52",
    c2: "#f1f5f9",
    prop: "network",
    extra: "lanyard",
    glasses: 1,
    tint: "#6366f1",
    chips: ["A", "B"],
  },
];
function persona(i) {
  const s = people[i],
    k = s.skin,
    id = "pp" + i;
  const hairBack =
    {
      long:
        '<path d="M82 92C70 132 72 170 86 190L108 184C96 160 94 128 97 100ZM158 92C170 132 168 170 154 190L132 184C144 160 146 128 143 100Z" fill="' +
        s.hc +
        '"/>',
      wavy:
        '<path d="M83 94C72 122 76 150 90 166Q84 150 96 142L98 100ZM157 94C168 122 164 150 150 166Q156 150 144 142L142 100Z" fill="' +
        s.hc +
        '"/>',
      bun: '<circle cx="120" cy="47" r="15" fill="' + s.hc + '"/>',
    }[s.hair] || "";
  const hairFront =
    {
      short: "M86 92C82 62 102 50 122 51C144 52 160 66 155 94C150 78 138 70 122 72C108 72 94 78 86 92Z",
      side: "M86 94C80 60 110 46 132 52C150 57 160 72 154 92C142 74 120 66 100 76C94 80 89 86 86 94Z",
      crop: "M87 88C86 64 104 54 122 54C141 54 157 65 153 88C146 74 134 68 120 68C106 68 94 74 87 88Z",
    }[s.hair] || "M84 98C78 62 102 48 124 50C148 52 162 70 156 100C150 80 140 66 120 66C106 70 92 80 84 98Z";
  const tops = {
    coat:
      '<path d="M104 160L120 198L136 160Z" fill="' +
      s.c2 +
      '"/><path d="M104 160L114 214M136 160L126 214" stroke="#d3e0ea" stroke-width="2.5" fill="none"/><rect x="146" y="206" width="18" height="12" rx="3" fill="none" stroke="#d3e0ea" stroke-width="2"/>',
    scrubs:
      '<path d="M106 160L120 186L134 160Z" fill="' +
      k +
      '"/><path d="M106 160L120 186L134 160" fill="none" stroke="' +
      s.c2 +
      '" stroke-width="3"/><rect x="138" y="200" width="20" height="16" rx="3" fill="' +
      s.c2 +
      '"/>',
    cardigan:
      '<path d="M104 160L120 200L136 160Z" fill="' +
      s.c2 +
      '"/><circle cx="117" cy="214" r="2.2" fill="#dbe8f6"/><circle cx="117" cy="230" r="2.2" fill="#dbe8f6"/>',
    vest:
      '<path d="M62 250C64 202 86 178 106 166L120 202L134 166C154 178 176 202 178 250Z" fill="' +
      s.c2 +
      '"/><path d="M110 162L120 180L130 162" fill="#fff"/><rect x="146" y="196" width="3" height="16" rx="1.5" fill="#f59e0b"/>',
    blazer:
      '<path d="M104 160L120 204L136 160Z" fill="' +
      s.c2 +
      '"/><path d="M104 160L116 210L108 214ZM136 160L124 210L132 214Z" fill="#00000026"/>',
  }[s.top];
  const props = {
    calendar:
      '<rect x="126" y="200" width="38" height="34" rx="6" fill="#fff" stroke="#cfdcea"/><rect x="126" y="200" width="38" height="9" rx="4" fill="#2467be"/><g fill="#9fb3c8"><rect x="131" y="214" width="6" height="5" rx="1"/><rect x="142" y="214" width="6" height="5" rx="1"/><rect x="131" y="223" width="6" height="5" rx="1"/></g><rect x="153" y="214" width="6" height="5" rx="1" fill="#14b8a6"/>',
    clipboard:
      '<rect x="128" y="198" width="32" height="42" rx="5" fill="#fff" stroke="#c9d7e3"/><rect x="137" y="194" width="14" height="8" rx="3" fill="#7d93ab"/><path d="M134 212H154M134 220H150M134 228H152" stroke="#b9c8d8" stroke-width="2.5" stroke-linecap="round"/>',
    blocks:
      '<rect x="130" y="214" width="16" height="16" rx="3" fill="#f59e0b"/><rect x="146" y="214" width="16" height="16" rx="3" fill="#3b82f6"/><rect x="138" y="198" width="16" height="16" rx="3" fill="#ef6f6c"/>',
    receipt:
      '<path d="M128 198H160V238L155 234 150 238 144 234 138 238 133 234 128 238Z" fill="#fff" stroke="#d3dee9"/><text x="144" y="218" font-size="13" font-weight="800" text-anchor="middle" fill="#173069">₹</text><path d="M134 226H154" stroke="#b9c8d8" stroke-width="2.5" stroke-linecap="round"/>',
    tablet:
      '<rect x="122" y="200" width="44" height="32" rx="6" fill="#10223b"/><rect x="126" y="204" width="36" height="24" rx="3" fill="#0e7f86"/><rect x="130" y="216" width="5" height="9" fill="#7ff0d6"/><rect x="138" y="211" width="5" height="14" fill="#7ff0d6"/><rect x="146" y="214" width="5" height="11" fill="#7ff0d6"/>',
    network:
      '<rect x="122" y="200" width="44" height="32" rx="6" fill="#10223b"/><g stroke="#8fb4ff" stroke-width="1.6"><path d="M132 222L144 208L156 222Z" fill="none"/></g><g fill="#7ff0d6"><circle cx="132" cy="222" r="3.4"/><circle cx="144" cy="208" r="3.4"/><circle cx="156" cy="222" r="3.4"/></g>',
  }[s.prop];
  const extra =
    {
      headset:
        '<path d="M84 98C82 46 158 46 156 98" fill="none" stroke="#1b2b4a" stroke-width="5" stroke-linecap="round"/><rect x="78" y="88" width="10" height="18" rx="4" fill="#1b2b4a"/><rect x="152" y="88" width="10" height="18" rx="4" fill="#1b2b4a"/><path d="M84 104C86 120 100 124 110 121" fill="none" stroke="#1b2b4a" stroke-width="3" stroke-linecap="round"/><circle cx="111" cy="121" r="3.4" fill="#1b2b4a"/>',
      stethoscope: "",
      lanyard: "",
    }[s.extra] || "";
  const chest =
    {
      stethoscope:
        '<path d="M104 162C96 190 108 208 120 208C132 208 144 190 136 162" fill="none" stroke="#1b3a5c" stroke-width="3.5" stroke-linecap="round"/><circle cx="120" cy="212" r="6.5" fill="#a9bfd2" stroke="#1b3a5c" stroke-width="2.5"/>',
      lanyard:
        '<path d="M108 162L120 206L132 162" fill="none" stroke="#14b8a6" stroke-width="3"/><rect x="112" y="204" width="16" height="20" rx="3" fill="#fff"/><rect x="115" y="208" width="10" height="3" rx="1.5" fill="#6366f1"/>',
    }[s.extra] || "";
  return (
    '<svg class="persona" viewBox="0 0 240 250" aria-hidden="true"><defs><radialGradient id="' +
    id +
    '" cx=".5" cy=".55" r=".5"><stop stop-color="' +
    s.tint +
    '" stop-opacity=".5"/><stop offset=".7" stop-color="' +
    s.tint +
    '" stop-opacity=".12"/><stop offset="1" stop-color="' +
    s.tint +
    '" stop-opacity="0"/></radialGradient><clipPath id="' +
    id +
    'c"><circle cx="120" cy="128" r="112"/></clipPath></defs>' +
    '<circle class="halo" cx="120" cy="128" r="112" fill="url(#' +
    id +
    ')"/><circle cx="120" cy="128" r="92" fill="none" stroke="' +
    s.tint +
    '" stroke-opacity=".35" stroke-dasharray="3 7"/>' +
    s.chips
      .map(
        (t, n) =>
          '<g class="chip" transform="translate(' +
          (n ? 8 : 22) +
          " " +
          (n ? 150 : 62) +
          ')"><rect width="' +
          (t.length * 7.6 + 30) +
          '" height="26" rx="13" fill="#ffffff" fill-opacity=".95"/><circle cx="12" cy="13" r="4" fill="' +
          s.tint +
          '"/><text x="21" y="17.5" font-size="11.5" font-weight="800" fill="#12264a">' +
          t +
          "</text></g>"
      )
      .join("") +
    '<g clip-path="url(#' +
    id +
    'c)"><g class="body">' +
    '<path d="M44 250C46 186 78 160 120 160C162 160 194 186 196 250Z" fill="' +
    s.c1 +
    '"/>' +
    tops +
    hairBack +
    '<rect x="108" y="122" width="24" height="42" rx="11" fill="' +
    k +
    '"/><rect x="108" y="122" width="24" height="22" fill="#000" opacity=".1"/>' +
    chest +
    '<g class="head"><circle cx="86" cy="98" r="7.5" fill="' +
    k +
    '"/><circle cx="154" cy="98" r="7.5" fill="' +
    k +
    '"/><ellipse cx="120" cy="94" rx="34" ry="39" fill="' +
    k +
    '"/>' +
    '<path d="' +
    hairFront +
    '" fill="' +
    s.hc +
    '"/>' +
    '<path d="M100 85Q107 81 113 84M127 84Q133 81 140 85" stroke="' +
    s.hc +
    '" stroke-width="2.6" stroke-linecap="round" fill="none"/>' +
    '<g class="eyes"><g class="eye"><ellipse cx="107" cy="96" rx="3.8" ry="4.6" fill="#1b1622"/><circle cx="108.3" cy="94.6" r="1.2" fill="#fff"/></g><g class="eye"><ellipse cx="133" cy="96" rx="3.8" ry="4.6" fill="#1b1622"/><circle cx="134.3" cy="94.6" r="1.2" fill="#fff"/></g></g>' +
    (s.glasses
      ? '<g fill="#ffffff22" stroke="#1b2b4a" stroke-width="2"><rect x="96" y="87" width="22" height="17" rx="7"/><rect x="122" y="87" width="22" height="17" rx="7"/></g><path d="M118 94H122" stroke="#1b2b4a" stroke-width="2"/>'
      : "") +
    '<path d="M120 100Q117 108 121 109" fill="none" stroke="#00000040" stroke-width="2" stroke-linecap="round"/><circle cx="99" cy="110" r="5" fill="#e0715f" opacity=".22"/><circle cx="141" cy="110" r="5" fill="#e0715f" opacity=".22"/>' +
    '<path class="m1" d="M110 115Q120 122 130 115" fill="none" stroke="#5a2a22" stroke-width="2.6" stroke-linecap="round"/><path class="m2" d="M109 113Q120 128 131 113Z" fill="#7a2f2f" opacity="0"/>' +
    extra +
    "</g>" +
    '<path d="M68 186C58 214 64 238 80 250" fill="none" stroke="' +
    s.c1 +
    '" stroke-width="20" stroke-linecap="round"/>' +
    '<g class="arm"><path d="M172 186C184 214 172 230 150 228" fill="none" stroke="' +
    s.c1 +
    '" stroke-width="20" stroke-linecap="round"/>' +
    props +
    '<circle cx="146" cy="227" r="9.5" fill="' +
    k +
    '"/></g>' +
    "</g></g></svg>"
  );
}
// Character motion: breathing, blinking, glancing toward the cursor, tapping with the cursor and celebrating finished tasks.
function actor(stage, i) {
  const svg = stage.querySelector(".persona"),
    q = (s) => svg.querySelector(s),
    bubble = stage.querySelector(".bubble"),
    eyes = q(".eyes"),
    head = q(".head");
  const loops = [];
  let lookX = null,
    lookY = null;
  if (!quiet) {
    loops.push(gsap.to(q(".body"), { y: -2.4, duration: 2.3, ease: "sine.inOut", yoyo: true, repeat: -1 }));
    loops.push(
      gsap
        .timeline({ repeat: -1, repeatDelay: 2.6, delay: 1 })
        .to(svg.querySelectorAll(".eye"), { scaleY: 0.12, svgOrigin: "120 96", duration: 0.07 })
        .to(svg.querySelectorAll(".eye"), { scaleY: 1, svgOrigin: "120 96", duration: 0.11 })
    );
    loops.push(
      gsap.to(svg.querySelectorAll(".chip"), {
        y: "-=6",
        duration: 1.9,
        ease: "sine.inOut",
        yoyo: true,
        repeat: -1,
        stagger: 0.7,
      })
    );
    lookX = gsap.quickTo(eyes, "x", { duration: 0.35, ease: "power3" });
    lookY = gsap.quickTo(eyes, "y", { duration: 0.35, ease: "power3" });
    gsap.from(svg, { x: 46, opacity: 0, rotate: 3, svgOrigin: "120 250", duration: 0.9, ease: "expo.out" });
  }
  const say = (text, label) => {
    if (!text) return;
    bubble.innerHTML = "<small>" + label + "</small>" + text;
    if (!quiet)
      gsap.fromTo(
        bubble,
        { opacity: 0, scale: 0.86, y: 6 },
        { opacity: 1, scale: 1, y: 0, duration: 0.45, ease: "back.out(2)" }
      );
  };
  return {
    look(x, y) {
      if (lookX) {
        lookX(gsap.utils.clamp(-1, 1, x) * 3);
        lookY(gsap.utils.clamp(-1, 1, y) * 2.2);
      }
    },
    frame(j, p) {
      say(p.say, journeys[i][0] + " · Step " + (j + 1) + " of 4");
      if (quiet) return;
      if (j === 3) {
        gsap
          .timeline()
          .to(q(".m1"), { opacity: 0, duration: 0.15 })
          .to(q(".m2"), { opacity: 1, duration: 0.15 }, 0)
          .to(q(".body"), { y: -9, duration: 0.22, ease: "power2.out", yoyo: true, repeat: 1 }, 0)
          .fromTo(
            svg.querySelectorAll(".chip"),
            { scale: 0.6 },
            { scale: 1, svgOrigin: "120 128", duration: 0.5, ease: "back.out(3)" },
            0
          )
          .to(q(".m2"), { opacity: 0, duration: 0.2 }, 2.2)
          .to(q(".m1"), { opacity: 1, duration: 0.2 }, 2.2);
      }
    },
    tap() {
      if (quiet) return;
      gsap
        .timeline()
        .to(q(".arm"), { rotate: -13, svgOrigin: "172 186", duration: 0.16, ease: "power2.out" })
        .to(q(".arm"), { rotate: 0, svgOrigin: "172 186", duration: 0.4, ease: "back.out(2)" })
        .to(head, { rotate: 3, svgOrigin: "120 132", duration: 0.15, yoyo: true, repeat: 1 }, 0);
    },
    kill() {
      loops.forEach((t) => t.kill());
      gsap.killTweensOf([svg, bubble, head, eyes]);
    },
  };
}
let person = null;
function cast(i, quietly = false) {
  $$("#cast button").forEach((b, k) => b.setAttribute("aria-pressed", i === k));
  const [label, icon, title, body, slides] = journeys[i];
  person?.kill();
  $("#castCopy").innerHTML =
    '<div class="stage">' +
    persona(i) +
    '<div class="bubble" aria-live="polite"></div></div><div class="aux">' +
    icon +
    " " +
    label +
    "</div><h3>" +
    title +
    "</h3><p>" +
    body +
    '</p><div class="benefit">@[circle-check] ' +
    slides[3].note +
    "</div>";
  person = actor($("#castCopy .stage"), i);
  machine($("#castPlayer"), i, (type, j, p) => {
    if (type === "frame") person.frame(j, p);
    else if (type === "tap") person.tap();
    else if (type === "look") person.look(0.9, 0.35);
  });
  if (!quietly) reveal($("#castCopy .aux"));
}
$("#cast").innerHTML = journeys
  .slice(0, 6)
  .map(([label, icon], i) => '<button data-cast="' + i + '">' + icon + label + "</button>")
  .join("");
$$("[data-cast]").forEach((b, i) => (b.onclick = () => cast(i)));
if (document.querySelector("#cast")) cast(1); // roles live on the /centres page only
// Eyes follow the visitor's pointer while it is inside the team section.
$("#teams").addEventListener("pointermove", (e) => {
  const s = $("#castCopy .persona");
  if (!s || !person) return;
  const r = s.getBoundingClientRect();
  person.look(
    (e.clientX - (r.left + r.width / 2)) / (r.width * 1.4),
    (e.clientY - (r.top + r.height * 0.38)) / (r.height * 1.4)
  );
});
$("#teams").addEventListener("pointerleave", () => person?.look(0.6, 0.2));
function syncPlayers() {
  ["#castPlayer", "#scene", "#platformPlayer"].forEach((id) => $(id)?._sync?.());
}
document.addEventListener("visibilitychange", syncPlayers);
dialog.addEventListener("close", syncPlayers);
new MutationObserver(syncPlayers).observe(dialog, { attributes: true, attributeFilter: ["open"] });

// ====================================================================================================
// #workflow: pinned visit story, six steps from check-in to follow-up
// ====================================================================================================
const steps = [
  [
    "@[calendar-check]",
    "Center Admin",
    "Check in",
    "Check in at the front desk",
    "Assign the 10:30 follow-up to a doctor. Token 08 appears in the queue with its arrival status.",
  ],
  [
    "@[stethoscope]",
    "Doctor",
    "Consult",
    "Open the Visit Pad",
    "Read the last visit, choose the right assessment form and document today’s consultation.",
  ],
  [
    "@[audio-lines]",
    "Doctor",
    "Summarize",
    "Review the AI note",
    "Compare the consultation transcript with a structured note and review the follow-up plan.",
  ],
  [
    "@[wallet]",
    "Center Admin",
    "Bill",
    "Close the visit",
    "Record a payment, check what’s due and prepare a reminder for the next appointment.",
  ],
];
const castList = [0, 1, 2, 6, 3, 7];
const stageNames = ["Check-in", "Visit", "Therapy", "AI note", "Bill", "Follow-up"];
$(".steps").innerHTML = castList
  .map((n, i) => [journeys[n][1], journeys[n][0], stageNames[i], journeys[n][2], journeys[n][3]])
  .map(
    ([icon, role, short, title, copy], i) =>
      '<button class="step" data-step="' +
      i +
      '"><span class="tile">' +
      icon +
      "</span><span><small>0" +
      (i + 1) +
      " &nbsp; / &nbsp; " +
      role +
      '</small><strong class="long">' +
      title +
      '</strong><strong class="short">' +
      short +
      '</strong><span class="explain">' +
      copy +
      "</span></span></button>"
  )
  .join("");
function scene(i) {
  const headers = ["Today’s queue", "Visit Pad", "AI Voice Scribe", "Visit account"];
  return (
    '<div class="example"><div class="aux">' +
    steps[i][0] +
    steps[i][1] +
    " &nbsp; / &nbsp; Token 08</div><h3>" +
    headers[i] +
    "</h3>" +
    [
      line("07", "10:00 AM", "Assessment", badge("Reviewed")) +
        line("08", "10:30 AM", "Follow-up · Room 02", badge("Arrived"), true) +
        line("09", "11:00 AM", "Consultation", badge("Booked", "amber")),
      panel("Previous visit", "Home routine discussed") +
        panel("Today’s observations", "Reviewed progress and questions", "mint") +
        panel("Next visit", "Follow-up in two weeks"),
      '<div class="wave">' +
        wave() +
        "</div>" +
        panel("Transcript", "“We reviewed the routine. Let’s meet again in two weeks.”") +
        panel("AI summary · For clinician review", "Routine reviewed. Follow-up in two weeks.", "mint"),
      pair("Follow-up consultation", "₹1,200") +
        pair("Amount paid", "₹800") +
        balance(800, 1200) +
        pair("Balance due", badge("₹400", "amber")) +
        line("@[calendar-days]", "Follow-up reminder", "In two weeks"),
    ][i] +
    "</div>"
  );
}
function showStory(i) {
  if (i === storyIndex) return;
  storyIndex = i;
  $$(".step").forEach((b, j) => {
    b.classList.toggle("current", i === j);
    b.setAttribute("aria-pressed", i === j);
  });
  $("#counter").textContent = "Step 0" + (i + 1) + " / 06";
  machine($("#scene"), castList[i]);
  $("#storyBack").disabled = i === 0;
  $("#storyNext").setAttribute("aria-label", i === 5 ? "Restart story" : "Next step");
  $("#storyNext").innerHTML = i === 5 ? "@[rotate-ccw]" : "@[arrow-right]";
  reveal($("#scene"));
  drawn($("#scene"));
}
function moveTo(el, instant = false) {
  const y = typeof el === "number" ? el : Math.max(0, el.getBoundingClientRect().top + scrollY - 96);
  if (smooth) smooth.scrollTo(y, { immediate: instant, duration: 0.85 });
  else window.scrollTo({ top: y, behavior: quiet || instant ? "instant" : "smooth" });
}
function choose(i, go = false) {
  if (storyTrigger) {
    moveTo(storyTrigger.start + ((storyTrigger.end - storyTrigger.start) * (i + 0.15)) / 6);
    return;
  }
  showStory(i);
  if (go) moveTo($(".steps"));
}
showStory(0);
$("#storyNext").onclick = () => choose((storyIndex + 1) % 6);
$("#storyBack").onclick = () => choose(Math.max(0, storyIndex - 1));
$("#guided").innerHTML = "Try the demo @[arrow-up-right]";
$("#guided").onclick = () => openTour([0, 1, 1, 2, 3, 3][storyIndex]);
// ====================================================================================================
// #explorer: role explorer tabs
// ====================================================================================================
const roles = [
  [
    "Pick up where the last visit ended.",
    "See your assigned queue, review past notes and open the assessment form you need.",
    ["In-person and tele-consult queues", "Prescription editor and follow-ups", "Clinical notes and patient history"],
    ["Visit Pad", "Forms", "Tele Consults"],
  ],
  [
    "Keep the front desk moving.",
    "Coordinate arrivals, review open balances and plan follow-ups for your center.",
    [
      "Patient registration and scheduling",
      "Bills, partial payments and reminders",
      "Doctor assignments and daily reports",
    ],
    ["Queue", "Payments", "Reminders"],
  ],
  [
    "See each center in context.",
    "Compare billed and collected amounts, then switch to one center for a closer look.",
    [
      "Combined and center-level reporting",
      "Doctor permissions and form assignments",
      "Visit timelines and billing history",
    ],
    ["All centers", "Center A", "Center B"],
  ],
];
function setRole(i) {
  role = i;
  selected = 0;
  $$("[data-role]").forEach((b, j) => b.setAttribute("aria-pressed", j === i));
  const [title, copy, list, tabs] = roles[i];
  $("#rolebody").innerHTML =
    '<div class="rolecopy"><h3>' +
    title +
    "</h3><p>" +
    copy +
    "</p>" +
    list.map((t) => '<div class="benefit">@[circle-check] ' + t + "</div>").join("") +
    '</div><div class="rolepane"><div class="tabset">' +
    tabs.map((t, j) => '<button data-tab="' + j + '">' + t + "</button>").join("") +
    '</div><div id="roleview"></div></div>';
  setTab(0);
  reveal($("#rolebody"));
}
function setTab(i) {
  selected = i;
  $$("[data-tab]").forEach((b, j) => b.setAttribute("aria-pressed", j === i));
  let content = "";
  if (role === 2) {
    const [b, p] = [
      [90000, 72000],
      [52000, 44000],
      [38000, 28000],
    ][i];
    const plots = [
      ["6,64 93,42 180,51 267,22 354,7", "6,88 93,63 180,69 267,43 354,27"],
      ["6,55 93,62 180,32 267,40 354,9", "6,72 93,85 180,46 267,56 354,24"],
      ["6,72 93,28 180,50 267,15 354,9", "6,96 93,58 180,63 267,51 354,32"],
    ][i];
    content =
      '<h3>Collections overview</h3><div class="statrow">' +
      amount("Billed", b) +
      amount("Collected", p) +
      amount("Due", b - p) +
      '</div><svg class="chart" viewBox="0 0 360 105" role="img" aria-label="Sample billing and collection trend across five months"><path d="M0 15H360M0 49H360M0 82H360" stroke="currentColor" opacity=".16" stroke-dasharray="4 5"/>' +
      plots
        .map(
          (d, j) =>
            '<path class="trace" fill="none" stroke="' +
            (j ? "#03ad8a" : "#407cee") +
            '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" d="M' +
            d.split(" ").join(" L") +
            '"/>'
        )
        .join("") +
      '</svg><div class="legend"><span style="color:var(--sky)">● Billed</span><b>● Collected</b><span>5 months · Sample</span></div>';
  } else if (role === 0) {
    content = [
      "<h3>Visit 02 · Token 08</h3>" +
        panel("Past visit", "Home routine discussed") +
        panel("Today", "Follow-up consultation", "mint") +
        '<button class="textlink" data-demo="1">Open sample Visit Pad @[arrow-up-right]</button>',
      "<h3>Assigned assessments</h3>" +
        line("@[clipboard-list]", "Early intervention", "Visit history and observations") +
        line("@[file-text]", "Speech assessment", "Communication and language") +
        panel("Sample assignment", "Forms are selected by the Super Admin."),
      "<h3>Virtual sessions</h3>" +
        line("@[video]", "12:00 PM · Token 11", "Consultation", badge("Booked", "amber")) +
        line("@[video]", "12:30 PM · Token 12", "Assessment", badge("Booked", "amber")) +
        line("@[video]", "1:30 PM · Token 13", "Follow-up", badge("Booked", "amber")),
    ][i];
  } else {
    content = [
      "<h3>Appointment queue</h3>" +
        line("08", "10:30 AM · Follow-up", "Room 02", badge("Arrived"), true) +
        line("09", "11:00 AM · Consultation", "Room 01", badge("Booked", "amber")) +
        '<button class="textlink" data-demo="0">Try check-in @[arrow-up-right]</button>',
      "<h3>Account · Token 08</h3>" +
        pair("Total billed", "₹1,200") +
        pair("Collected", "₹800") +
        balance(800, 1200) +
        pair("Pending", "₹400") +
        '<button class="textlink" data-demo="3">Try a payment @[arrow-up-right]</button>',
      "<h3>Upcoming reminders</h3>" +
        line("@[wallet]", "Balance · Token 08", "Payment reminder", badge("₹400", "amber")) +
        line("@[calendar-days]", "Follow-up · Token 08", "In two weeks") +
        panel("Reminder channels", "WhatsApp, SMS or email"),
    ][i];
  }
  $("#roleview").innerHTML = content;
  reveal($("#roleview"));
  drawn($("#roleview"));
}
setRole(0);
// ====================================================================================================
// Sample visit dialog (#tour), in-memory only
// ====================================================================================================
let trial = 0,
  paid = 800,
  mode = 0,
  opener;
function openTour(i) {
  opener = document.activeElement;
  paid = 800;
  mode = 0;
  trial = i;
  smooth?.stop();
  dialog.showModal();
  exercise();
}
function exercise() {
  const titles = ["Check in Token 08", "Prepare the visit", "Review the AI summary", "Record a payment"];
  const instructions = [
    "The 10:30 follow-up is booked. Mark the arrival to put this visit in the doctor’s queue.",
    "The visit is in the queue. Choose a consultation format to open the sample Visit Pad.",
    "Read the example transcript and check the proposed follow-up before moving to billing.",
    "Choose a sample payment and see the outstanding balance update. No money will move.",
  ];
  const labels = ["Mark as arrived", "Open Visit Pad", "Continue to billing", "Finish sample visit"];
  const choice = (t, v, on) =>
    '<button class="option" data-choice="' + v + '" aria-pressed="' + on + '">' + t + "</button>";
  $(".modalmeter").innerHTML = '<i style="width:' + Math.min(100, (trial + 1) * 25) + '%"></i>';
  $("#exercise").innerHTML =
    trial < 4
      ? '<div class="aux">STEP 0' +
        (trial + 1) +
        " / 04 &nbsp; · &nbsp; " +
        steps[trial][1] +
        '</div><h3 tabindex="-1">' +
        titles[trial] +
        "</h3><p>" +
        instructions[trial] +
        "</p>" +
        [
          line("@[calendar-days]", "Token 08 · 10:30 AM", "Follow-up appointment", badge("Booked", "amber"), true) +
            panel("Assigned to", "Doctor · Center A"),
          panel("Previous visit", "Home routine discussed") +
            '<div style="margin-top:16px">' +
            choice("@[stethoscope] In person", 0, !mode) +
            choice("@[video] Tele-consult", 1, !!mode) +
            "</div>",
          '<div class="aux">Visit Pad / ' +
            (mode ? "Tele-consult" : "In person") +
            '</div><div class="wave">' +
            wave() +
            "</div>" +
            panel("Sample transcript", "“We reviewed the routine. Let’s meet again in two weeks.”") +
            panel("Clinical note", "Routine discussed at follow-up.") +
            panel("Plan for review", "Next visit in two weeks.", "mint"),
          pair("Visit fee", "₹1,200") +
            choice("₹400", 400, paid === 400) +
            choice("₹800", 800, paid === 800) +
            choice("₹1,200", 1200, paid === 1200) +
            '<div aria-live="polite" id="owed">' +
            balance(paid, 1200) +
            pair("Balance due", money(1200 - paid)) +
            "</div>",
        ][trial] +
        '<button class="btn primary" id="continue">' +
        labels[trial] +
        ' @[arrow-right]</button><div class="hint">Sample only · No records are saved</div>'
      : '<div class="success"><div class="tile">@[check-check]</div><h3 tabindex="-1">Visit 08 complete</h3><p>Your sample visit is ready for follow-up.</p>' +
        pair("Format", mode ? "Tele-consult" : "In person") +
        pair("Next visit", "In two weeks") +
        pair("Payment", money(paid)) +
        pair("Outstanding", money(1200 - paid)) +
        '<button class="btn primary" id="seeRoles">Explore team views @[arrow-right]</button><button class="textlink" id="again">@[rotate-ccw] Replay from check-in</button></div>';
  dialog.scrollTop = 0;
  $("#exercise h3").focus({ preventScroll: true });
  reveal($("#exercise"));
  drawn($("#exercise"));
}
dialog.addEventListener("close", () => {
  smooth?.start();
  opener?.focus({ preventScroll: true });
});
dialog.addEventListener("click", (e) => {
  if (e.target === dialog) {
    const b = dialog.getBoundingClientRect();
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) dialog.close();
  }
});
$("#close").onclick = () => dialog.close();
// ====================================================================================================
// Mobile menu
// ====================================================================================================
function menu(open) {
  root.classList.toggle("menuopen", open);
  $("#menu").setAttribute("aria-expanded", open);
  $("#menu").innerHTML = open ? "@[x]" : "@[menu]";
}
$("#theme").onclick = () => {
  const dark = root.classList.toggle("dark");
  $("#theme").innerHTML = dark ? "@[sun]" : "@[moon]";
  $("#theme").setAttribute("aria-label", "Switch to " + (dark ? "light" : "dark") + " mode");
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && root.classList.contains("menuopen")) {
    menu(false);
    $("#menu").focus();
  }
});
document.addEventListener("click", (e) => {
  const b = e.target.closest("button,a");
  if (b?.id === "menu") {
    menu(!root.classList.contains("menuopen"));
    return;
  }
  if (root.classList.contains("menuopen")) menu(false);
  if (!b) return;
  const d = b.dataset;
  if (d.demo !== undefined) openTour(+d.demo);
  if (d.page !== undefined) dashboard(+d.page);
  if (d.role !== undefined) setRole(+d.role);
  if (d.tab !== undefined) setTab(+d.tab);
  if (d.step !== undefined) choose(+d.step);
  if (d.choice !== undefined) {
    if (trial === 1) mode = +d.choice;
    else {
      paid = +d.choice;
      $("#owed").innerHTML = balance(paid, 1200) + pair("Balance due", money(1200 - paid));
      drawn($("#owed"));
    }
    $$("[data-choice]").forEach((el) => el.setAttribute("aria-pressed", el === b));
  }
  if (b.id === "continue") {
    trial++;
    exercise();
  }
  if (b.id === "again") {
    trial = 0;
    mode = 0;
    paid = 800;
    exercise();
  }
  if (b.id === "seeRoles") {
    dialog.close();
    setRole(0);
    requestAnimationFrame(() => moveTo($("#teams")));
  }
  if (b.tagName === "A" && b.getAttribute("href").startsWith("#")) {
    e.preventDefault();
    const i = +d.feature;
    if (i >= 0 && i <= 3) {
      choose([0, 1, 3, 4][i], true);
      return;
    }
    if (i === 4) dashboard(3);
    if (i >= 5) {
      setRole(i === 5 ? 0 : i === 6 ? 2 : 1);
      setTab(i === 5 ? 1 : i === 6 ? 0 : 2);
    }
    const id = b.getAttribute("href");
    if (id === "#workflow" && !storyTrigger) showStory(0);
    if (i >= 5) {
      moveTo($("#explorer"));
      return;
    }
    moveTo(id === "#top" ? 0 : $(id));
    if (id === "#main") {
      $(".pill").focus({ preventScroll: true });
    }
  }
});
$$("details").forEach((el) =>
  el.addEventListener("toggle", () => {
    if (el.open) reveal(el.querySelector("p"));
    ScrollTrigger.refresh();
  })
);
// AI Voice Scribe story: five stages a clinician goes through. On desktop the section pins and scrolling walks the stages; elsewhere visitors tap them.
// ====================================================================================================
// #ai: AI Scribe story, transcript to reviewed draft
// ====================================================================================================
const scribeStages = [
  ["Record", "@[mic]"],
  ["Transcript", "@[file-text]"],
  ["AI draft", "@[sparkles]"],
  ["Review", "@[user-check]"],
  ["Share", "@[send]"],
];
const soapRows = [
  ["S", "Parent reports more words at home"],
  ["O", "Named pictures during guided play"],
  ["A", "Progress noted · continue plan"],
  ["P", "Home practice 15 min · review in 2 weeks"],
];
let scribeIndex = -1,
  scribeTrigger = null,
  scribeLoop = null;
function scribeBody(k) {
  const soap = (edit) =>
    '<div class="scsoap">' +
    soapRows
      .map(
        ([l, v], i) =>
          "<div" +
          (edit && i === 1 ? ' class="edited"' : "") +
          "><b>" +
          l +
          "</b><span>" +
          (edit && i === 1 ? "<s>" + v + "</s><ins>Named 4–5 pictures in guided play</ins>" : v) +
          "</span></div>"
      )
      .join("") +
    "</div>";
  return [
    '<div class="screc"><div class="langs"><span class="on">English</span><span>मराठी</span><span>हिंदी</span><em>@[mic] Recording · 00:42</em></div><div class="wave">' +
      wave() +
      '</div><p class="scnote">@[circle-check] Parent consent recorded · Speech therapy follow-up · Token 08</p></div>',
    '<div class="sclines">' +
      [
        ["Therapist", "How has picture naming gone at home this week?"],
        ["Parent", "He names four or five pictures now, mostly in Marathi."],
        ["Therapist", "Good. Let’s keep 15 minutes daily and meet again in two weeks."],
      ]
        .map(
          ([w, t]) =>
            "<p><b>" +
            w +
            "</b><span>" +
            t
              .split(" ")
              .map((x) => "<i>" + x + "</i>")
              .join(" ") +
            "</span></p>"
        )
        .join("") +
      "</div>",
    '<div class="sctag">@[sparkles] Draft · For clinician review</div>' + soap(false),
    '<div class="sctag ok">@[user-check] Reviewed by clinician · 1 edit</div>' + soap(true),
    '<div class="scshare"><div class="langs"><span>English</span><span class="on">मराठी</span><span>हिंदी</span></div><div class="scbubble">आज आपण चित्रांची नावे घेण्याचा सराव केला. रोज संध्याकाळी 15 मिनिटे सराव करा. पुढील भेट 2 आठवड्यांनी.<small>WhatsApp · 10:48 @[check-check]</small></div><div class="scchan"><span>@[message-circle] WhatsApp</span><span>@[smartphone] SMS</span><span>@[mail] Email</span></div></div>',
  ][k];
}
function showScribe(k, force = false) {
  if (k === scribeIndex && !force) return;
  scribeIndex = k;
  scribeLoop?.kill();
  scribeLoop = null;
  const host = $("#aiExample");
  host.innerHTML =
    '<div class="example scribe"><div class="scsteps" role="group" aria-label="AI Voice Scribe stages">' +
    scribeStages
      .map(
        ([t, ic], i) =>
          '<button data-scribe="' +
          i +
          '" aria-pressed="' +
          (i === k) +
          '"' +
          (i < k ? ' class="done"' : "") +
          ">" +
          ic +
          "<span>" +
          t +
          "</span></button>"
      )
      .join("") +
    '</div><div class="aux">@[audio-lines] AI Voice Scribe &nbsp;/&nbsp; Step ' +
    (k + 1) +
    " of 5</div><h3>" +
    [
      "Listening to the session",
      "Transcript, word for word",
      "A draft, not a decision",
      "The clinician checks every line",
      "Guidance the family understands",
    ][k] +
    '</h3><div class="scbody">' +
    scribeBody(k) +
    "</div></div>";
  $$("[data-scribe]").forEach((b) => (b.onclick = () => pickScribe(+b.dataset.scribe)));
  const review = $("#review"),
    onShare = k === 4;
  review.setAttribute("aria-pressed", onShare);
  review.innerHTML = onShare ? "Back to sample transcript @[arrow-left]" : "Preview family guidance @[arrow-right]";
  if (quiet) return;
  const body = host.querySelector(".scbody");
  gsap.fromTo(
    host.querySelectorAll(".aux,h3"),
    { opacity: 0, y: 10 },
    { opacity: 1, y: 0, duration: 0.4, stagger: 0.06, ease: "power2.out" }
  );
  if (k === 0)
    scribeLoop = gsap.to(body.querySelectorAll(".wave i"), {
      scaleY: 0.25,
      duration: 0.42,
      ease: "sine.inOut",
      stagger: { each: 0.035, from: "center", repeat: -1, yoyo: true },
    });
  if (k === 1)
    gsap.from(body.querySelectorAll(".sclines i"), {
      opacity: 0,
      y: 6,
      duration: 0.18,
      stagger: 0.035,
      ease: "power1.out",
    });
  if (k === 2 || k === 3)
    gsap.from(body.querySelectorAll(".sctag,.scsoap>div"), {
      opacity: 0,
      x: -18,
      duration: 0.45,
      stagger: 0.09,
      ease: "power3.out",
    });
  if (k === 3)
    gsap.fromTo(
      body.querySelector("ins"),
      { clipPath: "inset(0 100% 0 0)" },
      { clipPath: "inset(0 0% 0 0)", duration: 0.7, delay: 0.45, ease: "power2.inOut" }
    );
  if (k === 4)
    gsap.from(body.querySelectorAll(".scbubble,.scchan span"), {
      opacity: 0,
      y: 14,
      scale: 0.94,
      duration: 0.5,
      stagger: 0.08,
      ease: "back.out(1.8)",
    });
}
// With the pinned story running, a click scrolls to that stage so the page and the panel stay in step.
function pickScribe(k) {
  scribeAuto?.kill();
  if (scribeTrigger) {
    const s = scribeTrigger;
    moveTo(s.start + ((s.end - s.start) * (k + 0.5)) / 5);
  } else showScribe(k);
}
let scribeAuto = null;
showScribe(0);
$("#review").onclick = () => {
  const on = $("#review").getAttribute("aria-pressed") !== "true";
  pickScribe(on ? 4 : 0);
  if (!scribeTrigger) showScribe(on ? 4 : 0, true);
};

// Family messages: one note, three languages, three channels.
// ====================================================================================================
// #languages: family messages in English / मराठी / हिंदी over WhatsApp, SMS, email
// ====================================================================================================
const notes = [
  [
    "Visit reminder",
    "@[calendar-days]",
    [
      "Reminder: your child’s next therapy visit is on Thursday at 10:30 AM, Room 02.",
      "आठवण: तुमच्या मुलाची पुढील थेरपी भेट गुरुवारी सकाळी 10:30 वाजता, खोली 02 मध्ये आहे.",
      "रिमाइंडर: आपके बच्चे की अगली थेरेपी विज़िट गुरुवार सुबह 10:30 बजे, कमरा 02 में है।",
    ],
  ],
  [
    "Home activity",
    "@[heart]",
    [
      "Today’s home activity: name 5 pictures together for 15 minutes every evening.",
      "आजचा घरचा सराव: रोज संध्याकाळी 15 मिनिटे मुलासोबत 5 चित्रांची नावे घ्या.",
      "आज का घर का अभ्यास: हर शाम 15 मिनट बच्चे के साथ 5 तस्वीरों के नाम बोलें।",
    ],
  ],
  [
    "Payment note",
    "@[wallet]",
    [
      "₹400 is pending for the last session. You can pay at the next visit or by UPI.",
      "मागील सत्राचे ₹400 बाकी आहेत. पुढील भेटीत किंवा UPI ने भरू शकता.",
      "पिछले सेशन के ₹400 बाकी हैं। अगली विज़िट पर या UPI से भुगतान कर सकते हैं।",
    ],
  ],
];
const tongues = [
    ["English", "en"],
    ["मराठी", "mr"],
    ["हिंदी", "hi"],
  ],
  channels = [
    ["WhatsApp", "@[message-circle]"],
    ["SMS", "@[smartphone]"],
    ["Email", "@[mail]"],
  ];
const msg = { note: 0, lang: 1, chan: 0, touched: false };
$("#msgType").innerHTML = notes.map(([t, ic], i) => '<button data-note="' + i + '">' + ic + t + "</button>").join("");
$("#msgLang").innerHTML = tongues
  .map(([t, code], i) => '<button data-lang="' + i + '" lang="' + code + '">' + t + "</button>")
  .join("");
$("#msgChan").innerHTML = channels
  .map(([t, ic], i) => '<button data-chan="' + i + '">' + ic + t + "</button>")
  .join("");
function showMsg(animate = true) {
  $$("[data-note]").forEach((b, i) => b.setAttribute("aria-pressed", i === msg.note));
  $$("[data-lang]").forEach((b, i) => b.setAttribute("aria-pressed", i === msg.lang));
  $$("[data-chan]").forEach((b, i) => b.setAttribute("aria-pressed", i === msg.chan));
  const out = $("#msgOut"),
    text = notes[msg.note][2][msg.lang],
    chan = channels[msg.chan][0];
  const paint = () => {
    out.className = "msgbubble " + chan.toLowerCase();
    out.setAttribute("lang", tongues[msg.lang][1]);
    out.innerHTML =
      (chan === "Email" ? "<b>Centre A · Care team</b>" : "") +
      "<p>" +
      text
        .split(" ")
        .map((w) => "<span>" + w + "</span>")
        .join(" ") +
      "</p><small>" +
      chan +
      " · " +
      tongues[msg.lang][0] +
      " · 10:4" +
      (msg.note + 2) +
      (chan === "Email" ? "" : " @[check-check]") +
      "</small>";
    $("#msgHead").innerHTML = channels[msg.chan][1] + " Centre A <small>" + chan + " · sample</small>";
    if (animate && !quiet)
      gsap.from(out.querySelectorAll("p span"), {
        opacity: 0,
        y: "0.6em",
        filter: "blur(4px)",
        duration: 0.4,
        stagger: 0.03,
        ease: "power2.out",
        clearProps: "filter",
      });
  };
  if (animate && !quiet && out.children.length)
    gsap.to(out.querySelectorAll("p span"), {
      opacity: 0,
      y: "-0.5em",
      duration: 0.18,
      stagger: 0.01,
      ease: "power1.in",
      onComplete: paint,
    });
  else paint();
}
const pickMsg = (key, i) => {
  msg.touched = true;
  msg[key] = i;
  showMsg();
};
$$("[data-note]").forEach((b, i) => (b.onclick = () => pickMsg("note", i)));
$$("[data-lang]").forEach((b, i) => (b.onclick = () => pickMsg("lang", i)));
$$("[data-chan]").forEach((b, i) => (b.onclick = () => pickMsg("chan", i)));
showMsg(false);

// Phase 2 sections: the access gap, remote call, early intervention workflow, shared care plan and role-based access.
// Each section is usable by click or keyboard; autoplay runs only with motion on and stops for good once the visitor interacts.
const touched = { gap: false, early: false, care: false };

// Why it matters: the same four cards, today versus with the platform.
// ====================================================================================================
// #gap: the care-gap switch and cards
// ====================================================================================================
const gaps = [
  [
    "@[users]",
    "Few specialists, many children",
    "Experts are limited and cases keep rising. No one has the time to see every child.",
    "One expert, more families",
    "Remote sessions let a specialist support children in other towns without travelling.",
  ],
  [
    "@[map-pin]",
    "Distance delays care",
    "Families in smaller towns travel for hours, or go without therapy altogether.",
    "Care starts closer to home",
    "A first level of therapy reaches families who had none.",
  ],
  [
    "@[search]",
    "Early signs noticed late",
    "Developmental concerns are often picked up only when a child is older.",
    "Earlier attention",
    "A screening workflow, in development, helps experts review observations sooner.",
  ],
  [
    "@[clock]",
    "Hours lost to paperwork",
    "Clinicians write notes and plans by hand after every session.",
    "More time with children",
    "Clinician-reviewed AI summaries keep one shared record for the team and family.",
  ],
];
// ====================================================================================================
// #journey (home): wave line with four stops, a spark that travels along it, and a detail card
// ====================================================================================================
const journey = [
  [
    "Early intervention through AI",
    "An AI-based early screening system with 300+ clinically approved parameters, built with global experts, helps notice early signs sooner. Clinical experts review every result.",
    ["300+ parameters", "Expert reviewed", "Early signs"],
  ],
  [
    "Remote therapy",
    "Global experts connect with children in need through live remote sessions, even in far-off villages and small towns.",
    ["Live video sessions", "Flexible timings", "From home"],
  ],
  [
    "Global expertise",
    "Far too few experts for far too many, and rising, cases. Kindlecare connects global expertise to every child in need.",
    ["Experts worldwide", "Every child", "Across borders"],
  ],
  [
    "Expert care",
    "Experts and therapists save the hours lost to travel and use them to reach more children, helping them live better lives.",
    ["Less travel", "More children", "Better lives"],
  ],
];
const STOP_AT = [0.17, 0.39, 0.61, 0.83]; // where each stop sits along the line (0–1)
let stopIndex = -1,
  journeyTouched = false;
function showStop(k) {
  if (k === stopIndex) return;
  stopIndex = k;
  $$("[data-stop]").forEach((b, i) => {
    b.setAttribute("aria-selected", i === k);
    b.classList.toggle("lit", i <= k);
  });
  const [title, text, tags] = journey[k],
    card = $(".stopcard");
  card.querySelector(".stopnum").textContent = "0" + (k + 1);
  card.querySelector("h3").textContent = title;
  card.querySelector("p").textContent = text;
  card.querySelector(".stoptags").innerHTML = tags.map((t) => "<span>" + t + "</span>").join("");
  // Desktop: the card glides along the line to the active stop, in the free half opposite the stop.
  const stop = $$("[data-stop]")[k];
  if (stop) card.style.setProperty("--x", stop.style.left || "50%");
  // a CSS fade, not reveal(): GSAP's transform would fight the card's translateX(-50%)
  if (!quiet) card.animate?.([{ opacity: 0.35 }, { opacity: 1 }], { duration: 450 });
}
// Place the stops on the curve and move the spark/glow to a point t (0–1) along it.
const trailPath = $("#trailbase");
function journeyLine() {
  if (!trailPath.getTotalLength) return;
  const L = trailPath.getTotalLength();
  $$("[data-stop]").forEach((b, i) => {
    const pt = trailPath.getPointAtLength(L * STOP_AT[i]);
    b.style.left = (pt.x / 1600) * 100 + "%";
    b.style.top = (pt.y / 360) * 100 + "%";
    b.classList.toggle("low", pt.y > 180);
  });
}
function setTrail(t) {
  if (!trailPath.getTotalLength) return;
  const L = trailPath.getTotalLength(),
    a = trailPath.getPointAtLength(L * t),
    b = trailPath.getPointAtLength(Math.min(L, L * t + 2)),
    box = $(".trail").getBoundingClientRect(),
    angle = (Math.atan2(((b.y - a.y) / 360) * box.height, ((b.x - a.x) / 1600) * box.width) * 180) / Math.PI;
  $("#trailglow").style.strokeDashoffset = String(1 - t);
  const spark = $(".trailspark");
  spark.style.left = (a.x / 1600) * 100 + "%";
  spark.style.top = (a.y / 360) * 100 + "%";
  spark.style.setProperty("--r", angle + 45 + "deg"); // the spark's tail points back along the line
}
$("#trailglow").setAttribute("pathLength", "1");
$$("[data-stop]").forEach(
  (b, i) =>
    (b.onclick = () => {
      journeyTouched = true;
      showStop(i);
      setTrail(STOP_AT[i]);
    })
);
if (document.querySelector("#journey")) {
  journeyLine();
  showStop(0);
  setTrail(STOP_AT[0]);
}

// #benefits (home): scroll story. Whichever text block crosses the middle of the screen drives the pinned preview.
function showBenefit(k) {
  $$("[data-perk]").forEach((b, i) => b.classList.toggle("on", i === k));
  $$(".perkview").forEach((v, i) => v.classList.toggle("on", i === k));
  $(".perkstage").style.setProperty("--k", k);
}
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver(
    (list) => list.forEach((e) => e.isIntersecting && showBenefit(+e.target.dataset.perk)),
    { rootMargin: "-45% 0px -45% 0px" }
  );
  $$("[data-perk]").forEach((b) => io.observe(b));
}
$$("[data-perk]").forEach((b, i) => (b.onclick = () => showBenefit(i)));

let gapState = 0;
function showGap(k, animate = true) {
  gapState = k;
  $$("[data-gap]").forEach((b, i) => b.setAttribute("aria-pressed", i === k));
  $(".gapswitch").classList.toggle("on", k === 1);
  const host = $(".gapcards");
  if (!host.children.length)
    host.innerHTML = gaps
      .map(
        () =>
          '<div class="gapcard"><span class="gapico"></span><div class="gaptext"><small></small><b></b><p></p></div></div>'
      )
      .join("");
  // Cards stay in place; only their words change. Opacity and a short slide keep it on the compositor, so it stays smooth.
  const fill = (card, i) => {
    const [ic, t1, p1, t2, p2] = gaps[i];
    card.className = "gapcard " + (k ? "good" : "bad");
    card.querySelector(".gapico").innerHTML = k ? "@[circle-check]" : ic;
    card.querySelector("small").textContent = k ? "With remote care" : "Today";
    card.querySelector("b").textContent = k ? t2 : t1;
    card.querySelector("p").textContent = k ? p2 : p1;
  };
  const cards = [...host.children];
  gsap.killTweensOf(host.querySelectorAll(".gaptext,.gapico"));
  if (!animate || quiet) {
    cards.forEach(fill);
    gsap.set(host.querySelectorAll(".gaptext,.gapico"), { clearProps: "all" });
    return;
  }
  cards.forEach((card, i) => {
    const parts = card.querySelectorAll(".gaptext,.gapico");
    gsap
      .timeline({ delay: i * 0.06 })
      .to(parts, { opacity: 0, y: -10, duration: 0.18, ease: "power1.in" })
      .call(() => fill(card, i))
      .fromTo(
        parts,
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, duration: 0.38, ease: "power3.out", clearProps: "transform" }
      );
  });
}
$$("[data-gap]").forEach(
  (b, i) =>
    (b.onclick = () => {
      touched.gap = true;
      if (i !== gapState) showGap(i);
    })
);
showGap(0, false);

// Early intervention workflow (in development): four steps, sample content only.
// ====================================================================================================
// #early: early-intervention screening pipeline
// ====================================================================================================
const early = [
  [
    "Observe",
    "@[eye]",
    "Parents and therapists note what they see in play, speech, attention and movement.",
    () =>
      '<div class="obs">' +
      [
        ["Parent", "Uses two-word phrases"],
        ["Therapist", "Plays alongside others"],
        ["Parent", "Covers ears at loud sounds"],
        ["Therapist", "Attention drops in group play"],
      ]
        .map(([w, t]) => "<span><small>" + w + "</small>" + t + "</span>")
        .join("") +
      "</div>",
  ],
  [
    "Organise",
    "@[sparkles]",
    "AI groups the observations by developmental area and marks what may need a closer look.",
    () =>
      '<div class="areas">' +
      [
        ["Communication", 2, 0],
        ["Social play", 1, 0],
        ["Attention", 2, 1],
        ["Sensory", 1, 1],
        ["Movement", 1, 0],
      ]
        .map(
          ([a, n, f]) =>
            "<div><span>" +
            a +
            "</span><i>" +
            "<em></em>".repeat(n) +
            "</i>" +
            (f ? "<b>Look closer</b>" : "<small>Noted</small>") +
            "</div>"
        )
        .join("") +
      "</div>",
  ],
  [
    "Expert review",
    "@[user-check]",
    "A clinical expert checks each flag, agrees or adjusts it and adds a note.",
    () =>
      '<div class="verdicts">' +
      [
        ["Attention", "Agreed"],
        ["Sensory", "Adjusted · monitor at home"],
      ]
        .map(([a, v]) => "<div><b>" + a + '</b><span class="status">' + v + "</span></div>")
        .join("") +
      "<p>“Recommend a speech and sensory assessment at the next visit.”<small>Expert note · sample</small></p></div>",
  ],
  [
    "Plan early",
    "@[calendar-check]",
    "The team agrees next steps with the family, sooner rather than later.",
    () =>
      '<div class="plan">' +
      [
        ["@[calendar-days]", "Assessment booked", "Tue · 10:30 AM"],
        ["@[heart]", "Home activity shared", "मराठी · WhatsApp"],
        ["@[rotate-ccw]", "Review", "In 4 weeks"],
      ]
        .map(([ic, t, s]) => "<div>" + ic + "<b>" + t + "</b><small>" + s + "</small></div>")
        .join("") +
      "</div>",
  ],
];
let earlyIndex = 0;
$(".pipesteps").innerHTML = early
  .map(([t, ic], i) => '<button data-early="' + i + '">' + ic + "<span>" + t + "</span></button>")
  .join('<i aria-hidden="true"></i>');
function showEarly(k) {
  earlyIndex = k;
  $$("[data-early]").forEach((b, i) => {
    b.setAttribute("aria-pressed", i === k);
    b.classList.toggle("done", i < k);
  });
  $$(".pipesteps>i").forEach((l, i) => l.classList.toggle("done", i < k));
  const [t, , text, view] = early[k];
  $(".pipeview").innerHTML =
    '<div class="aux">Step ' + (k + 1) + " of 4 · Sample</div><h3>" + t + "</h3><p>" + text + "</p>" + view();
  if (quiet) return;
  gsap.from(".pipeview>*", { opacity: 0, y: 12, duration: 0.45, stagger: 0.06, ease: "power2.out" });
  gsap.from(".pipeview .obs span,.pipeview .areas>div,.pipeview .verdicts>*,.pipeview .plan>div", {
    opacity: 0,
    x: -16,
    duration: 0.4,
    stagger: 0.08,
    delay: 0.15,
    ease: "power3.out",
  });
  gsap.from(".pipeview .areas em", { scale: 0, duration: 0.3, stagger: 0.04, delay: 0.3, ease: "back.out(3)" });
}
$$("[data-early]").forEach(
  (b, i) =>
    (b.onclick = () => {
      touched.early = true;
      showEarly(i);
    })
);
showEarly(0);

// Multidisciplinary care: each specialist adds to one shared plan.
// ====================================================================================================
// #care: multidisciplinary shared care plan
// ====================================================================================================
const careNotes = [
  ["@[activity]", "Physiotherapist", "Attention drops after 10 minutes of exercise."],
  ["@[puzzle]", "Behaviour therapist", "Start with 5-minute attention tasks, then exercise."],
  ["@[stethoscope]", "Doctor", "Plan updated for both therapies · review in 2 weeks."],
];
let careIndex = -1;
function showCare(k) {
  careIndex = k;
  $$("[data-care]").forEach((c, i) => {
    c.setAttribute("aria-pressed", i === k);
    c.classList.toggle("shared", i <= k);
  });
  $(".planrows").innerHTML = careNotes
    .map(
      ([ic, w, t], i) =>
        '<div class="' +
        (i <= k ? "in" : "wait") +
        (i === k ? " new" : "") +
        '">' +
        ic +
        "<b>" +
        w +
        "</b><span>" +
        (i <= k ? t : "Waiting for notes") +
        "</span></div>"
    )
    .join("");
  if (!quiet && k >= 0)
    gsap.from(".planrows .new", { opacity: 0, y: -14, scale: 0.96, duration: 0.5, ease: "back.out(1.8)" });
}
$$("[data-care]").forEach((c, i) => {
  const go = () => {
    touched.care = true;
    showCare(i);
  };
  c.onclick = go;
  c.onkeydown = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      go();
    }
  };
});
showCare(-1);

// Role-based access: pick a role to see what it can open.
// ====================================================================================================
// #rbac: role-based access matrix
// ====================================================================================================
const modules = [
  ["Branches", "@[git-branch]"],
  ["Users & access", "@[key-round]"],
  ["Appointments", "@[calendar-days]"],
  ["Consultations", "@[stethoscope]"],
  ["Therapy sessions", "@[clipboard-list]"],
  ["Patient records", "@[folder-open]"],
  ["Billing & finance", "@[wallet]"],
  ["Reports", "@[chart-no-axes-combined]"],
];
const people2 = [
  ["Super Admin", "@[layers]", "All branches", [2, 2, 2, 2, 2, 2, 2, 2], 2],
  ["Center Admin", "@[building-2]", "Centre A", [1, 2, 2, 2, 2, 2, 2, 2], 1],
  ["Doctor", "@[stethoscope]", "Own patients · Centre A", [0, 0, 2, 2, 1, 2, 0, 1], 1],
  ["Therapist", "@[clipboard-list]", "Assigned children · Centre A", [0, 0, 1, 1, 2, 1, 0, 0], 1],
  ["Accountant", "@[wallet]", "Billing · Centre A", [0, 0, 1, 0, 0, 0, 2, 1], 1],
  ["Receptionist", "@[calendar-days]", "Front desk · Centre A", [0, 0, 2, 0, 0, 1, 1, 0], 1],
];
const levels = [
  ["Hidden", "@[lock]"],
  ["Limited", "@[eye]"],
  ["Full", "@[check]"],
];
$(".accessroles").innerHTML = people2
  .map(([r, ic], i) => '<button data-access="' + i + '">' + ic + "<span>" + r + "</span></button>")
  .join("");
let accessIndex = 3;
function showAccess(k, animate = true) {
  accessIndex = k;
  const [r, , scope, grid, reach] = people2[k];
  $$("[data-access]").forEach((b, i) => b.setAttribute("aria-pressed", i === k));
  $(".scope").innerHTML =
    "<b>" +
    r +
    "</b><span>" +
    scope +
    '</span><div class="branches"><em class="on">Centre A</em><em' +
    (reach > 1 ? ' class="on"' : "") +
    ">Centre B</em></div>";
  $(".accessgrid").innerHTML = modules
    .map(
      ([m, ic], i) =>
        '<div class="cell l' +
        grid[i] +
        '">' +
        ic +
        "<span>" +
        m +
        "</span><b>" +
        levels[grid[i]][1] +
        levels[grid[i]][0] +
        "</b></div>"
    )
    .join("");
  if (animate && !quiet)
    gsap.from(".accessgrid .cell", {
      opacity: 0,
      rotateY: -70,
      transformPerspective: 700,
      duration: 0.45,
      stagger: 0.035,
      ease: "power3.out",
      clearProps: "transform,opacity",
    });
}
$$("[data-access]").forEach((b, i) => (b.onclick = () => showAccess(i)));
showAccess(3, false);

// Autoplay helpers, created inside the animation context so configure() can revert them.
// ====================================================================================================
// Autoplay loops for the sections above (paused when motion is quiet)
// ====================================================================================================
function phase2Motion() {
  const loop = (trigger, key, step, every) => {
    if (!document.querySelector(trigger)) return; // section not on this page
    let call = null;
    ScrollTrigger.create({
      trigger,
      start: "top 70%",
      end: "bottom 30%",
      onToggle: (s) => {
        call?.kill();
        if (s.isActive && !touched[key]) {
          const run = () => {
            if (touched[key]) return;
            step();
            call = gsap.delayedCall(every, run);
          };
          call = gsap.delayedCall(every * 0.6, run);
        }
      },
    });
  };
  loop("#remote", "gap", () => showGap(gapState ? 0 : 1), 4.2);
  loop("#early", "early", () => showEarly((earlyIndex + 1) % 4), 3.4);
  loop(
    "#care",
    "care",
    () => {
      if (careIndex < 2) showCare(careIndex + 1);
      else touched.care = true;
    },
    1.7
  );
  gsap.from(".gapcard", {
    y: 40,
    opacity: 0,
    duration: 0.8,
    stagger: 0.08,
    ease: "expo.out",
    scrollTrigger: { trigger: ".gapcards", start: "top 88%", toggleActions: "play none none none" },
  });
  gsap.from(".accessroles button", {
    y: 18,
    opacity: 0,
    duration: 0.5,
    stagger: 0.05,
    ease: "back.out(1.8)",
    scrollTrigger: { trigger: ".accessbox", start: "top 85%", toggleActions: "play none none none" },
  });
  // The remote map's call card appears each time the signal reaches the specialist.
  gsap
    .timeline({ repeat: -1, scrollTrigger: { trigger: "#remote", toggleActions: "play pause resume pause" } })
    .fromTo(
      ".callcard",
      { opacity: 0, y: 14, scale: 0.9 },
      { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: "back.out(1.8)" },
      2.5
    )
    .to(".callcard .live", { scale: 1.6, opacity: 0.4, duration: 0.6, repeat: 3, yoyo: true }, 3)
    .to(".callcard", { opacity: 0, y: -8, duration: 0.35 }, 5.9)
    .set({}, {}, 6.5);
}

let alternate = false;
$("#route").onclick = () => {
  alternate = !alternate;
  // Illustrative places only: a small village family and an expert abroad. No real partnership is implied.
  $(".family span").textContent = alternate ? "Dhanora village" : "Shirur Anantpal village";
  $(".expert span").textContent = alternate ? "Berlin, Germany" : "London, UK";
  reveal($(".map"));
  if (!quiet) beam.restart();
};
$("#dust").innerHTML = Array.from(
  { length: 94 },
  (_, i) =>
    '<circle fill="white" opacity="' +
    (0.15 + (i % 6) * 0.1) +
    '" cx="' +
    ((i * 193) % 1097) +
    '" cy="' +
    ((i * i * 37) % 318) +
    '" r="' +
    (0.6 + (i % 4) * 0.4) +
    '"/>'
).join("");
$("#grid").innerHTML = Array.from(
  { length: 13 },
  (_, i) =>
    '<ellipse cx="270" cy="295" rx="' +
    i * 18 +
    '" ry="222"/><ellipse cx="270" cy="' +
    (75 + i * 34) +
    '" rx="231" ry="31"/>'
).join("");
let beam;
// ====================================================================================================
// Extra scroll effects
// ====================================================================================================
function extras() {
  const arc = $("#orbit"),
    n = arc.getTotalLength?.() || 0, // the map lives on the home page only
    v = { t: 0 };
  beam = gsap.to(v, {
    paused: !n,
    t: 1,
    duration: 2.6,
    ease: "power1.inOut",
    repeat: -1,
    repeatDelay: 0.65,
    onUpdate() {
      if (!n) return;
      const p = arc.getPointAtLength(v.t * n);
      gsap.set("#signal", { attr: { cx: p.x, cy: p.y } });
    },
    scrollTrigger: { trigger: "#remote", toggleActions: "play pause resume pause" },
  });
  // #journey: the section pins (stays on screen) while scrolling flies the spark along the line and lights
  // each stop in turn, so the heading, line and card are always fully visible together. Clicking a stop still works.
  if (document.querySelector("#journey")) {
    journeyLine();
    const s = { t: 0.04 };
    setTrail(s.t);
    gsap.to(s, {
      t: 0.97,
      ease: "none",
      // #journey is tall and its .jstick child is position: sticky (CSS), so the browser keeps it on screen.
      // No GSAP pin: a pin measured its position wrongly in some browsers and pushed the section sideways.
      scrollTrigger: {
        trigger: "#journey",
        start: "top top",
        end: "bottom bottom",
        scrub: 0.6,
        invalidateOnRefresh: true,
        onRefresh: journeyLine,
      },
      onUpdate() {
        setTrail(s.t);
        journeyTouched = false;
        showStop(STOP_AT.reduce((k, at, i) => (s.t >= at - 0.06 ? i : k), 0));
      },
    });
  }
  // "One connected system": chips start at the dashboard's centre (hidden behind it, z-index) and swing
  // out to their places as the section scrolls in. Desktop only; phones show them as a static row.
  const chips = $$(".platform .chip");
  if (chips.length && innerWidth > 950) {
    const box = $(".platform .product").getBoundingClientRect(),
      cx = box.left + box.width / 2,
      cy = box.top + box.height / 2;
    chips.forEach((chip, i) => {
      const r = chip.getBoundingClientRect();
      gsap.fromTo(
        chip,
        {
          x: cx - (r.left + r.width / 2),
          y: cy - (r.top + r.height / 2),
          scale: 0.6,
          opacity: 0,
          rotate: i % 2 ? -28 : 28,
        },
        {
          x: 0,
          y: 0,
          scale: 1,
          opacity: 1,
          rotate: 0,
          ease: "back.out(1.4)",
          scrollTrigger: { trigger: ".platform .product", start: "top 88%", end: "top 30%", scrub: 0.9 },
        }
      );
    });
  }
  gsap.to(".flare", {
    y: -12,
    duration: 2.4,
    repeat: -1,
    yoyo: true,
    ease: "sine.inOut",
    scrollTrigger: { trigger: "#film", toggleActions: "play pause resume pause" },
  });
  gsap.to(".tiny", {
    opacity: 0.28,
    duration: 1.5,
    repeat: -1,
    yoyo: true,
    scrollTrigger: { trigger: "#film", toggleActions: "play pause resume pause" },
  });
  const reach = innerWidth > 780 ? 90 : 34;
  $$(".caresteps>div").forEach((card, i) =>
    gsap.from(card, {
      opacity: 0,
      x: [-reach, 0, reach][i],
      y: i === 1 ? 46 : 0,
      rotate: [-2, 0, 2][i],
      duration: 0.9,
      delay: i * 0.12,
      ease: "expo.out",
      scrollTrigger: { trigger: ".caresteps", start: "top 86%", once: true },
    })
  );
}
// Intro film: loads and plays muted only when the film is on screen (not with motion paused), pauses when it leaves.
// ====================================================================================================
// #film: intro film, muted autoplay, unmute, click-to-zoom theater mode
// ====================================================================================================
// YouTube films (set per page in scripts/build.cjs): ytFilm() swaps the <video> for a muted, chrome-less YouTube
// player wrapped in an object with the same small API the film code below uses (src, play, pause, muted,
// currentTime, readyState, events). The iframe ignores the mouse, so YouTube's title bar, logo and end-screen
// suggestions never appear on hover; our own buttons control it. The faint hero background shows the video's
// thumbnail instead of a second stream, which keeps slow connections fast.
let ytApi;
function loadYouTubeApi() {
  if (!ytApi)
    ytApi = new Promise((done) => {
      if (window.YT?.Player) return done(window.YT);
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prev?.();
        done(window.YT);
      };
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      document.head.append(tag);
    });
  return ytApi;
}
function ytFilm(video) {
  const id = video.dataset?.yt;
  if (!id || !video.parentNode) return video;
  const box = document.createElement("div");
  box.className = (video.className + " ytfilm").trim();
  if (video.id) box.id = video.id;
  box.setAttribute("aria-label", video.getAttribute("aria-label") || "Film");
  video.replaceWith(box);
  const on = {},
    emit = (type) => (on[type] || []).forEach((fn) => fn());
  let player,
    ready = false,
    muted = true,
    tick = 0,
    wantPlay = false;
  const film = {
    el: box,
    dataset: { src: "yt" },
    classList: box.classList,
    preload: "none",
    videoWidth: 16,
    videoHeight: 9,
    get readyState() {
      return ready ? 4 : 0;
    },
    get src() {
      return player ? "yt" : "";
    },
    set src(v) {
      if (v && !player) create();
    },
    get muted() {
      return muted;
    },
    set muted(m) {
      muted = !!m;
      if (ready) m ? player.mute() : (player.unMute(), player.setVolume(100));
    },
    get currentTime() {
      return ready ? player.getCurrentTime() : 0;
    },
    set currentTime(t) {
      if (ready) player.seekTo(t, true);
    },
    play() {
      wantPlay = true;
      if (!player) create();
      else if (ready) player.playVideo();
      return Promise.resolve();
    },
    pause() {
      wantPlay = false;
      if (ready) player.pauseVideo();
    },
    addEventListener(type, fn) {
      (on[type] ||= []).push(fn);
    },
  };
  function create() {
    const slot = document.createElement("div");
    box.append(slot);
    player = {};
    loadYouTubeApi().then((YT) => {
      player = new YT.Player(slot, {
        host: "https://www.youtube-nocookie.com",
        videoId: id,
        playerVars: {
          autoplay: 0,
          controls: 0,
          disablekb: 1,
          fs: 0,
          iv_load_policy: 3,
          loop: 1,
          playlist: id,
          modestbranding: 1,
          playsinline: 1,
          rel: 0,
          mute: 1,
          cc_load_policy: 0,
        },
        events: {
          onReady() {
            ready = true;
            player.unloadModule?.("captions"); // no auto-subtitles over the film
            film.muted = muted;
            emit("loadedmetadata");
            if (wantPlay) player.playVideo();
          },
          onStateChange(e) {
            clearInterval(tick);
            if (e.data === 1) {
              // captions can load after onReady: switch them off every time playback starts
              player.unloadModule?.("captions");
              player.setOption?.("captions", "track", {});
              emit("play");
              emit("playing");
              tick = setInterval(() => emit("timeupdate"), 500);
            } else if (e.data === 0) {
              player.seekTo(0, true);
              player.playVideo();
            }
          },
        },
      });
    });
  }
  return film;
}
// Faint hero background for a YouTube film: the video's thumbnail, faded in like the video was.
function ytBackground(video) {
  const id = video.dataset?.yt;
  if (!id || !video.parentNode) return video;
  const img = document.createElement("img");
  img.className = video.className + " ytbg";
  img.alt = "";
  img.setAttribute("aria-hidden", "true");
  img.decoding = "async";
  video.replaceWith(img);
  let shown = false;
  return {
    dataset: { src: "yt" },
    classList: img.classList,
    readyState: 0,
    currentTime: 0,
    get src() {
      return shown ? "yt" : "";
    },
    set src(v) {
      if (v && !shown) {
        shown = true;
        img.src = "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg";
        img.onload = () => img.classList.add("on");
      }
    },
    play() {
      this.src = "yt";
      return Promise.resolve();
    },
    pause() {},
    addEventListener() {},
  };
}
const pilot = ytFilm($("#pilot")),
  cinema = $(".cinema"),
  filmArt = $(".art");
pilot.muted = true;
let theater = false,
  theaterBusy = false;
function loadPilot() {
  if (!pilot.src) {
    pilot.src = pilot.dataset.src;
    pilot.preload = "auto";
  }
}
function playPilot() {
  loadPilot();
  pilot.play?.()?.catch?.(() => {});
}
pilot.addEventListener("loadedmetadata", () => {
  if (pilot.videoWidth) filmArt.style.setProperty("--va", pilot.videoWidth + " / " + pilot.videoHeight);
  filmArt.classList.add("hasvideo");
});
pilot.addEventListener("playing", () => filmArt.classList.add("playing"));
new IntersectionObserver(
  ([e]) => {
    if (e.isIntersecting && (!quiet || theater)) playPilot();
    else if (!e.isIntersecting && !theater) pilot.pause?.();
  },
  { threshold: 0.25 }
).observe(cinema);
// Hero background: the same film, muted and very faint behind the hero (opacity set in CSS).
// Plays only while the hero is on screen and motion is on; configure() re-syncs it when motion changes.
const heroBg = ytBackground($(".herobg"));
let heroVisible = true;
heroBg.muted = true;
heroBg.addEventListener("playing", () => heroBg.classList.add("on"));
function syncHeroBg() {
  if (heroVisible && !quiet && !theater) {
    if (!heroBg.src) heroBg.src = heroBg.dataset.src;
    heroBg.play?.()?.catch?.(() => {});
  } else {
    heroBg.pause?.();
  }
  heroBg.classList.toggle("off", quiet);
}
new IntersectionObserver(
  ([e]) => {
    heroVisible = e.isIntersecting;
    syncHeroBg();
  },
  { threshold: 0.1 }
).observe($(".hero"));
// Keep the background on the same frame as the main film: follow its clock and correct any drift.
function followPilot() {
  if (!heroBg.src || heroBg.readyState < 1 || pilot.readyState < 1) return;
  if (Math.abs(heroBg.currentTime - pilot.currentTime) > 0.25) heroBg.currentTime = pilot.currentTime;
}
["play", "playing", "seeked", "timeupdate"].forEach((type) => pilot.addEventListener(type, followPilot));
heroBg.addEventListener("loadedmetadata", followPilot);
function setMuted(muted) {
  loadPilot();
  pilot.muted = muted;
  if (!muted) playPilot();
  $("#unmute").setAttribute("aria-pressed", !muted);
  $("#unmute").setAttribute("aria-label", muted ? "Unmute film" : "Mute film");
  $("#unmute").innerHTML = muted ? "@[volume-x]" : "@[volume-2]";
}
$("#unmute").onclick = (e) => {
  e.stopPropagation();
  setMuted(!pilot.muted);
};
// Hero "See how it works": open the film full screen with sound, from the start.
$("#watch").onclick = () => {
  loadPilot();
  if (pilot.readyState) pilot.currentTime = 0;
  setMuted(false);
  enterTheater();
};
// Theater: the film card grows smoothly from its place to fill the screen while the navigation fades away; click, the button or Esc returns it.
function enterTheater() {
  if (theater || theaterBusy) return;
  theater = theaterBusy = true;
  syncHeroBg();
  const r = cinema.getBoundingClientRect(),
    film = $("#film");
  film.style.height = film.offsetHeight + "px";
  smooth?.stop();
  root.classList.add("theater");
  const W = document.documentElement.clientWidth,
    H = innerHeight,
    d = quiet ? 0 : 0.8;
  gsap.to("header", { autoAlpha: 0, duration: d * 0.45, ease: "power2.out" });
  gsap.fromTo(
    cinema,
    { top: r.top, left: r.left, width: r.width, height: r.height, borderRadius: 20 },
    {
      top: 0,
      left: 0,
      width: W,
      height: H,
      borderRadius: 0,
      duration: d,
      ease: "power3.inOut",
      onComplete: () => {
        theaterBusy = false;
      },
    }
  );
  $("#expand").setAttribute("aria-label", "Exit full screen");
  $("#expand").innerHTML = "@[minimize-2]";
  playPilot();
}
function exitTheater() {
  if (!theater) return;
  gsap.killTweensOf(cinema);
  theaterBusy = true;
  const film = $("#film"),
    t = film.getBoundingClientRect(),
    d = quiet ? 0 : 0.7;
  gsap.to(cinema, {
    top: t.top,
    left: t.left,
    width: t.width,
    height: t.height,
    borderRadius: 24,
    duration: d,
    ease: "power3.inOut",
    onComplete() {
      root.classList.remove("theater");
      gsap.set(cinema, { clearProps: "top,left,width,height,borderRadius" });
      film.style.height = "";
      smooth?.start();
      theater = theaterBusy = false;
      syncHeroBg();
      ScrollTrigger.update();
      if (quiet) pilot.pause?.();
    },
  });
  gsap.to("header", { autoAlpha: 1, duration: d * 0.6, delay: d * 0.4, ease: "power2.out" });
  $("#expand").setAttribute("aria-label", "Play film full screen");
  $("#expand").innerHTML = "@[maximize-2]";
}
cinema.addEventListener("click", (e) => {
  if (e.target.closest("#unmute")) return;
  theater ? exitTheater() : enterTheater();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") exitTheater();
});
addEventListener("resize", () => {
  if (theater && !theaterBusy) gsap.set(cinema, { width: document.documentElement.clientWidth, height: innerHeight });
});

// Scroll choreography: masked headline words, side entrances and small data moments. Runs inside animationContext, so configure() reverts it.
// ====================================================================================================
// Scroll choreography (GSAP + ScrollTrigger): word splits and section entrances
// ====================================================================================================
function splitWords(h) {
  const original = h.innerHTML,
    label = h.textContent.replace(/\s+/g, " ").trim(),
    words = [],
    marks = [];
  const unit = (text) => {
    const m = document.createElement("span"),
      w = document.createElement("span");
    m.className = "wm";
    w.className = "wi";
    w.textContent = text;
    m.append(w);
    words.push(w);
    return m;
  };
  [...h.childNodes].forEach((n) => {
    if (n.nodeType === 3) {
      const f = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach((p) => {
        if (p) f.append(/^\s+$/.test(p) ? p : unit(p));
      });
      n.replaceWith(f);
    } else if (n.nodeType === 1 && n.tagName !== "BR") marks.push(n);
  });
  h.setAttribute("aria-label", label);
  [...h.children].forEach((c) => c.setAttribute("aria-hidden", "true"));
  return {
    words,
    marks,
    undo: () => {
      h.innerHTML = original;
      h.removeAttribute("aria-label");
    },
  };
}
function choreograph(wide, ribbon) {
  const undo = [],
    reach = wide ? 96 : 34,
    once = (trigger, start = "top 86%") => ({ trigger, start, toggleActions: "play none none none" });
  function enter(block, x = 0) {
    const h = block.querySelector("h2"),
      eyebrow = block.querySelector(".eyebrow");
    const rest = [...block.children].filter((c) => c !== h && c !== eyebrow && !c.matches(".glints,.intro"));
    const tl = gsap.timeline({ scrollTrigger: once(block), defaults: { ease: "power3.out" } });
    if (x) tl.from(block, { x, opacity: 0, duration: 1, ease: "expo.out" }, 0);
    if (eyebrow) tl.from(eyebrow, { x: -30, opacity: 0, duration: 0.6 }, 0.05);
    if (h) {
      const s = splitWords(h);
      undo.push(s.undo);
      tl.from(s.words, { yPercent: 115, rotate: 5, duration: 0.85, stagger: 0.05, ease: "expo.out" }, 0.1);
      if (s.marks.length)
        tl.fromTo(
          s.marks,
          { clipPath: "inset(-20% 100% -25% 0)" },
          { clipPath: "inset(-20% 0% -25% 0)", duration: 1, ease: "power2.inOut", clearProps: "clipPath" },
          0.3
        );
    }
    if (rest.length) tl.from(rest, { y: 24, opacity: 0, duration: 0.65, stagger: 0.08 }, 0.4);
    return tl;
  }
  const handled = new Set();
  const take = (sel, x) =>
    $$(sel).forEach((el) => {
      handled.add(el);
      enter(el, x);
    });
  take(".platform .intro,#workflow .intro,#teams .teamscreen>.intro,#care .intro");
  take(".explorer .intro");
  take("#journey .intro,#benefits .intro,#rbac .intro");
  take(
    "#remote>.reveal:first-child,#early>.reveal:first-child,#ai>.reveal:first-child,#languages>.reveal:first-child,.faq>.reveal:first-child",
    -reach * 0.6
  );
  // Visual panels glide in from the opposite side with a slight turn.
  $$("#remote .map,#early .pipeline,#ai .demo-window,.questions").forEach((el) => {
    handled.add(el);
    gsap.from(el, {
      x: reach,
      opacity: 0,
      rotateY: wide ? -9 : 0,
      transformPerspective: 1300,
      transformOrigin: "100% 50%",
      duration: 1.15,
      ease: "expo.out",
      clearProps: "transform",
      scrollTrigger: once(el),
    });
  });
  gsap.from("#remote .place,#remote .linkline,#remote .mapcap", {
    scale: 0.7,
    opacity: 0,
    duration: 0.6,
    stagger: 0.1,
    delay: 0.45,
    ease: "back.out(2)",
    scrollTrigger: once("#remote .map"),
  });
  // The family and the expert step in from opposite sides of the map.
  gsap.from("#remote .figure.villager,#remote .figure.doctor", {
    x: (i) => (i ? 60 : -60),
    opacity: 0,
    duration: 0.9,
    delay: 0.3,
    ease: "power3.out",
    scrollTrigger: once("#remote .map"),
  });
  gsap.from(".questions details", {
    x: reach * 0.5,
    opacity: 0,
    duration: 0.7,
    stagger: 0.07,
    delay: 0.2,
    ease: "power3.out",
    scrollTrigger: once(".questions"),
  });
  handled.add($(".caresteps"));
  // Finish card opens like a window.
  const fin = $(".finish");
  handled.add(fin);
  enter(fin);
  const r = getComputedStyle(fin).borderRadius;
  gsap.fromTo(
    fin,
    { clipPath: "inset(9% 7% round " + r + ")" },
    {
      clipPath: "inset(0% 0% round " + r + ")",
      ease: "none",
      scrollTrigger: { trigger: fin, start: "top 95%", end: "top 45%", scrub: 0.6 },
    }
  );
  // Workflow steps and role picker arrive in sequence.
  gsap.from(".steps .step", {
    x: wide ? -60 : 0,
    y: wide ? 0 : 24,
    opacity: 0,
    duration: 0.75,
    stagger: 0.08,
    ease: "expo.out",
    clearProps: "transform,opacity",
    scrollTrigger: once(".walk", "top 90%"),
  });
  gsap.from("#teams .roles button", {
    y: 26,
    scale: 0.86,
    opacity: 0,
    duration: 0.6,
    stagger: 0.05,
    ease: "back.out(1.8)",
    scrollTrigger: once("#teams .roles", "top 90%"),
  });
  gsap.fromTo(
    "#castCopy",
    { x: -reach * 0.6, opacity: 0 },
    {
      x: 0,
      opacity: 1,
      duration: 1,
      ease: "expo.out",
      clearProps: "transform,opacity",
      scrollTrigger: once("#teams .rolebody"),
    }
  );
  gsap.fromTo(
    "#castPlayer",
    { x: reach * 0.6, opacity: 0 },
    {
      x: 0,
      opacity: 1,
      duration: 1,
      ease: "expo.out",
      clearProps: "transform,opacity",
      scrollTrigger: once("#teams .rolebody"),
    }
  );
  gsap.fromTo(
    "#rolebody",
    { y: 40, opacity: 0 },
    {
      y: 0,
      opacity: 1,
      duration: 0.9,
      ease: "expo.out",
      clearProps: "transform,opacity",
      overwrite: true,
      scrollTrigger: once("#rolebody"),
    }
  );
  if (wide) {
    gsap.from(".floating.left button", {
      x: -140,
      opacity: 0,
      duration: 1.1,
      delay: 0.35,
      ease: "expo.out",
      scrollTrigger: once(".product", "top 75%"),
    });
    gsap.from(".floating.right button", {
      x: 140,
      opacity: 0,
      duration: 1.1,
      delay: 0.5,
      ease: "expo.out",
      scrollTrigger: once(".product", "top 75%"),
    });
  }
  // Dashboard numbers count up the first time the product preview is seen.
  let counted = false;
  ScrollTrigger.create({
    trigger: "#dash",
    start: "top 80%",
    onEnter() {
      if (counted) return;
      counted = true;
      $$("#dash .stat b").forEach((b) => {
        const m = b.textContent.trim().match(/^(₹?)([\d,]+)$/);
        if (!m) return;
        const end = +m[2].replace(/,/g, ""),
          width = m[2].length,
          o = { v: 0 };
        gsap.to(o, {
          v: end,
          duration: 1.3,
          ease: "power2.out",
          onUpdate() {
            if (b.isConnected)
              b.textContent = m[1]
                ? m[1] + Math.round(o.v).toLocaleString("en-IN")
                : String(Math.round(o.v)).padStart(width, "0");
          },
        });
      });
    },
  });
  // The feature ribbon leans with scroll speed, then settles.
  const lean = gsap.quickTo(ribbon, "skewX", { duration: 0.45, ease: "power3" }),
    settle = gsap.delayedCall(0.14, () => lean(0)).pause();
  ScrollTrigger.create({
    trigger: ".strip",
    start: "top bottom",
    end: "bottom top",
    onUpdate(s) {
      lean(gsap.utils.clamp(-7, 7, s.getVelocity() / -260));
      settle.restart(true);
    },
  });
  $$(".reveal").forEach((el) => {
    if (!handled.has(el))
      gsap.from(el, { y: 28, opacity: 0, duration: 0.75, ease: "power3.out", scrollTrigger: once(el, "top 94%") });
  });
  return () => {
    settle.kill();
    undo.forEach((f) => f());
  };
}

let ticker;
// ====================================================================================================
// configure(): (re)builds all animations; Lenis smooth scroll on desktop; theme and motion toggles
// ====================================================================================================
function configure() {
  endPlatform();
  if (quiet) platformPlay.innerHTML = "@[arrow-right] Next dashboard view";
  if (ticker) gsap.ticker.remove(ticker);
  smooth?.destroy();
  smooth = null;
  storyTrigger?.kill();
  storyTrigger = null;
  scribeTrigger = null;
  scribeAuto?.kill();
  scribeAuto = null;
  animationContext?.revert();
  showScribe(Math.max(0, scribeIndex), true);
  const animate = (desktop.matches || tallPhone.matches) && !quiet;
  root.classList.toggle("animated", animate);
  machine($("#scene"), castList[storyIndex]);
  if (document.querySelector("#cast")) cast(Number($("#cast [aria-pressed=true]").dataset.cast), true);
  root.classList.toggle("quiet", quiet);
  $("#motion").setAttribute("aria-pressed", quiet);
  $("#motion").innerHTML = quiet ? "@[play] Enable motion" : "@[pause] Pause motion";
  const ribbon = $("#ribbon");
  if (quiet) {
    ribbon.onmouseenter = ribbon.onmouseleave = ribbon.onfocusin = ribbon.onfocusout = null;
    $(".step.current").style.setProperty("--advance", 1);
  }
  if (!quiet && innerWidth > 950 && matchMedia("(pointer:fine)").matches) {
    smooth = new Lenis({ autoRaf: false, lerp: 0.105, smoothWheel: true, syncTouch: false });
    smooth.on("scroll", ScrollTrigger.update);
    ticker = (t) => smooth?.raf(t * 1000);
    gsap.ticker.add(ticker);
  }
  if (animate)
    storyTrigger = ScrollTrigger.create({
      trigger: ".track",
      start: "top 105px",
      end: "bottom bottom",
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        const p = self.progress * 6;
        const index = Math.min(5, Math.floor(p));
        showStory(index);
        $(".step.current").style.setProperty("--advance", 0.16 + 0.84 * (p - index));
      },
    });
  animationContext = gsap.context(() => {
    if (quiet) return;
    extras();
    phase2Motion();
    // AI Scribe: pinned scroll story on large screens, gentle autoplay while visible on smaller ones.
    if (desktop.matches)
      scribeTrigger = ScrollTrigger.create({
        trigger: "#ai",
        start: "center center",
        end: "+=1500",
        pin: true,
        refreshPriority: 1,
        anticipatePin: 1,
        onUpdate: (s) => {
          showScribe(Math.min(4, Math.floor(s.progress * 5)));
          $(".scsteps")?.style.setProperty("--fill", s.progress);
        },
      });
    else {
      const next = () => {
        showScribe((scribeIndex + 1) % 5);
        scribeAuto = gsap.delayedCall(3.2, next);
      };
      ScrollTrigger.create({
        trigger: "#aiExample",
        start: "top 80%",
        end: "bottom 20%",
        onToggle: (s) => {
          scribeAuto?.kill();
          if (s.isActive) scribeAuto = gsap.delayedCall(2.4, next);
        },
      });
    }
    // Family messages cycle through languages until the visitor picks one.
    let msgAuto = null;
    const cycle = () => {
      if (msg.touched) return;
      msg.lang = (msg.lang + 1) % 3;
      if (msg.lang === 0) msg.note = (msg.note + 1) % 3;
      showMsg();
      msgAuto = gsap.delayedCall(3, cycle);
    };
    ScrollTrigger.create({
      trigger: "#languages",
      start: "top 70%",
      end: "bottom 30%",
      onToggle: (s) => {
        msgAuto?.kill();
        if (s.isActive) msgAuto = gsap.delayedCall(2.2, cycle);
      },
    });
    gsap.from("#languages .phone", {
      y: 60,
      rotate: 4,
      opacity: 0,
      duration: 1.1,
      ease: "expo.out",
      scrollTrigger: { trigger: "#languages", start: "top 80%", toggleActions: "play none none none" },
    });
    gsap.from("#languages .picker button", {
      y: 16,
      opacity: 0,
      duration: 0.5,
      stagger: 0.04,
      ease: "back.out(1.8)",
      scrollTrigger: { trigger: "#languages .picker", start: "top 90%", toggleActions: "play none none none" },
    });
    if (innerWidth > 780) {
      gsap.fromTo(
        ".glass",
        { rotateX: 7, scale: 0.968 },
        {
          rotateX: 0,
          scale: 1,
          ease: "none",
          scrollTrigger: { trigger: ".product", start: "top 98%", end: "top 30%", scrub: 0.5 },
        }
      );
      gsap.to(".floating.left", { yPercent: -24, scrollTrigger: { trigger: ".product", scrub: true } });
      gsap.to(".floating.right", { yPercent: 27, scrollTrigger: { trigger: ".product", scrub: true } });
      gsap.to(".glow", {
        xPercent: 3,
        yPercent: 2,
        scale: 1.05,
        yoyo: true,
        duration: 7,
        repeat: -1,
        ease: "sine.inOut",
        scrollTrigger: { trigger: ".hero", toggleActions: "play pause resume pause" },
      });
      gsap.to(".floating .wave i", {
        scaleY: 0.28,
        stagger: { each: 0.04, from: "center", repeat: -1, yoyo: true },
        duration: 0.54,
        ease: "sine.inOut",
        scrollTrigger: { trigger: ".product", toggleActions: "play pause resume pause" },
      });
    }
    const loop = gsap.to(ribbon, {
      xPercent: -100 / 3,
      repeat: -1,
      duration: 35,
      ease: "none",
      scrollTrigger: { trigger: ".strip", toggleActions: "play pause resume pause" },
    });
    ribbon.onmouseenter = ribbon.onfocusin = () => loop.pause();
    ribbon.onmouseleave = ribbon.onfocusout = () => loop.play();
    gsap.fromTo(
      ".glints",
      { scale: 0.84 },
      { scale: 1.06, ease: "none", scrollTrigger: { trigger: ".finish", scrub: 1 } }
    );
    return choreograph(innerWidth > 780, ribbon);
  });
  ScrollTrigger.sort();
  ScrollTrigger.refresh();
  smooth?.resize();
  syncHeroBg();
}
$("#motion").onclick = () => {
  quiet = !quiet;
  configure();
  moveTo(document.documentElement.scrollHeight, true);
};
motionQuery.addEventListener("change", () => {
  quiet = motionQuery.matches;
  configure();
});
desktop.addEventListener("change", configure);
tallPhone.addEventListener("change", configure);
matchMedia("(min-width:951px)").addEventListener("change", configure);
function scrollState() {
  root.classList.toggle("scrolled", scrollY > 28);
  $("#progress").style.transform = "scaleX(" + scrollY / Math.max(1, root.scrollHeight - innerHeight) + ")";
  let active = "";
  const inPage = $$('nav a[href^="#"]');
  inPage.forEach((a) => {
    const t = $(a.hash).getBoundingClientRect();
    if (t.top <= innerHeight * 0.42 && t.bottom > innerHeight * 0.28) active = a.hash;
  });
  inPage.forEach((a) => a.classList.toggle("active", a.hash === active));
}
let ticking = false;
window.addEventListener(
  "scroll",
  () => {
    if (!ticking)
      requestAnimationFrame(() => {
        scrollState();
        ticking = false;
      });
    ticking = true;
  },
  { passive: true }
);
configure();
scrollState();
if (!quiet && scrollY < 40) {
  gsap.from(".opening>*", {
    y: 19,
    opacity: 0,
    duration: 0.68,
    stagger: 0.085,
    ease: "power3.out",
    clearProps: "opacity,transform",
  });
  gsap.from("#film", {
    opacity: 0,
    x: 40,
    duration: 1,
    delay: 0.3,
    ease: "power3.out",
    clearProps: "opacity,transform",
  });
}
document.fonts.ready.then(() => {
  ScrollTrigger.refresh();
  smooth?.resize();
});
// ====================================================================================================
// Enquiry and existing-team sign-in dialogs (portal URL lives here)
// ====================================================================================================
const access = $("#access");
access.addEventListener("close", () => smooth?.start());
function popup(html) {
  menu(false);
  $("#accessBody").innerHTML = html;
  if (!access.open) {
    smooth?.stop();
    access.showModal();
  }
  reveal($("#accessBody"));
}
$("#dismiss").onclick = () => access.close();
$("#sign").onclick = () => {
  menu(false);
  (window.top || window).location.href = CONFIG.portalUrl;
};
// "Request a demo" (header and closing section) scrolls to the footer form on either page.
function goToForm() {
  menu(false);
  // Land with the section's top just below the fixed header (the section is at least one screen tall,
  // so this is always reachable). Re-measure after the glide in case pinned sections shifted the layout.
  const target = () => {
    const header = document.querySelector("header").getBoundingClientRect().bottom;
    return scrollY + document.querySelector("#contact").getBoundingClientRect().top - header - 8;
  };
  const settle = () => {
    const y = target();
    if (Math.abs(y - scrollY) > 4) {
      if (smooth) smooth.scrollTo(y, { immediate: true, force: true });
      else scrollTo(0, y);
    }
    $("#contactForm input").focus({ preventScroll: true });
  };
  if (smooth) smooth.scrollTo(target(), { duration: quiet ? 0 : 1.2, force: true, onComplete: settle });
  else {
    scrollTo({ top: target(), behavior: quiet ? "auto" : "smooth" });
    setTimeout(settle, quiet ? 0 : 900);
  }
}
// Centres hero "Explore a sample visit" also leads to the form.
$("#sales").onclick = $("#book").onclick = $("#toForm").onclick = goToForm;
// Footer demo form: no data leaves the browser except through the visitor's own email app.
function demoMailto(form) {
  const f = new FormData(form),
    v = (k) => String(f.get(k) || "").trim();
  const body = [
    "Name: " + v("name"),
    "Email: " + v("email"),
    "Phone: " + (v("phone") || "-"),
    "I am: " + v("role"),
    "",
    v("message") || "I would like a demo of %%brand%%.",
  ].join("\n");
  return (
    "mailto:" +
    CONFIG.contactEmail +
    "?subject=" +
    encodeURIComponent("%%brand%% demo request: " + (v("name") || "website visitor")) +
    "&body=" +
    encodeURIComponent(body)
  );
}
$("#contactForm").onsubmit = (e) => {
  e.preventDefault();
  const form = e.target;
  if (!form.reportValidity?.()) return;
  const note = form.querySelector(".formnote");
  note.innerHTML =
    'Your email app should open with the request ready to send. If it does not, write to <a href="mailto:' +
    CONFIG.contactEmail +
    '">' +
    CONFIG.contactEmail +
    "</a>.";
  location.href = demoMailto(form);
};
