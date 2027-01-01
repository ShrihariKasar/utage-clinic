// Context-aware, anti-repetition help engine for KindleCare Assistant.
// Uses intent detection, fuzzy keyword matching, portal/role boosting,
// multi-turn topic memory, and view rotation so it avoids repeating the same reply.

import { ASSISTANT_TOPICS, PORTAL_QUICK_PROMPTS } from '../data/assistantKnowledge';

const STOP_WORDS = new Set([
  'the', 'is', 'a', 'an', 'of', 'to', 'in', 'on', 'for', 'and', 'or', 'can', 'i', 'me', 'my',
  'we', 'our', 'you', 'your', 'this', 'that', 'it', 'be', 'do', 'does', 'did', 'are', 'was',
  'were', 'with', 'from', 'at', 'by', 'as', 'about', 'please', 'tell', 'show', 'give', 'help',
  'need', 'want', 'find', 'use', 'make', 'get', 'go', 'see', 'know', 'here', 'there', 'pls',
  'plz', 'bro', 'sir', 'mam', 'maam', 'kindly', 'just',
]);

const SYNONYMS = {
  rx: 'prescription',
  med: 'prescription',
  meds: 'prescription',
  medicine: 'prescription',
  appt: 'appointment',
  appts: 'appointment',
  booking: 'appointment',
  consult: 'consultation',
  teleconsult: 'tele',
  video: 'tele',
  rec: 'receptionist',
  frontdesk: 'receptionist',
  doc: 'doctor',
  docs: 'doctor',
  dr: 'doctor',
  invoice: 'bill',
  receipt: 'bill',
  payment: 'pay',
  payments: 'pay',
  money: 'bill',
  amt: 'amount',
  pwd: 'password',
  pass: 'password',
  signin: 'login',
  sign: 'login',
  audit: 'logs',
  history: 'logs',
  activity: 'logs',
  export: 'csv',
  download: 'csv',
  mic: 'voice',
  microphone: 'voice',
  scribe: 'voice',
  audio: 'voice',
  transfer: 'transfer',
  handoff: 'transfer',
  reassign: 'transfer',
  upload: 'upload',
  report: 'report',
  reports: 'report',
  pdf: 'report',
  form: 'forms',
  template: 'template',
  templates: 'template',
  center: 'branch',
  centers: 'branch',
  clinic: 'branch',
  clinics: 'branch',
  mobile: 'phone',
  ios: 'iphone',
  android: 'phone',
  consent: 'dpdp',
  privacy: 'dpdp',
  minor: 'dpdp',
  guardian: 'dpdp',
  bera: 'bera',
  oae: 'oae',
  rmti: 'rmti',
  bmt: 'bmt',
  speech: 'st',
  occupational: 'ot',
  physio: 'pt',
  physiotherapy: 'pt',
  behaviour: 'bmt',
  behavior: 'bmt',
  uhid: 'uhid',
  code: 'uhid',
  id: 'uhid',
};

const GREETING_RE = /^(hi|hello|hey|namaste|good morning|good afternoon|good evening|hii|helo|yo)\b[!. ]*$/i;
const THANKS_RE = /\b(thank|thanks|thx|tq|awesome|great|got it|understood|ok thanks|nice|perfect|cool)\b/i;
const MORE_RE = /^(more|next|explain more|tell me more|details|tip|tips|example|else|continue|go on|how else|anything else|another)\b/i;
const CLEAR_RE = /^(clear|reset|start over|new chat)\b/i;

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9&\-\s]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length > 0 && !STOP_WORDS.has(w))
    .map((w) => SYNONYMS[w] || w);
}

function detectIntent(raw) {
  const q = raw.toLowerCase();
  if (/\b(where|location|locate|which tab|which icon|which menu|which page|path|find)\b/.test(q)) {
    return 'location';
  }
  if (/\b(how|step|steps|process|workflow|create|add|edit|delete|assign|transfer|send|upload|print|download|export|collect|reset|enable|toggle)\b/.test(q)) {
    return 'steps';
  }
  if (/\b(what is|what does|meaning|mean|define|explain|difference|stand for|full form|word)\b/.test(q)) {
    return 'overview';
  }
  if (/\b(not working|not showing|missing|empty|broken|error|issue|problem|fix|cannot|cant|wrong|tip|troubleshoot|why)\b/.test(q)) {
    return 'tip';
  }
  return 'full';
}

