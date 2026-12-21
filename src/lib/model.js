// Data model shared by the editor and the resume renderer.
// Generalised from the two reference resumes:
//   - header: name + phone / email / location / any number of links
//   - ordered, user-sortable sections, each of a "type" that decides its fields
//   - items inside a section are sortable; bullets inside an item are sortable
//   - bullet text supports **bold** (Resume_1 relies on bold keywords)

export const uid = () => Math.random().toString(36).slice(2, 10);

export const SECTION_TYPES = {
  education: {
    label: 'Education',
    defaultTitle: 'Education',
    itemLabel: 'school',
    fields: [
      { key: 'school', label: 'Institution', placeholder: 'Indian Institute of Technology Bhilai' },
      { key: 'date', label: 'Dates', placeholder: '2022 - 2026' },
      { key: 'degree', label: 'Degree', placeholder: 'Bachelor of Technology in Computer Science' },
      { key: 'score', label: 'CGPA / Grade', placeholder: 'CGPA: 8.48/10' },
      { key: 'location', label: 'Location', placeholder: 'Georgetown, TX' },
    ],
    summary: (i) => i.school || 'New education',
  },
  experience: {
    label: 'Experience',
    defaultTitle: 'Experience',
    hasBullets: true,
    fields: [
      { key: 'role', label: 'Role / Title', placeholder: 'Software Engineer' },
      { key: 'org', label: 'Company / Organisation', placeholder: 'Company name' },
      { key: 'date', label: 'Dates', placeholder: "Jun'25 – Present" },
      { key: 'location', label: 'Location', placeholder: 'Remote' },
      { key: 'tech', label: 'Tech stack (optional)', placeholder: 'React, Redux, Python', wide: true },
    ],
    summary: (i) => [i.role, i.org].filter(Boolean).join(' · ') || 'New experience',
  },
  projects: {
    label: 'Projects',
    defaultTitle: 'Projects',
    hasBullets: true,
    hasLinks: true,
    fields: [
      { key: 'name', label: 'Project name', placeholder: 'My Project' },
      { key: 'date', label: 'Dates (optional)', placeholder: 'June 2020 – Present' },
      { key: 'tech', label: 'Tech stack', placeholder: 'React, Node.js, MongoDB', wide: true },
    ],
    summary: (i) => i.name || 'New project',
  },
  skills: {
    label: 'Skills',
    defaultTitle: 'Skills',
    fields: [
      { key: 'label', label: 'Category', placeholder: 'Languages' },
      { key: 'value', label: 'Skills (comma separated)', placeholder: 'Java, Python, C++', wide: true },
    ],
    summary: (i) => i.label || 'New category',
  },
  list: {
    label: 'Bullet list',
    defaultTitle: 'Awards and Achievements',
    fields: [
      { key: 'text', label: 'Text (use **bold** for emphasis)', placeholder: '**Lead** @Club, Community', wide: true, multiline: true },
      { key: 'date', label: 'Date (optional, right aligned)', placeholder: 'Sep 2024 - Present' },
    ],
    summary: (i) => (i.text || 'New entry').replace(/\*\*/g, '').slice(0, 60),
  },
};

export const newItem = (type) => {
  const base = { id: uid() };
  switch (type) {
    case 'education': return { ...base, school: '', date: '', degree: '', score: '', location: '' };
    case 'experience': return { ...base, role: '', org: '', date: '', location: '', tech: '', bullets: [newBullet()] };
    case 'projects': return { ...base, name: '', date: '', tech: '', links: [], bullets: [newBullet()] };
    case 'skills': return { ...base, label: '', value: '' };
    default: return { ...base, text: '', date: '' };
  }
};

export const newBullet = (text = '') => ({ id: uid(), text });
export const newLink = (label = '', url = '') => ({ id: uid(), label, url });

export const newSection = (type, title) => ({
  id: uid(),
  type,
  title: title ?? SECTION_TYPES[type].defaultTitle,
  visible: true,
  items: [newItem(type)],
});

export const defaultSettings = () => ({
  pageSize: 'letter',
  fontSize: 9.75,
  margin: 0.35,
  lineSpacing: 0.97,
  sectionGap: 0.9,
  linkText: 'url', // 'url' = print the full URL (ATS can read it) | 'label' = print the label only
});

// ---------------------------------------------------------------- default content

