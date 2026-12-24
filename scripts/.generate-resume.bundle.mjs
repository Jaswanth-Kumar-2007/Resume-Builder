import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import path from "node:path";
import { Document, Font, Link, Page, Path, Svg, Text, View, pdf } from "@react-pdf/renderer";
import { jsx, jsxs } from "react/jsx-runtime";
// src/lib/icons.js
const ICON_PATHS = {
	phone: "M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z",
	mail: "M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 4-8 5-8-5V6l8 5 8-5z",
	linkedin: "M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zM8.3 18H5.7V9.7h2.6zM7 8.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zM18.3 18h-2.6v-4c0-1-.4-1.7-1.3-1.7-.7 0-1.2.5-1.4 1-.1.2-.1.4-.1.7V18h-2.6V9.7h2.6v1.1c.3-.5 1-1.3 2.3-1.3 1.7 0 3 1.1 3 3.5z",
	github: "M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.8c-2.8.6-3.4-1.2-3.4-1.2-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.3-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.7 1a9.3 9.3 0 0 1 5 0c1.9-1.3 2.7-1 2.7-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.8v2.7c0 .3.2.6.7.5A10 10 0 0 0 12 2z",
	code: "m8.7 16.6-4.6-4.6 4.6-4.6L7.3 6l-6 6 6 6zm6.6 0 4.6-4.6-4.6-4.6L16.7 6l6 6-6 6z",
	pin: "M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z",
	link: "M3.9 12a3.1 3.1 0 0 1 3.1-3.1h4V7H7a5 5 0 0 0 0 10h4v-1.9H7A3.1 3.1 0 0 1 3.9 12zM8 13h8v-2H8zm9-6h-4v1.9h4a3.1 3.1 0 0 1 0 6.2h-4V17h4a5 5 0 0 0 0-10z"
};
const iconFor = (l) => {
	const s = `${l.label} ${l.url}`.toLowerCase();
	if (s.includes("linkedin")) return "linkedin";
	if (s.includes("github")) return "github";
	if (/leetcode|codeforces|codechef|hackerrank/.test(s)) return "code";
	return "link";
};
const cleanUrl = (u) => (u || "").replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
// src/lib/model.js
const uid = () => Math.random().toString(36).slice(2, 10);
const SECTION_TYPES = {
	education: {
		label: "Education",
		defaultTitle: "Education",
		itemLabel: "school",
		fields: [
			{
				key: "school",
				label: "Institution",
				placeholder: "Indian Institute of Technology Bhilai"
			},
			{
				key: "date",
				label: "Dates",
				placeholder: "2022 - 2026"
			},
			{
				key: "degree",
				label: "Degree",
				placeholder: "Bachelor of Technology in Computer Science"
			},
			{
				key: "score",
				label: "CGPA / Grade",
				placeholder: "CGPA: 8.48/10"
			},
			{
				key: "location",
				label: "Location",
				placeholder: "Georgetown, TX"
			}
		],
		summary: (i) => i.school || "New education"
	},
	experience: {
		label: "Experience",
		defaultTitle: "Experience",
		hasBullets: true,
		fields: [
			{
				key: "role",
				label: "Role / Title",
				placeholder: "Software Engineer"
			},
			{
				key: "org",
				label: "Company / Organisation",
				placeholder: "Company name"
			},
			{
				key: "date",
				label: "Dates",
				placeholder: "Jun'25 – Present"
			},
			{
				key: "location",
				label: "Location",
				placeholder: "Remote"
			},
			{
				key: "tech",
				label: "Tech stack (optional)",
				placeholder: "React, Redux, Python",
				wide: true
			}
		],
		summary: (i) => [i.role, i.org].filter(Boolean).join(" · ") || "New experience"
	},
	projects: {
		label: "Projects",
		defaultTitle: "Projects",
		hasBullets: true,
		hasLinks: true,
		fields: [
			{
				key: "name",
				label: "Project name",
				placeholder: "My Project"
			},
			{
				key: "date",
				label: "Dates (optional)",
				placeholder: "June 2020 – Present"
			},
			{
				key: "tech",
				label: "Tech stack",
				placeholder: "React, Node.js, MongoDB",
				wide: true
			}
		],
		summary: (i) => i.name || "New project"
	},
	skills: {
		label: "Skills",
		defaultTitle: "Skills",
		fields: [{
			key: "label",
			label: "Category",
			placeholder: "Languages"
		}, {
			key: "value",
			label: "Skills (comma separated)",
			placeholder: "Java, Python, C++",
			wide: true
		}],
		summary: (i) => i.label || "New category"
	},
	list: {
		label: "Bullet list",
		defaultTitle: "Awards and Achievements",
		fields: [{
			key: "text",
			label: "Text (use **bold** for emphasis)",
			placeholder: "**Lead** @Club, Community",
			wide: true,
			multiline: true
		}, {
			key: "date",
			label: "Date (optional, right aligned)",
			placeholder: "Sep 2024 - Present"
		}],
		summary: (i) => (i.text || "New entry").replace(/\*\*/g, "").slice(0, 60)
	}
};
const newLink = (label = "", url = "") => ({
	id: uid(),
	label,
	url
});
const defaultSettings = () => ({
	pageSize: "letter",
	fontSize: 9.75,
	margin: .35,
	lineSpacing: .97,
	sectionGap: .9,
	linkText: "url"
});
// src/lib/sanitize.js
const str = (v, max = 2e3) => typeof v === "string" ? v.slice(0, max) : "";
const num = (v, min, max, d) => {
	const n = +v;
	return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d;
};
/** Remove dangerous schemes. Returns '' when the URL is not acceptable. */
function safeUrl(u) {
	const s = str(u, 500).trim();
	if (/^(javascript|data|vbscript|file|blob):/i.test(s)) return "";
	return s;
}
/** URL usable in an href / PDF link, or undefined. */
function safeHref(u) {
	const s = safeUrl(u);
	if (!s) return void 0;
	if (/^(https?:|mailto:|tel:)/i.test(s)) return s;
	if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return void 0;
	return "https://" + s;
}
const bullets = (a) => (Array.isArray(a) ? a : []).slice(0, 40).map((b) => ({
	id: uid(),
	text: str(typeof b === "string" ? b : b?.text)
}));
const links = (a) => (Array.isArray(a) ? a : []).slice(0, 12).map((l) => ({
	id: uid(),
	label: str(l?.label, 100),
	url: safeUrl(l?.url)
}));
function item(type, raw) {
	const def = SECTION_TYPES[type];
	const out = { id: uid() };
	def.fields.forEach((f) => {
		out[f.key] = str(raw?.[f.key], f.multiline ? 1500 : 400);
	});
	if (def.hasBullets) out.bullets = bullets(raw?.bullets);
	if (def.hasLinks) out.links = links(raw?.links);
	return out;
}
/** Returns a clean resume object, or null when the input is not a resume. */
function sanitizeResume(raw) {
	if (!raw || typeof raw !== "object" || !raw.profile || typeof raw.profile !== "object" || !Array.isArray(raw.sections)) return null;
	const d = defaultSettings();
	const s = raw.settings || {};
	return {
		profile: {
			name: str(raw.profile.name, 120),
			phone: str(raw.profile.phone, 40),
			email: str(raw.profile.email, 120),
			location: str(raw.profile.location, 120),
			links: links(raw.profile.links)
		},
		sections: raw.sections.slice(0, 30).filter((sec) => sec && SECTION_TYPES[sec.type]).map((sec) => ({
			id: uid(),
			type: sec.type,
			title: str(sec.title, 120),
			visible: sec.visible !== false,
			items: (Array.isArray(sec.items) ? sec.items : []).slice(0, 60).map((i) => item(sec.type, i))
		})),
		settings: {
			pageSize: s.pageSize === "a4" ? "a4" : "letter",
			fontSize: num(s.fontSize, 8, 13, d.fontSize),
			margin: num(s.margin, .25, 1, d.margin),
			lineSpacing: num(s.lineSpacing, .85, 1.4, d.lineSpacing),
			sectionGap: num(s.sectionGap, .3, 2.5, d.sectionGap),
			linkText: s.linkText === "label" ? "label" : "url"
		}
	};
}
// src/lib/blocks.js
const t = (s) => (s || "").trim();
function buildBlocks(data) {
	const { profile, sections, settings } = data;
	const contacts = [];
	if (t(profile.phone)) contacts.push({
		icon: "phone",
		text: t(profile.phone),
		url: "tel:" + profile.phone.replace(/\s/g, "")
	});
	if (t(profile.email)) contacts.push({
		icon: "mail",
		text: t(profile.email),
		url: "mailto:" + t(profile.email)
	});
	if (t(profile.location)) contacts.push({
		icon: "pin",
		text: t(profile.location)
	});
	profile.links.filter((l) => t(l.label) || t(l.url)).forEach((l) => contacts.push({
		icon: iconFor(l),
		text: settings.linkText === "url" && t(l.url) ? cleanUrl(l.url) : t(l.label) || cleanUrl(l.url),
		url: safeHref(l.url)
	}));
	const out = sections.filter((s) => s.visible).map((s) => {
		const rows = [];
		s.items.forEach((i) => {
			const bl = (i.bullets || []).map((b) => t(b.text)).filter(Boolean);
			if (s.type === "education") {
				if (!(t(i.school) || t(i.degree))) return;
				rows.push({
					kind: "entry",
					head: {
						left: t(i.school),
						right: t(i.date)
					},
					sub: {
						left: t(i.degree),
						right: [t(i.score), t(i.location)].filter(Boolean).join(" · ")
					},
					bullets: []
				});
			} else if (s.type === "experience") {
				if (!(t(i.org) || t(i.role))) return;
				rows.push({
					kind: "entry",
					head: {
						left: t(i.org),
						right: t(i.date)
					},
					sub: {
						left: t(i.role),
						tech: t(i.tech),
						right: t(i.location)
					},
					bullets: bl
				});
			} else if (s.type === "projects") {
				if (!t(i.name)) return;
				rows.push({
					kind: "entry",
					head: {
						left: t(i.name),
						big: true,
						tech: t(i.tech),
						right: t(i.date),
						links: (i.links || []).filter((l) => t(l.label) || t(l.url)).map((l) => ({
							label: t(l.label) || cleanUrl(l.url),
							url: safeHref(l.url)
						}))
					},
					sub: null,
					bullets: bl
				});
			} else if (s.type === "skills") {
				if (t(i.label) || t(i.value)) rows.push({
					kind: "skill",
					label: t(i.label),
					value: t(i.value)
				});
			} else if (t(i.text) || t(i.date)) rows.push({
				kind: "bullet",
				text: t(i.text),
				date: t(i.date)
			});
		});
		return {
			title: t(s.title),
			rows
		};
	});
	return {
		name: t(profile.name),
		contacts,
		sections: out
	};
}
// src/pdf/PdfResume.jsx
/** urls: { regular, italic, bold, boldItalic } – browser URLs or file paths. */
function registerFonts(urls) {
	Font.register({
		family: "CMU",
		fonts: [
			{
				src: urls.regular,
				fontWeight: 400
			},
			{
				src: urls.italic,
				fontWeight: 400,
				fontStyle: "italic"
			},
			{
				src: urls.bold,
				fontWeight: 700
			},
			{
				src: urls.boldItalic,
				fontWeight: 700,
				fontStyle: "italic"
			}
		]
	});
	Font.registerHyphenationCallback((w) => [w]);
}
const NO_LIGA = {
	liga: false,
	clig: false,
	dlig: false,
	rlig: false
};
const B$1 = { fontWeight: 700 };
const I = { fontStyle: "italic" };
/** **bold** markup -> nested Text runs */
function rich(text) {
	return text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((p, i) => p.startsWith("**") && p.endsWith("**") && p.length > 4 ? /* @__PURE__ */ jsx(Text, {
		style: B$1,
		children: p.slice(2, -2)
	}, i) : p);
}
function PdfResume({ data }) {
	const { settings } = data;
	const b = buildBlocks(data);
	const base = settings.fontSize;
	const lh = 1.2 * settings.lineSpacing;
	const sg = settings.sectionGap;
	const m = settings.margin * 72;
	const nameSize = base * 2.55;
	const Row = ({ left, right, style }) => /* @__PURE__ */ jsxs(View, {
		style: {
			flexDirection: "row",
			justifyContent: "space-between",
			alignItems: "flex-start",
			...style
		},
		children: [/* @__PURE__ */ jsx(View, {
			style: { flex: 1 },
			children: left
		}), right ? /* @__PURE__ */ jsx(View, {
			style: {
				marginLeft: base,
				flexShrink: 0
			},
			children: right
		}) : null]
	});
	const Bullet = ({ children, right }) => /* @__PURE__ */ jsxs(View, {
		style: {
			flexDirection: "row",
			paddingLeft: base * .35,
			marginTop: base * .04
		},
		wrap: false,
		children: [
			/* @__PURE__ */ jsx(Text, {
				style: { width: base * 1.15 },
				children: "•"
			}),
			/* @__PURE__ */ jsx(Text, {
				style: { flex: 1 },
				children
			}),
			right ? /* @__PURE__ */ jsx(Text, {
				style: {
					...I,
					marginLeft: base,
					flexShrink: 0
				},
				children: right
			}) : null
		]
	});
	return /* @__PURE__ */ jsx(Document, {
		title: `${b.name || "Resume"} - Resume`,
		author: b.name,
		creator: "Resume Builder",
		children: /* @__PURE__ */ jsxs(Page, {
			size: settings.pageSize === "a4" ? "A4" : "LETTER",
			style: {
				padding: m,
				fontFamily: "CMU",
				fontSize: base,
				lineHeight: lh,
				color: "#000",
				fontFeatureSettings: NO_LIGA
			},
			children: [
				/* @__PURE__ */ jsx(Text, {
					style: {
						textAlign: "center",
						fontSize: nameSize,
						lineHeight: 1.15,
						letterSpacing: base * .03
					},
					children: b.name.split(/\s+/).filter(Boolean).map((w, i, a) => /* @__PURE__ */ jsxs(Text, { children: [
						/* @__PURE__ */ jsx(Text, { children: w[0].toUpperCase() }),
						/* @__PURE__ */ jsx(Text, {
							style: { fontSize: nameSize * .8 },
							children: w.slice(1).toUpperCase()
						}),
						i < a.length - 1 ? " " : ""
					] }, i))
				}),
				/* @__PURE__ */ jsx(View, {
					style: {
						flexDirection: "row",
						flexWrap: "wrap",
						justifyContent: "center",
						alignItems: "center",
						marginBottom: base * .3
					},
					children: b.contacts.map((c, i) => /* @__PURE__ */ jsxs(View, {
						style: {
							flexDirection: "row",
							alignItems: "center",
							marginHorizontal: base * .3
						},
						children: [/* @__PURE__ */ jsx(Svg, {
							viewBox: "0 0 24 24",
							style: {
								width: base * .85,
								height: base * .85,
								marginRight: base * .28
							},
							children: /* @__PURE__ */ jsx(Path, {
								d: ICON_PATHS[c.icon] || ICON_PATHS.link,
								fill: "#000"
							})
						}), c.url ? /* @__PURE__ */ jsx(Link, {
							src: c.url,
							style: {
								color: "#000",
								textDecoration: "underline",
								fontSize: base * .88
							},
							children: c.text
						}) : /* @__PURE__ */ jsx(Text, {
							style: { fontSize: base * .88 },
							children: c.text
						})]
					}, i))
				}),
				b.sections.map((s, si) => /* @__PURE__ */ jsxs(View, { children: [/* @__PURE__ */ jsx(View, {
					minPresenceAhead: base * 4,
					style: {
						marginTop: base * .4 * sg,
						marginBottom: base * .2,
						borderBottomWidth: base * .09,
						borderBottomColor: "#000"
					},
					children: /* @__PURE__ */ jsx(Text, {
						style: {
							fontSize: base * 1.55,
							lineHeight: 1.25
						},
						children: s.title
					})
				}), s.rows.map((r, ri) => {
					if (r.kind === "skill") return /* @__PURE__ */ jsxs(Bullet, { children: [
						/* @__PURE__ */ jsx(Text, {
							style: B$1,
							children: r.label
						}),
						r.label && r.value ? ": " : "",
						r.value
					] }, ri);
					if (r.kind === "bullet") return /* @__PURE__ */ jsx(Bullet, {
						right: r.date,
						children: rich(r.text)
					}, ri);
					const h = r.head;
					const left = /* @__PURE__ */ jsxs(Text, { children: [/* @__PURE__ */ jsx(Text, {
						style: {
							...B$1,
							...h.big ? { fontSize: base * 1.2 } : {}
						},
						children: h.left
					}), h.tech ? /* @__PURE__ */ jsxs(Text, {
						style: {
							...B$1,
							...I,
							fontSize: base * .86
						},
						children: [
							"  ",
							"[",
							h.tech,
							"]"
						]
					}) : null] });
					const right = h.links && h.links.length || h.right ? /* @__PURE__ */ jsxs(View, {
						style: { flexDirection: "row" },
						children: [(h.links || []).map((l, li) => l.url ? /* @__PURE__ */ jsx(Link, {
							src: l.url,
							style: {
								color: "#000",
								textDecoration: "underline",
								marginLeft: li ? base * 1.4 : 0
							},
							children: l.label
						}, li) : /* @__PURE__ */ jsx(Text, {
							style: { marginLeft: li ? base * 1.4 : 0 },
							children: l.label
						}, li)), h.right ? /* @__PURE__ */ jsx(Text, {
							style: {
								...B$1,
								marginLeft: h.links && h.links.length ? base * 1.4 : 0
							},
							children: h.right
						}) : null]
					}) : null;
					return /* @__PURE__ */ jsxs(View, {
						style: { marginBottom: base * .3 },
						wrap: r.bullets.length < 7,
						children: [
							/* @__PURE__ */ jsx(Row, {
								left,
								right
							}),
							r.sub ? /* @__PURE__ */ jsx(Row, {
								style: { marginBottom: base * .1 },
								left: /* @__PURE__ */ jsxs(Text, {
									style: I,
									children: [r.sub.left, r.sub.tech ? /* @__PURE__ */ jsxs(Text, {
										style: {
											...B$1,
											...I,
											fontSize: base * .86
										},
										children: [
											r.sub.left ? "  " : "",
											"[",
											r.sub.tech,
											"]"
										]
									}) : null]
								}),
								right: r.sub.right ? /* @__PURE__ */ jsx(Text, {
									style: I,
									children: r.sub.right
								}) : null
							}) : null,
							r.bullets.map((t, bi) => /* @__PURE__ */ jsx(Bullet, { children: rich(t) }, bi))
						]
					}, ri);
				})] }, si))
			]
		})
	});
}
// scripts/generate-resume.jsx
const root = path.resolve(process.argv[2] || ".");
const require = createRequire(path.join(root, "package.json"));
const font = (n) => require.resolve(`@fontsource/cmu-serif/files/cmu-serif-latin-${n}.woff`);
registerFonts({
	regular: font("500-normal"),
	italic: font("500-italic"),
	bold: font("700-normal"),
	boldItalic: font("700-italic")
});
const B = (text) => ({
	id: uid(),
	text
});
const sec = (type, title, items) => ({
	id: uid(),
	type,
	title,
	visible: true,
	items: items.map((i) => ({
		id: uid(),
		...i
	}))
});
const data = {
	profile: {
		name: "Jaswanth Kumar Kamireddi",
		phone: "",
		email: "jaswanthkumarkamireddi@gmail.com",
		location: "Visakhapatnam, India",
		links: [newLink("LinkedIn", "https://www.linkedin.com/in/jaswanth-kumar-kamireddi-86ba09373/"), newLink("GitHub", "https://github.com/Jaswanth-Kumar-2007")]
	},
	sections: [
		sec("list", "Summary", [{
			text: "B.Tech student in Data Science & Artificial Intelligence at IIT Bhilai, building **full-stack** and **AI-powered applications** with React, TypeScript, Python and **LangGraph**. Open-source contributor with **40+ merged pull requests** across multiple repositories.",
			date: ""
		}]),
		sec("education", "Education", [{
			school: "Indian Institute of Technology Bhilai",
			date: "2025 - 2029",
			degree: "Bachelor of Technology in Data Science & Artificial Intelligence",
			score: "",
			location: ""
		}]),
		sec("experience", "Experience", [
			{
				role: "Open Source Maintainer",
				org: "OpenLake, IIT Bhilai",
				date: "",
				location: "",
				tech: "TypeScript, Next.js, Firebase, Gemini API",
				bullets: [
					B("Maintain **CanonForces**, a Codeforces companion platform featuring an integrated IDE and real-time 1v1 DSA battles; contributed **15 commits**."),
					B("Fixed **weekly leaderboard** solve counting, routed the header to the **user dashboard**, made the landing page **mobile-responsive**, added login/signup **back navigation**, and upgraded the **Gemini model** used for quiz generation."),
					B("Created **OpenSource-Hunt**, a challenge repo where newcomers fix seeded bugs to learn the **issue-to-pull-request workflow** (**11 stars**).")
				]
			},
			{
				role: "AI/ML Mentee (Agentic AI) and Web Development Mentor",
				org: "DevLabs 2.0, OpenLake IIT Bhilai",
				date: "2026",
				location: "",
				tech: "Python, LangGraph, RAG, Pydantic, HTML, CSS, JavaScript, React",
				bullets: [
					B("**AI/ML Mentee:** built **LangGraph** agents over a six-week track: a research assistant with **conversational memory** and **human-in-the-loop approval**, and a **multi-agent** system with an LLM **supervisor** routing between researcher, reviewer and writer agents."),
					B("**AI/ML Mentee:** built a **RAG** pipeline over the course-of-study PDF; capstone: **Guarded Domain Agent**."),
					B("**Web Development Mentor:** Mentored peers in **web development fundamentals** (HTML, CSS, JavaScript and React) and the **Git/GitHub pull-request workflow**.")
				]
			},
			{
				role: "Hosting Team Member",
				org: "MLH Hack Day",
				date: "2026",
				location: "",
				tech: "",
				bullets: [B("Supported the organisation of **MLH Hack Day**, managing on-ground operations and assisting **100+ participants** throughout the event.")]
			}
		]),
		sec("projects", "Projects", [
			{
				name: "Resume Builder",
				date: "",
				tech: "React, Vite, Vercel Functions, PostgreSQL, Prisma, Gemini API",
				links: [newLink("Live", "https://resume-builder-gold-five.vercel.app")],
				bullets: [
					B("Built a full-stack editor with inline editing, drag-and-drop sections, ATS checks and job-description matching."),
					B("Implemented authentication with bcrypt-hashed passwords and signed HTTP-only session cookies on serverless functions; stored resumes as flexible JSON in **PostgreSQL** via Prisma."),
					B("Integrated **Gemini** for bullet rewrites and job-match tips behind authenticated, rate-limited API routes (key stays server-side); exports ATS-safe PDF (real text) and Word (.docx).")
				]
			},
			{
				name: "Guarded Domain Agent",
				date: "",
				tech: "Python, LangGraph, Pydantic, FAISS, Gemini",
				links: [newLink("GitHub", "https://github.com/Jaswanth-Kumar-2007/DevLabs-2.0-AI-ML/tree/main/Capstone-Project/Jaswanth_Kumar")],
				bullets: [
					B("Built an order-support agent as a **LangGraph** state graph (LLM node, ToolNode, conditional routing) with three tools, each with a **Pydantic** input schema (e.g. quantity > 0, required fields)."),
					B("Added a **RAG** tool: policy documents are chunked, embedded with sentence-transformers and retrieved from a FAISS index."),
					B("Added system-prompt guardrails against secret leakage and out-of-scope tool calls; tested with **prompt-injection** queries.")
				]
			},
			{
				name: "CourseFlow",
				date: "",
				tech: "React, TypeScript, Vite",
				links: [newLink("Live", "https://course-flow-blush.vercel.app")],
				bullets: [B("Extracted course data from institute PDFs into a normalized **JSON schema** (credits, L-T-P hours, eligibility, cross-listed codes) with a validation script."), B("Developed a timetable generator using institute slot mappings to detect scheduling conflicts, including unresolved slots, and generate conflict-free timetable combinations.")]
			}
		]),
		sec("skills", "Technical Skills", [
			{
				label: "Programming Languages",
				value: "Python, JavaScript, TypeScript, C++, Dart, SQL"
			},
			{
				label: "Frontend",
				value: "React, Next.js, Vite, HTML, CSS, Flutter"
			},
			{
				label: "Backend",
				value: "Node.js, FastAPI, Flask, REST APIs, Vercel serverless functions"
			},
			{
				label: "Databases",
				value: "PostgreSQL (Prisma), MongoDB, Firebase / Firestore"
			},
			{
				label: "AI/ML",
				value: "LangGraph, RAG (FAISS, sentence-transformers), Pydantic, Gemini API, Pandas, NumPy"
			},
			{
				label: "Developer Tools",
				value: "Git, GitHub, Vercel, Vitest"
			},
			{
				label: "Core Computer Science",
				value: "Data Structures & Algorithms, Object-Oriented Programming"
			}
		]),
		sec("list", "Achievements & Open Source Contributions", [
			{
				text: "**Hacktoberfest 2025:** completed **6+ merged pull requests** and earned **Super Contributor**; participant in **MLH Hacktoberfest Hack Week**.",
				date: ""
			},
			{
				text: "**GSSoC 2026:** Ranked among the **top 1,200** contributors, with merged pull requests across multiple repositories.",
				date: ""
			},
			{
				text: "**KWoC:** **5+ merged pull requests**. **SWoC** and **NSoC** contributor.",
				date: ""
			},
			{
				text: "**Hackathons:** Smart India Hackathon (**SIH**) and **Bharatiya Antariksh Hackathon**.",
				date: ""
			}
		])
	],
	settings: {
		...defaultSettings(),
		pageSize: "a4",
		fontSize: 9.4,
		lineSpacing: .94,
		sectionGap: .7
	}
};
const blob = await pdf(/* @__PURE__ */ jsx(PdfResume, { data })).toBlob();
const out = path.resolve(process.argv[3] || "Jaswanth_Kumar_Resume.pdf");
writeFileSync(out, Buffer.from(await blob.arrayBuffer()));
console.log("wrote", pathToFileURL(out).href);
const jsonOut = out.replace(/\.pdf$/i, "") + ".json";
const clean = sanitizeResume(JSON.parse(JSON.stringify(data)));
writeFileSync(jsonOut, JSON.stringify(clean, null, 2));
console.log("wrote", pathToFileURL(jsonOut).href);
export {};