function scoreTopic(topic, rawLower, tokens, intent, portalKey, role) {
  let score = 0;

  // Role & portal relevance boost
  if (topic.roles.includes('all')) score += 0.5;
  else if (topic.roles.includes(role)) score += 3.5;

  // Intent boost: glossary questions ("what is BERA", "meaning of status") should favor Glossary entries
  if (intent === 'overview' && topic.category.startsWith('Glossary')) score += 6;

  // Portal-specific micro-boosts for natural disambiguation
  if (portalKey === 'eeg') {
    if (topic.id.startsWith('eeg_')) score += 6;
    if (topic.id.startsWith('visit_pad_')) score -= 5;
  }
  if (portalKey === 'receptionist') {
    if (['reception_portal', 'billing_workflow', 'consolidated_bill'].includes(topic.id)) score += 4;
    if (topic.id.startsWith('visit_pad_')) score -= 5;
  }
  if (portalKey === 'super_admin' && ['activity_logs', 'center_selector', 'assign_fields', 'settings_hub'].includes(topic.id)) score += 2.5;
  if (portalKey === 'login' && ['sign_in', 'roles_overview', 'dpdp_consent'].includes(topic.id)) score += 2.5;

  const titleLower = topic.title.toLowerCase();
  const hayLower = `${titleLower} ${topic.summary.toLowerCase()} ${topic.location.toLowerCase()} ${topic.steps.join(' ').toLowerCase()}`;

  // Exact keyword phrase match (strongest signal)
  for (const kw of topic.keywords) {
    const kwL = kw.toLowerCase();
    if (kwL.length >= 2 && rawLower.includes(kwL)) {
      score += kwL.includes(' ') ? 9 : 6;
    }
    const kwNorm = SYNONYMS[kwL] || kwL;
    for (const tok of tokens) {
      if (tok === kwNorm) score += 5.5;
      else if (tok.length >= 3 && kwNorm.length >= 3 && (kwNorm.startsWith(tok) || tok.startsWith(kwNorm))) {
        score += 3;
      }
    }
  }

  // Title & body token overlap
  for (const tok of tokens) {
    if (tok.length < 2) continue;
    if (titleLower.includes(tok)) score += 3.5;
    else if (hayLower.includes(tok)) score += 1.2;
  }

  return score;
}

function getTopicById(id) {
  return ASSISTANT_TOPICS.find((t) => t.id === id) || null;
}

function pickUnusedVariant(topicId, preferred, usedMap) {
  const used = usedMap[topicId] || [];
  const order = [preferred, 'full', 'steps', 'location', 'tip', 'overview'].filter(
    (v, idx, arr) => arr.indexOf(v) === idx
  );
  const next = order.find((v) => !used.includes(v));
  return next || 'related';
}