const B = (text) => newBullet(text);
const sec = (type, title, items) => ({ id: uid(), type, title, visible: true, items: items.map((i) => ({ id: uid(), ...i })) });

export function starterResume() {
  return {
    profile: {
      name: 'Your Name',
      phone: '+00 0000000000',
      email: 'you@example.com',
      location: 'City, Country',
      links: [
        newLink('LinkedIn', 'https://linkedin.com/in/your-handle'),
        newLink('GitHub', 'https://github.com/your-handle'),
      ],
    },
    sections: [
      sec('education', 'Education', [
        { school: 'University Name', date: '2022 - 2026', degree: 'Bachelor of Technology in Computer Science & Engineering', score: 'CGPA: 0.00/10', location: '' },
      ]),
      sec('experience', 'Work Experience', [
        { role: 'Software Engineer', org: 'Company Name', date: "Jun'26 – Present", location: '', tech: 'React, Node.js, PostgreSQL', bullets: [
          B('Led development of **a customer-facing feature**, delivering it **2 weeks ahead of schedule** for **10,000+ users**.'),
          B('Reduced **page load time by 40%** by introducing **caching** and **code splitting**.'),
        ] },
        { role: 'Software Engineering Intern', org: 'Company Name', date: "Jun'25 – Aug'25", location: '', tech: 'Python, Docker, Git', bullets: [
          B('Built **an internal tool** that automated **a manual workflow**, saving the team **5+ hours per week**.'),
          B('Wrote **unit and integration tests**, raising coverage from **55% to 85%**.'),
        ] },
      ]),
      sec('projects', 'Projects', [
        { name: 'Project Name', date: '', tech: 'React, Express, MongoDB', links: [newLink('GitHub', 'https://github.com/your-handle/project')], bullets: [
          B('Built **a full-stack web application** that lets users **do something useful**, with **authentication** and a **REST API**.'),
          B('Deployed with **Docker** and **CI/CD**, serving **500+ monthly users**.'),
        ] },
      ]),
      sec('skills', 'Skills', [
        { label: 'Programming Languages', value: 'Python, Java, JavaScript, C++, SQL' },
        { label: 'Frameworks & Libraries', value: 'React.js, Node.js, Express.js, Redux' },
        { label: 'Databases', value: 'PostgreSQL, MySQL, MongoDB' },
        { label: 'Tools & Platforms', value: 'Git, GitHub, Docker, Linux, VS Code' },
      ]),
      sec('list', 'Awards and Achievements', [
        { text: 'Ranked **top 5%** in **a national coding contest** among **10,000+ participants**.', date: '' },
        { text: 'Received **an academic excellence award** for the highest CGPA in the batch.', date: '' },
      ]),
      sec('list', 'Positions of Responsibility', [
        { text: '**Lead** @Club Name, Technical Community of the University', date: 'Sep 2024 - Present' },
      ]),
    ],
    settings: defaultSettings(),
  };
}

