// Job-description matcher: finds known skills/keywords in a JD and checks the resume for them.
// Works fully offline; Gemini (optional) can supply a smarter keyword list that is verified here.

// "Canonical|alias|alias". Matching is case-insensitive with word boundaries (C++, C#, .NET safe).
const RAW = `JavaScript|js|ecmascript;TypeScript;Python;Java;C++|cpp;C#|csharp|c sharp;Golang;Rust;Kotlin;Swift;Ruby;PHP;Scala;SQL;NoSQL;Bash|shell scripting;HTML;CSS;Sass;
React|react.js|reactjs;Redux;Next.js|nextjs;Vue.js|vue|vuejs;Angular|angularjs;Svelte;Tailwind CSS|tailwind;Webpack;Vite;jQuery;React Native;Flutter;Android;iOS;GraphQL;REST API|restful|rest apis|rest api's;WebSockets|websocket;
Node.js|node|nodejs;Express.js|express|expressjs;Django;Flask;FastAPI;Spring Boot|springboot;Spring;.NET|dotnet;Laravel;gRPC;Microservices|microservice;
PostgreSQL|postgres;MySQL;MongoDB|mongo;Redis;Elasticsearch;Cassandra;DynamoDB;SQLite;Kafka;RabbitMQ;
AWS|amazon web services;Azure;GCP|google cloud;Docker;Kubernetes|k8s;Terraform;CI/CD|cicd|ci cd|continuous integration;Jenkins;GitHub Actions;Git;Linux;Nginx;Prometheus;Grafana;Datadog;
Machine Learning|ml;Deep Learning;NLP|natural language processing;LLM|llms|large language models;RAG|retrieval-augmented generation|retrieval augmented generation;PyTorch;TensorFlow;scikit-learn|sklearn;Pandas;NumPy;Spark;Hadoop;Airflow;Computer Vision;Generative AI|genai;AI|artificial intelligence;
Jest;Cypress;Selenium;Pytest;JUnit;Unit Testing|unit tests|unit test;TDD|test-driven development;
Data Structures;Algorithms;System Design;OOP|object-oriented|object oriented;Design Patterns;Agile;Scrum;Code Review|code reviews;Open Source|open-source;API Design;Distributed Systems;Scalability|scalable;Performance Optimization|performance tuning;Authentication|oauth|jwt;`;

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const boundary = (alias) => `(?<![a-z0-9+#.])${esc(alias)}(?![a-z0-9+#])`;

/** canonical name -> RegExp (case-insensitive) */
const DICT = new Map();
const ALIAS_TO_CANON = new Map();
RAW.split(';').map((s) => s.trim()).filter(Boolean).forEach((entry) => {
  const [canon, ...aliases] = entry.split('|').map((s) => s.trim());
  const all = [canon, ...aliases];
  DICT.set(canon, new RegExp(all.map((a) => boundary(a.toLowerCase())).join('|'), 'gi'));
  all.forEach((a) => ALIAS_TO_CANON.set(a.toLowerCase(), canon));
});
// Single letters / ambiguous words need case-sensitive, context-aware patterns.
DICT.set('Go', /(?<![A-Za-z0-9])Go(?![A-Za-z0-9+#])(?!\s+(?:to|with|beyond|above|the|through|for|live|ahead|back|into|further|and\s+see))|\bgolang\b/g);
DICT.set('C', /(?<![A-Za-z0-9+#.])C(?=[,;/)\s]|$)(?!\+|#)/g);
ALIAS_TO_CANON.set('go', 'Go');
ALIAS_TO_CANON.set('golang', 'Go');
DICT.delete('Golang');

const count = (rx, text) => (text.match(rx) || []).length;

function regexFor(name) {
  const canon = ALIAS_TO_CANON.get(name.toLowerCase().trim()) || (DICT.has(name) ? name : null);
  if (canon) return { canon, rx: DICT.get(canon) };
  const n = name.trim();
  if (!n) return null;
  return { canon: n, rx: new RegExp(boundary(n.toLowerCase()), 'gi') };
}

/** Known terms found in a job description, with how often each appears. */
export function extractTerms(jd) {
  const out = [];
  DICT.forEach((rx, name) => {
    const n = count(rx, jd);
    if (n > 0) out.push({ name, freq: n, importance: n >= 3 ? 'required' : 'preferred' });
  });
  return out.sort((a, b) => b.freq - a.freq);
}

/** Split resume text into the skills section vs. everything else (experience, projects, …). */
export function resumeText(data) {
  const skills = [];
  const rest = [data.profile.name];
  data.sections.filter((s) => s.visible).forEach((s) => {
    rest.push(s.title);
    s.items.forEach((i) => {
      if (s.type === 'skills') { skills.push(`${i.label} ${i.value}`); return; }
      Object.entries(i).forEach(([k, v]) => { if (typeof v === 'string' && k !== 'id') rest.push(v); });
      (i.bullets || []).forEach((b) => rest.push(b.text));
    });
  });
  return { skills: skills.join('\n').replace(/\*\*/g, ''), rest: rest.join('\n').replace(/\*\*/g, '') };
}

/** Plain-text rendering of the resume (used in AI prompts). */
export function resumeToPlainText(data) {
  const L = [`${data.profile.name}`];
  data.sections.filter((s) => s.visible).forEach((s) => {
    L.push('', s.title.toUpperCase());
    s.items.forEach((i) => {
      if (s.type === 'skills') L.push(`${i.label}: ${i.value}`);
      else if (s.type === 'list') L.push(`- ${i.text}${i.date ? ` (${i.date})` : ''}`);
      else {
        L.push([i.org || i.school || i.name, i.role || i.degree, i.date, i.tech && `[${i.tech}]`].filter(Boolean).join(' | '));
        (i.bullets || []).forEach((b) => b.text && L.push(`- ${b.text}`));
      }
    });
  });
  return L.join('\n').replace(/\*\*/g, '');
}

/**
 * terms: [{ name, freq?, importance? }]. status per term:
 *   strong      – appears in experience/projects/etc. (evidence)
 *   skills-only – only in the Skills list
 *   missing     – not found
 */
export function analyze(data, terms) {
  const { skills, rest } = resumeText(data);
  let got = 0, total = 0;
  const rows = terms.map((t) => {
    const m = regexFor(t.name);
    if (!m) return null;
    const inRest = count(m.rx, rest) > 0;
    const inSkills = count(m.rx, skills) > 0;
    const status = inRest ? 'strong' : inSkills ? 'skills-only' : 'missing';
    const w = (t.importance === 'required' ? 1.5 : 1) * (1 + Math.min((t.freq || 1) - 1, 2) * 0.25);
    total += w;
    got += w * (status === 'strong' ? 1 : status === 'skills-only' ? 0.8 : 0);
    return { ...t, status };
  }).filter(Boolean);
  return { score: total ? Math.round((got / total) * 100) : 0, rows };
}