function buildStructuredAnswer(topic, variant, portalKey) {
  const relatedTopics = (topic.related || [])
    .map(getTopicById)
    .filter(Boolean)
    .slice(0, 3);

  const followUps = relatedTopics.map((r) => r.title);

  if (variant === 'location') {
    return {
      title: topic.title,
      sections: [
        { label: 'Where to find', text: topic.location },
        { label: 'Purpose', text: topic.summary },
      ],
      steps: [],
      note: topic.tip,
      followUps: [`How to use ${topic.title}`, ...followUps].slice(0, 3),
    };
  }

  if (variant === 'steps') {
    return {
      title: `${topic.title} — Steps`,
      sections: [{ label: 'Location', text: topic.location }],
      steps: topic.steps,
      note: topic.tip,
      followUps: followUps.length ? followUps : (PORTAL_QUICK_PROMPTS[portalKey] || []).slice(0, 3),
    };
  }

  if (variant === 'tip') {
    return {
      title: `${topic.title} — Helpful Notes`,
      sections: [
        { label: 'Check first', text: topic.tip },
        { label: 'Where it lives', text: topic.location },
      ],
      steps: topic.steps.slice(0, 3),
      note: 'If it still looks off, try Refresh or confirm the selected center and role permissions.',
      followUps: followUps.length ? followUps : (PORTAL_QUICK_PROMPTS[portalKey] || []).slice(0, 3),
    };
  }

  if (variant === 'overview') {
    return {
      title: topic.title,
      sections: [
        { label: 'Meaning', text: topic.summary },
        { label: 'Found at', text: topic.location },
      ],
      steps: [],
      note: topic.steps[0] || topic.tip,
      followUps: [`Steps for ${topic.title}`, ...followUps].slice(0, 3),
    };
  }

  if (variant === 'related') {
    const alt = relatedTopics[0];
    if (alt) {
      return {
        title: `Related: ${alt.title}`,
        sections: [
          { label: 'Why it connects', text: `You already covered ${topic.title}. Here is the connected workflow most teams use next.` },
          { label: 'Where to find', text: alt.location },
          { label: 'Summary', text: alt.summary },
        ],
        steps: alt.steps.slice(0, 4),
        note: alt.tip,
        followUps: relatedTopics.slice(1).map((r) => r.title),
      };
    }
    return {
      title: `${topic.title} — Quick Recap`,
      sections: [{ label: 'Summary', text: topic.tip }],
      steps: [],
      note: 'Ask about another tab, button, term, or workflow for fresh guidance.',
      followUps: (PORTAL_QUICK_PROMPTS[portalKey] || []).slice(0, 3),
    };
  }

  // 'full'
  return {
    title: topic.title,
    sections: [
      { label: 'Overview', text: topic.summary },
      { label: 'Where to find', text: topic.location },
    ],
    steps: topic.steps,
    note: topic.tip,
    followUps: followUps.length ? followUps : (PORTAL_QUICK_PROMPTS[portalKey] || []).slice(0, 3),
  };
}

const GREETING_VARIANTS = [
  'Ready to help. Ask about any tab, button, clinical word, or workflow on this screen.',
  'I am here to guide you through KindleCare. Try asking where a feature is or what a term means.',
  'Ask anything about your current workspace, billing, Visit Pad, EEG lab, forms, or activity logs.',
];

const THANKS_VARIANTS = [
  'Glad that helped. Ask whenever you need to locate another option or check a term.',
  'Anytime. Let me know if you want the next step in the workflow.',
  'Happy to help. I stay right here whenever you need quick guidance.',
];

const FALLBACK_VARIANTS = [
  'I could not match that exact wording. Try naming the tab, button, or abbreviation you are looking for (for example: EEG transfer, Hide Data, UHID, or Consolidated Bill).',
  'Let me point you accurately. Mention whether you are asking where something is, how to do a task, or what a term means.',
  'Not quite sure which section you mean yet. Pick one of the shortcuts below or type the exact label you see on screen.',
];