// Current content: Hemanth's resume (placeholder profile URLs must be replaced with real ones).
export function defaultResume() {
  return {
    profile: {
      name: 'Puneti Hemanth Kumar Reddy',
      phone: '+91 9398481212',
      email: 'punetihemanth@iitbhilai.ac.in',
      location: '',
      links: [
        newLink('LinkedIn', 'https://linkedin.com/in/your-handle'),
        newLink('GitHub', 'https://github.com/your-handle'),
        newLink('LeetCode', 'https://leetcode.com/your-handle'),
      ],
    },
    sections: [
      sec('education', 'Education', [
        { school: 'Indian Institute of Technology Bhilai', date: '2022 - 2026', degree: 'Bachelor of Technology in Computer Science & Engineering', score: 'CGPA: 8.48/10', location: '' },
      ]),
      sec('experience', 'Work Experience', [
        { role: 'Software Engineer', org: 'Ocrolus', date: "Jun'26 – Present", location: '', tech: 'React, Redux, Python, gRPC', bullets: [
          B('Leading frontend development of **Detect (document-fraud detection)**, building the React **tamper-evidence overlay pipeline** and transforming ML bounding boxes from **PDF point space to pixel space**.'),
          B('Reduced **false-positive fraud signals** by standardizing **authenticity thresholds** and extending the **Python-based gRPC service** with **indicator-level filtering**.'),
        ] },
        { role: 'Software Engineering Intern', org: 'Ocrolus', date: "Aug'25 – Jun'26", location: '', tech: 'React, TanStack Query, Java, Prometheus, Grafana, Claude Code', bullets: [
          B('Built a **Forms Management Service** replacing manual **Retool + SQL onboarding**, reducing client onboarding effort by **5+ hours** per workflow.'),
          B('Developed **Nights Watch**, a **React dashboard** for debugging **Flowable workflows** through **DLQ inspection** and **recursive process-tree traversal**.'),
          B('Swapped a planned **DLQ-history table** for a **Prometheus counter** tagged **activity × org × exception**, sizing cardinality at **250K series**.'),
        ] },
        { role: 'Associate Software Development Intern', org: 'Publicis Sapient', date: "May'25 – Jun'25", location: '', tech: 'SFCC, Gemini, Git Hooks', bullets: [
          B('Implemented **natural-language order search** using **Gemini LLM**, generating **queries** for simplified product lookups.'),
          B('Developed a **preview tool** in **PWA headless architecture** for **real-time storefront testing**.'),
          B('Integrated **ESLint** with **Husky hooks** to enforce **backend code quality** and prevent potential code issues.'),
        ] },
      ]),
      sec('projects', 'Projects', [
        { name: 'Avanti Fellows Quizzing Engine', date: '', tech: 'Vue.js, Python, MongoDB', links: [newLink('Substack', 'https://example.com'), newLink('GitHub', 'https://github.com/')], bullets: [
          B('Improved **question shuffling** feature end-to-end (planning, development, testing, docs) to reduce copying.'),
          B('Added **copy-paste restrictions** and optimized **splash screen data** for smoother usability.'),
          B('Contributed **5 merged PRs** to this open-source test prep platform serving over **90,000+ students**.'),
        ] },
        { name: 'Stock-Grok', date: '', tech: 'React Native, Zustand, AsyncStorage, Alpha Vantage API', links: [newLink('GitHub', 'https://github.com/')], bullets: [
          B('Built a **real-time stock tracker** with modular design, tab/stack navigation, theming, and charts.'),
          B('Added **time-based caching** (daily, weekly, monthly) to cut latency and meet API rate limits.'),
          B('Used **Zustand + AsyncStorage state system** with domain-specific stores for **persisted and type-safe state**.'),
        ] },
      ]),
      sec('skills', 'Skills', [
        { label: 'Programming Languages', value: 'Python, Java, Go, JavaScript, C++, C, SQL' },
        { label: 'Frameworks & Libraries', value: 'React.js, React Native, Redux, TanStack Query, Vue.js, Zustand, AsyncStorage, Node.js, Express.js, gRPC, Jest, Cypress' },
        { label: 'Databases', value: 'PostgreSQL, MySQL, MongoDB' },
        { label: 'Tools & Platforms', value: 'Prometheus, Grafana, Docker, Kubernetes (k8s), Git, GitHub, Git Hooks (Husky, ESLint), SFCC, VS Code, Claude Code' },
        { label: 'AI/ML Techniques', value: 'Retrieval-Augmented Generation (RAG), Fine-tuning, LLM integration (Gemini)' },
      ]),
      sec('list', 'Awards and Achievements', [
        { text: 'Delivered **8+ contributions** to open-source platforms such as **Signoz**, **Avanti Fellows** and **AMRIT** by PSMRI.', date: '' },
        { text: 'Pupil @Codeforces, achieved **Global Rank 298** in Codechef Starters 117 & solved 400+ questions.', date: '' },
        { text: 'Received **GeetAmal Ghosh-Roy Award** for academic excellence among 200+ students at IIT Bhilai.', date: '' },
      ]),
      sec('list', 'Positions of Responsibility', [
        { text: '**Lead** @FoSS Club IIT Bhilai, Open Source Community under FOSS United India', date: 'Sep 2024 - Present' },
        { text: '**Campus Leader** @C4GT, Open Source Community for Digital Public Goods', date: 'Sep 2023 - May 2024' },
        { text: "**Coordinator** @FoSS Overflow'24, Annual Open Source Development Program, IIT Bhilai", date: 'Dec 2023 - Feb 2024' },
      ]),
    ],
    settings: defaultSettings(),
  };
}
