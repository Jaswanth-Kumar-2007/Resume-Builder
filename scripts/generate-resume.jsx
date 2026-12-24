// Generates a PDF with the app's own renderer (src/pdf/PdfResume.jsx) and data model (src/lib/model.js),
// so the output matches the Resume Builder format exactly. No app source is edited.
//   node scripts/run.mjs   (bundles this file with rolldown, then runs it)
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { pdf } from '@react-pdf/renderer';
import { PdfResume, registerFonts } from '../src/pdf/PdfResume.jsx';
import { newLink, defaultSettings, uid } from '../src/lib/model.js';
import { sanitizeResume } from '../src/lib/sanitize.js';

const root = path.resolve(process.argv[2] || '.');
const require = createRequire(path.join(root, 'package.json'));
const font = (n) => require.resolve(`@fontsource/cmu-serif/files/cmu-serif-latin-${n}.woff`);
registerFonts({ regular: font('500-normal'), italic: font('500-italic'), bold: font('700-normal'), boldItalic: font('700-italic') });

const B = (text) => ({ id: uid(), text });
const sec = (type, title, items) => ({ id: uid(), type, title, visible: true, items: items.map((i) => ({ id: uid(), ...i })) });

const data = {
  profile: {
    name: 'Jaswanth Kumar Kamireddi',
    phone: '',
    email: 'jaswanthkumarkamireddi@gmail.com',
    location: 'Visakhapatnam, India',
    links: [
      newLink('LinkedIn', 'https://www.linkedin.com/in/jaswanth-kumar-kamireddi-86ba09373/'),
      newLink('GitHub', 'https://github.com/Jaswanth-Kumar-2007'),
    ],
  },
  sections: [
    sec('list', 'Summary', [
      { text: 'B.Tech student in Data Science & Artificial Intelligence at IIT Bhilai, building **full-stack** and **AI-powered applications** with React, TypeScript, Python and **LangGraph**. Open-source contributor with **40+ merged pull requests** across multiple repositories.', date: '' },
    ]),
    sec('education', 'Education', [
      { school: 'Indian Institute of Technology Bhilai', date: '2025 - 2029', degree: 'Bachelor of Technology in Data Science & Artificial Intelligence', score: '', location: '' },
    ]),
    sec('experience', 'Experience', [
      { role: 'Open Source Maintainer', org: 'OpenLake, IIT Bhilai', date: '', location: '', tech: 'TypeScript, Next.js, Firebase, Gemini API', bullets: [
        B('Maintain **CanonForces**, a Codeforces companion platform featuring an integrated IDE and real-time 1v1 DSA battles; contributed **15 commits**.'),
        B('Fixed **weekly leaderboard** solve counting, routed the header to the **user dashboard**, made the landing page **mobile-responsive**, added login/signup **back navigation**, and upgraded the **Gemini model** used for quiz generation.'),
        B('Created **OpenSource-Hunt**, a challenge repo where newcomers fix seeded bugs to learn the **issue-to-pull-request workflow** (**11 stars**).'),
      ] },
      { role: 'AI/ML Mentee (Agentic AI) and Web Development Mentor', org: 'DevLabs 2.0, OpenLake IIT Bhilai', date: '2026', location: '', tech: 'Python, LangGraph, RAG, Pydantic, HTML, CSS, JavaScript, React', bullets: [
        B('**AI/ML Mentee:** built **LangGraph** agents over a six-week track: a research assistant with **conversational memory** and **human-in-the-loop approval**, and a **multi-agent** system with an LLM **supervisor** routing between researcher, reviewer and writer agents.'),
        B('**AI/ML Mentee:** built a **RAG** pipeline over the course-of-study PDF; capstone: **Guarded Domain Agent**.'),
        B('**Web Development Mentor:** Mentored peers in **web development fundamentals** (HTML, CSS, JavaScript and React) and the **Git/GitHub pull-request workflow**.'),
      ] },
      { role: 'Hosting Team Member', org: 'MLH Hack Day', date: '2026', location: '', tech: '', bullets: [
        B('Supported the organisation of **MLH Hack Day**, managing on-ground operations and assisting **100+ participants** throughout the event.'),
      ] },
    ]),
    sec('projects', 'Projects', [
      { name: 'Resume Builder', date: '', tech: 'React, Vite, Vercel Functions, PostgreSQL, Prisma, Gemini API', links: [newLink('Live', 'https://resume-builder-gold-five.vercel.app')], bullets: [
        B('Built a full-stack editor with inline editing, drag-and-drop sections, ATS checks and job-description matching.'),
        B('Implemented authentication with bcrypt-hashed passwords and signed HTTP-only session cookies on serverless functions; stored resumes as flexible JSON in **PostgreSQL** via Prisma.'),
        B('Integrated **Gemini** for bullet rewrites and job-match tips behind authenticated, rate-limited API routes (key stays server-side); exports ATS-safe PDF (real text) and Word (.docx).'),
      ] },
      { name: 'Guarded Domain Agent', date: '', tech: 'Python, LangGraph, Pydantic, FAISS, Gemini', links: [newLink('GitHub', 'https://github.com/Jaswanth-Kumar-2007/DevLabs-2.0-AI-ML/tree/main/Capstone-Project/Jaswanth_Kumar')], bullets: [
        B('Built an order-support agent as a **LangGraph** state graph (LLM node, ToolNode, conditional routing) with three tools, each with a **Pydantic** input schema (e.g. quantity > 0, required fields).'),
        B('Added a **RAG** tool: policy documents are chunked, embedded with sentence-transformers and retrieved from a FAISS index.'),
        B('Added system-prompt guardrails against secret leakage and out-of-scope tool calls; tested with **prompt-injection** queries.'),
      ] },
      { name: 'CourseFlow', date: '', tech: 'React, TypeScript, Vite', links: [newLink('Live', 'https://course-flow-blush.vercel.app')], bullets: [
        B('Extracted course data from institute PDFs into a normalized **JSON schema** (credits, L-T-P hours, eligibility, cross-listed codes) with a validation script.'),
        B('Developed a timetable generator using institute slot mappings to detect scheduling conflicts, including unresolved slots, and generate conflict-free timetable combinations.'),
      ] },
    ]),
    sec('skills', 'Technical Skills', [
      { label: 'Programming Languages', value: 'Python, JavaScript, TypeScript, C++, Dart, SQL' },
      { label: 'Frontend', value: 'React, Next.js, Vite, HTML, CSS, Flutter' },
      { label: 'Backend', value: 'Node.js, FastAPI, Flask, REST APIs, Vercel serverless functions' },
      { label: 'Databases', value: 'PostgreSQL (Prisma), MongoDB, Firebase / Firestore' },
      { label: 'AI/ML', value: 'LangGraph, RAG (FAISS, sentence-transformers), Pydantic, Gemini API, Pandas, NumPy' },
      { label: 'Developer Tools', value: 'Git, GitHub, Vercel, Vitest' },
      { label: 'Core Computer Science', value: 'Data Structures & Algorithms, Object-Oriented Programming' },
    ]),
    sec('list', 'Achievements & Open Source Contributions', [
      { text: '**Hacktoberfest 2025:** completed **6+ merged pull requests** and earned **Super Contributor**; participant in **MLH Hacktoberfest Hack Week**.', date: '' },
      { text: '**GSSoC 2026:** Ranked among the **top 1,200** contributors, with merged pull requests across multiple repositories.', date: '' },
      { text: '**KWoC:** **5+ merged pull requests**. **SWoC** and **NSoC** contributor.', date: '' },
      { text: '**Hackathons:** Smart India Hackathon (**SIH**) and **Bharatiya Antariksh Hackathon**.', date: '' },
    ]),
  ],
  settings: { ...defaultSettings(), pageSize: 'a4', fontSize: 9.4, lineSpacing: 0.94, sectionGap: 0.7 },
};

const blob = await pdf(<PdfResume data={data} />).toBlob();
const out = path.resolve(process.argv[3] || 'Jaswanth_Kumar_Resume.pdf');
writeFileSync(out, Buffer.from(await blob.arrayBuffer()));
console.log('wrote', pathToFileURL(out).href);

// Same shape as the app's "Export backup (.json)", so it can be loaded with "Import backup (.json)".
const jsonOut = out.replace(/\.pdf$/i, '') + '.json';
const clean = sanitizeResume(JSON.parse(JSON.stringify(data)));
writeFileSync(jsonOut, JSON.stringify(clean, null, 2));
console.log('wrote', pathToFileURL(jsonOut).href);