export function generateAssistantReply({
  query,
  portalKey = 'login',
  role = 'guest',
  memory = { lastTopicId: null, usedMap: {}, greetIdx: 0, thanksIdx: 0, fallbackIdx: 0 },
}) {
  const raw = String(query || '').trim();
  const rawLower = raw.toLowerCase();
  const nextMemory = {
    ...memory,
    usedMap: { ...(memory.usedMap || {}) },
  };
  const quick = PORTAL_QUICK_PROMPTS[portalKey] || PORTAL_QUICK_PROMPTS.login;

  if (CLEAR_RE.test(rawLower)) {
    return {
      reset: true,
      memory: { lastTopicId: null, usedMap: {}, greetIdx: 0, thanksIdx: 0, fallbackIdx: 0 },
      reply: null,
    };
  }

  if (GREETING_RE.test(rawLower)) {
    const idx = nextMemory.greetIdx % GREETING_VARIANTS.length;
    nextMemory.greetIdx = idx + 1;
    return {
      memory: nextMemory,
      reply: {
        title: 'KindleCare Guide',
        sections: [{ label: '', text: GREETING_VARIANTS[idx] }],
        steps: [],
        note: '',
        followUps: quick.slice(0, 3),
      },
    };
  }

  if (THANKS_RE.test(rawLower) && raw.split(/\s+/).length <= 5) {
    const idx = nextMemory.thanksIdx % THANKS_VARIANTS.length;
    nextMemory.thanksIdx = idx + 1;
    return {
      memory: nextMemory,
      reply: {
        title: '',
        sections: [{ label: '', text: THANKS_VARIANTS[idx] }],
        steps: [],
        note: '',
        followUps: quick.slice(0, 2),
      },
    };
  }

  // Follow-up about previous topic ("more", "next", "tip", "example")
  if (MORE_RE.test(rawLower) && nextMemory.lastTopicId) {
    const prevTopic = getTopicById(nextMemory.lastTopicId);
    if (prevTopic) {
      const variant = pickUnusedVariant(prevTopic.id, 'tip', nextMemory.usedMap);
      nextMemory.usedMap[prevTopic.id] = [...(nextMemory.usedMap[prevTopic.id] || []), variant];
      return {
        memory: nextMemory,
        reply: buildStructuredAnswer(prevTopic, variant, portalKey),
      };
    }
  }

  const tokens = tokenize(raw);
  const intent = detectIntent(raw);

  // Also check direct abbreviation lookup (e.g. "what is BERA", "ST", "OT")
  const scored = ASSISTANT_TOPICS.map((topic) => ({
    topic,
    score: scoreTopic(topic, rawLower, tokens, intent, portalKey, role),
  }))
    .filter((entry) => entry.score >= 3.5)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    const idx = nextMemory.fallbackIdx % FALLBACK_VARIANTS.length;
    nextMemory.fallbackIdx = idx + 1;
    return {
      memory: nextMemory,
      reply: {
        title: 'Need a quick hint?',
        sections: [{ label: '', text: FALLBACK_VARIANTS[idx] }],
        steps: [],
        note: '',
        followUps: quick.slice(0, 4),
      },
    };
  }

  // Avoid repeating exact same topic+variant if a close second exists
  const top = scored[0].topic;
  const variant = pickUnusedVariant(top.id, intent, nextMemory.usedMap);
  nextMemory.lastTopicId = top.id;
  nextMemory.usedMap[top.id] = [...(nextMemory.usedMap[top.id] || []), variant];

  const reply = buildStructuredAnswer(top, variant, portalKey);

  // Surface a helpful "Also related" chip if there's a strong runner-up
  if (scored.length > 1 && scored[1].score >= scored[0].score * 0.55) {
    const runner = scored[1].topic.title;
    if (!reply.followUps.includes(runner)) {
      reply.followUps = [runner, ...reply.followUps].slice(0, 3);
    }
  }

  return {
    memory: nextMemory,
    reply,
  };
}

export function getPortalDisplayMeta(portalKey) {
  const map = {
    login: { label: 'Sign-In Help', greeting: 'Ask about signing in, roles, or DPDP consent.' },
    select_clinic: { label: 'Branch Picker Help', greeting: 'Ask how to select your clinic center.' },
    super_admin: { label: 'Super Admin Guide', greeting: 'Ask about ALL centers, settings, forms, or activity logs.' },
    center_admin: { label: 'Center Admin Guide', greeting: 'Ask about doctors, receptionists, Hide Data, or queues.' },
    doctor: { label: 'Doctor Guide', greeting: 'Ask about Visit Pad, Rx, forms, EEG orders, or AI Scribe.' },
    therapist: { label: 'Therapist Guide', greeting: 'Ask about Therapy Sessions, Assessments, or Visit Pad forms.' },
    receptionist: { label: 'Reception Guide', greeting: 'Ask about patient entry, billing, payments, or all-bills print.' },
    eeg: { label: 'EEG Lab Guide', greeting: 'Ask about EEG orders, transfers, or report uploads.' },
  };
  return map[portalKey] || map.login;
}
