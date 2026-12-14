// Network Canvas Animation Background
const canvas = document.getElementById('networkCanvas');
const ctx = canvas ? canvas.getContext('2d') : null;
let points = [];

function initCanvas() {
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    points = [];
    for (let i = 0; i < 48; i++) {
        points.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            vx: (Math.random() - 0.5) * 0.25,
            vy: (Math.random() - 0.5) * 0.25
        });
    }
}

function animateBackground() {
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "rgba(245, 158, 11, 0.7)";
    ctx.strokeStyle = "rgba(245, 158, 11, 0.08)";

    points.forEach((p, i) => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > canvas.width) p.vx *= -1;
        if (p.y < 0 || p.y > canvas.height) p.vy *= -1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1, 0, Math.PI * 2);
        ctx.fill();
        for (let j = i + 1; j < points.length; j++) {
            const p2 = points[j];
            const dist = Math.hypot(p.x - p2.x, p.y - p2.y);
            if (dist < 170) {
                ctx.beginPath();
                ctx.moveTo(p.x, p.y);
                ctx.lineTo(p2.x, p2.y);
                ctx.stroke();
            }
        }
    });
    requestAnimationFrame(animateBackground);
}
initCanvas();
animateBackground();
window.addEventListener('resize', initCanvas);

const app = document.getElementById('app-root');
let allArticles = [];
let hasFetchedRemote = false;

window.articleState = {
    currentPage: 1,
    itemsPerPage: 9,
    searchQuery: "",
    selectedTag: "all"
};

window.selectedProjectId = (portfolioData.proofOfWorkProjects && portfolioData.proofOfWorkProjects[0])
    ? portfolioData.proofOfWorkProjects[0].id
    : null;

function getFallbackArticles() {
    return (portfolioData.blogs || [])
        .map(b => ({
            ...b,
            id: Number(b.id),
            tags: Array.isArray(b.tags) ? b.tags.map(t => String(t).toLowerCase().trim()) : ['php', 'laravel']
        }))
        .sort((a, b) => b.id - a.id);
}

allArticles = getFallbackArticles();

async function syncDevToArticles() {
    if (hasFetchedRemote) return allArticles;
    hasFetchedRemote = true;

    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3500);
        const response = await fetch(
            `https://dev.to/api/articles?username=${encodeURIComponent(portfolioData.devToUsername)}&per_page=1000`,
            { signal: controller.signal }
        );
        clearTimeout(timeoutId);

        if (!response.ok) throw new Error('DEV.to HTTP ' + response.status);
        const data = await response.json();

        if (Array.isArray(data) && data.length > 0) {
            allArticles = data
                .map(article => {
                    let rawTags = [];
                    if (Array.isArray(article.tag_list) && article.tag_list.length > 0) {
                        rawTags = article.tag_list;
                    } else if (typeof article.tags === 'string' && article.tags.trim().length > 0) {
                        rawTags = article.tags.split(',').map(t => t.trim());
                    } else if (Array.isArray(article.tags) && article.tags.length > 0) {
                        rawTags = article.tags;
                    } else {
                        rawTags = ['php', 'laravel'];
                    }

                    return {
                        id: Number(article.id),
                        date: article.published_at
                            ? new Date(article.published_at)
                                .toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' })
                                .toUpperCase()
                            : "RECENT",
                        title: article.title || "Untitled Article",
                        description: article.description || "",
                        url: article.canonical_url || article.url || "#",
                        reading_time_minutes: article.reading_time_minutes || 3,
                        cover_image: article.cover_image || article.social_image || null,
                        tags: rawTags.map(t => String(t).toLowerCase().trim()).filter(Boolean)
                    };
                })
                .sort((a, b) => b.id - a.id);

            renderHomeArticlesWidget();
            if (document.getElementById('articles-grid-container')) {
                renderTagFilters();
                updateArticlesGridUI();
            }
        }
    } catch (_) {
        // Keep fallback articles when offline or blocked
    }

    return allArticles;
}

// Navigation & Scroll Helpers
window.navigate = function(page) {
    if (!app) return;
    if (page === 'home') {
        renderHome();
        syncDevToArticles();
    } else if (page === 'blog-list') {
        window.articleState.currentPage = 1;
        window.articleState.searchQuery = "";
        window.articleState.selectedTag = "all";
        renderBlogList();
        syncDevToArticles();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.scrollToSection = function(id) {
    const scrollNow = () => {
        const target = document.getElementById(id);
        if (target) {
            const yOffset = -96;
            const y = target.getBoundingClientRect().top + window.pageYOffset + yOffset;
            window.scrollTo({ top: y, behavior: 'smooth' });
        }
    };

    if (document.getElementById(id)) {
        scrollNow();
    } else {
        renderHome();
        syncDevToArticles();
        setTimeout(scrollNow, 60);
    }
};

// Proof of Work Detail Selection
window.selectProofProject = function(projectId) {
    window.selectedProjectId = projectId;
    const project = portfolioData.proofOfWorkProjects.find(p => p.id === projectId);
    if (!project) return;

    document.querySelectorAll('.pow-tab-btn').forEach(btn => {
        const active = btn.getAttribute('data-pow-id') === projectId;
        btn.className = active
            ? "pow-tab-btn w-full text-left p-4 rounded-xl border border-amber-500/60 bg-amber-500/10 text-white transition"
            : "pow-tab-btn w-full text-left p-4 rounded-xl border border-white/10 bg-slate-900/60 text-slate-300 hover:border-amber-500/30 transition";
    });

    const detailContainer = document.getElementById('pow-detail-panel');
    if (detailContainer) {
        detailContainer.innerHTML = renderProofProjectDetail(project);
    }
};

function renderProofProjectDetail(project) {
    return `
        <div class="glass-card h-full space-y-6">
            <div class="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                    <span class="inline-block px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-400 border border-amber-500/30 mb-2">
                        ${project.label}
                    </span>
                    <h3 class="text-2xl font-bold text-white">${project.title}</h3>
                </div>
                <div class="flex flex-wrap gap-1.5">
                    ${project.toolsUsed.map(tool => `
                        <span class="px-2.5 py-1 rounded-md bg-slate-900 border border-white/10 text-xs font-semibold text-slate-300">${tool}</span>
                    `).join('')}
                </div>
            </div>

            <p class="text-slate-300 text-base leading-relaxed">${project.summary}</p>

            <div class="grid md:grid-cols-2 gap-4">
                <div class="bg-slate-950/60 p-4 rounded-xl border border-white/5">
                    <h4 class="text-amber-500 font-bold text-xs uppercase tracking-wider mb-1.5">Problem Statement</h4>
                    <p class="text-slate-300 text-sm leading-relaxed">${project.problemStatement}</p>
                </div>
                <div class="bg-slate-950/60 p-4 rounded-xl border border-white/5">
                    <h4 class="text-amber-500 font-bold text-xs uppercase tracking-wider mb-1.5">Management Approach</h4>
                    <p class="text-slate-300 text-sm leading-relaxed">${project.managementApproach}</p>
                </div>
            </div>

            <div class="grid md:grid-cols-2 gap-6">
                <div>
                    <h4 class="text-white font-bold text-sm uppercase tracking-wider mb-2.5">Objectives</h4>
                    <ul class="space-y-2 text-sm text-slate-300">
                        ${project.objectives.map(obj => `<li class="flex items-start gap-2"><span class="text-amber-500 mt-1">•</span><span>${obj}</span></li>`).join('')}
                    </ul>
                </div>
                <div>
                    <h4 class="text-white font-bold text-sm uppercase tracking-wider mb-2.5">Documents &amp; Deliverables</h4>
                    <ul class="space-y-2 text-sm text-slate-300">
                        ${project.deliverables.map(del => `<li class="flex items-start gap-2"><i class="fas fa-file-alt text-amber-500 text-xs mt-1.5"></i><span>${del}</span></li>`).join('')}
                    </ul>
                </div>
            </div>

            <div class="grid md:grid-cols-2 gap-4 pt-2 border-t border-white/10">
                <div>
                    <h4 class="text-amber-500 font-bold text-xs uppercase tracking-wider mb-1.5">Key Decisions</h4>
                    <ul class="space-y-1.5 text-sm text-slate-300">
                        ${project.keyDecisions.map(dec => `<li class="flex items-start gap-2"><span class="text-amber-500">▸</span><span>${dec}</span></li>`).join('')}
                    </ul>
                </div>
                <div>
                    <h4 class="text-amber-500 font-bold text-xs uppercase tracking-wider mb-1.5">Lessons Learned</h4>
                    <p class="text-slate-300 text-sm leading-relaxed">${project.lessonsLearned}</p>
                </div>
            </div>
        </div>
    `;
}

// Contact Inquiry Handler
window.handleContactSubmit = function(event) {
    event.preventDefault();
    const name = document.getElementById('contact-name')?.value.trim() || '';
    const roleTopic = document.getElementById('contact-role')?.value.trim() || 'Management / Delivery Opportunity';
    const message = document.getElementById('contact-message')?.value.trim() || '';

    const subject = encodeURIComponent(`${roleTopic} — Inquiry from ${name || 'Visitor'}`);
    const body = encodeURIComponent(`Name: ${name}\nFocus Area: ${roleTopic}\n\nMessage:\n${message}`);
    window.location.href = `mailto:${portfolioData.email}?subject=${subject}&body=${body}`;
};

function renderHomeArticlesWidget() {
    const container = document.getElementById('home-articles-list');
    if (!container) return;
    const homeArticles = allArticles.slice(0, 4);
    container.innerHTML = homeArticles.map(b => `
        <a href="${b.url}" target="_blank" rel="noopener noreferrer" class="p-4 bg-slate-900/60 rounded-xl border border-white/5 block cursor-pointer group hover:border-amber-500/40 transition">
            <p class="text-[11px] text-amber-500 font-bold uppercase tracking-wider mb-1">${b.date} • ${b.reading_time_minutes} min read</p>
            <h3 class="text-base font-bold text-slate-100 group-hover:text-amber-500 transition leading-snug">${b.title}</h3>
        </a>
    `).join('');
}

// Global Dynamic Footer Component
function renderFooter() {
    const currentYear = new Date().getFullYear();
    return `
        <footer class="mt-24 border-t border-white/10 bg-slate-950/90 backdrop-blur-md">
            <div class="max-w-6xl mx-auto px-6 py-12">
                <div class="flex flex-col md:flex-row justify-between items-center gap-6">
                    <div class="text-center md:text-left">
                        <h3 class="text-xl font-bold text-white tracking-wide">${portfolioData.name}</h3>
                        <p class="text-slate-400 text-sm mt-1 max-w-xl leading-relaxed">
                            Software Engineering Professional &amp; Technical Team Lead (7+ years) transitioning into IT Project Management, Agile Delivery, and Engineering Team Management.
                        </p>
                    </div>

                    <div class="flex items-center gap-4">
                        ${portfolioData.socials.map(s => `
                            <a href="${s.link}" target="_blank" rel="noopener noreferrer" aria-label="${s.label}" class="w-10 h-10 rounded-full bg-slate-900 border border-white/10 flex items-center justify-center text-slate-400 hover:text-amber-500 hover:border-amber-500/40 transition">
                                <i class="${s.iconClass} text-base"></i>
                            </a>
                        `).join('')}
                    </div>
                </div>

                <div class="border-t border-white/5 mt-8 pt-8 flex flex-col sm:flex-row justify-between items-center text-xs text-slate-400 gap-4">
                    <p>© ${portfolioData.name} — ${currentYear}. All rights reserved.</p>
                    <button type="button" data-scroll-top="true" class="text-amber-500 hover:underline flex items-center gap-1 font-semibold bg-transparent border-0 cursor-pointer">
                        Back to top <i class="fas fa-arrow-up text-[10px]"></i>
                    </button>
                </div>
            </div>
        </footer>
    `;
}

// HOME PAGE VIEW
function renderHome() {
    const activeProject = portfolioData.proofOfWorkProjects.find(p => p.id === window.selectedProjectId) || portfolioData.proofOfWorkProjects[0];

    app.innerHTML = `
        <div class="max-w-6xl mx-auto px-6">

            <!-- A. HERO SECTION -->
            <section id="home" class="flex flex-col md:flex-row items-center justify-between gap-12 mb-24">
                <div class="md:w-3/5 text-center md:text-left order-2 md:order-1">
                    <span class="text-amber-500 font-bold tracking-widest text-xs uppercase mb-3 block">${portfolioData.roleBadge}</span>
                    <h1 class="text-3xl sm:text-4xl md:text-5xl font-extrabold mb-5 leading-tight text-white">${portfolioData.headline}</h1>
                    <p class="text-slate-300 text-base md:text-lg mb-6 leading-relaxed max-w-2xl mx-auto md:mx-0">${portfolioData.subheadline}</p>

                    <div class="flex flex-wrap justify-center md:justify-start gap-2 mb-8">
                        ${portfolioData.primaryCompetenciesHighlight.map(item => `
                            <span class="px-3 py-1 rounded-full bg-slate-900/90 border border-amber-500/25 text-xs font-semibold text-amber-300">${item}</span>
                        `).join('')}
                    </div>

                    <div class="flex flex-wrap items-center justify-center md:justify-start gap-4">
                        <a href="${portfolioData.resumeLink}" target="_blank" rel="noopener noreferrer" class="btn-gold">
                            <i class="fas fa-download mr-2"></i> Download Resume
                        </a>
                        <a href="https://www.linkedin.com/in/anashussain284/" target="_blank" rel="noopener noreferrer" class="btn-outline-gold">
                            <i class="fab fa-linkedin mr-2"></i> LinkedIn Profile
                        </a>
                        <a href="https://dev.to/anashussain284" target="_blank" rel="noopener noreferrer" class="btn-outline-gold">
                            <i class="fab fa-dev mr-2"></i> DevTo Profile
                        </a>
                    </div>

                    <p class="text-xs text-slate-400 mt-5">
                        Target Roles: <span class="text-slate-200 font-medium">${portfolioData.targetRoles.join(" • ")}</span>
                    </p>
                </div>

                <div class="w-full md:w-2/5 order-1 md:order-2 flex justify-center">
                    <div class="relative max-w-[320px] w-full">
                        <div class="absolute -inset-1 bg-gradient-to-r from-amber-500 to-amber-300 rounded-[2rem] blur opacity-20"></div>
                        <img src="${portfolioData.photoUrl}"
                             alt="${portfolioData.name}"
                             class="relative rounded-[2rem] grayscale border border-white/10 shadow-2xl transition-all duration-500 hover:grayscale-0 w-full object-cover aspect-[4/5]">
                    </div>
                </div>
            </section>

            <!-- B. ABOUT ME SECTION -->
            <section id="about" class="mb-24">
                <div class="glass-card p-8 md:p-10">
                    <div class="max-w-3xl mb-8">
                        <span class="text-amber-500 font-bold tracking-widest text-xs uppercase mb-2 block">Career Progression</span>
                        <h2 class="text-3xl font-bold text-white mb-3">${portfolioData.about.title}</h2>
                        <p class="text-amber-400/90 text-base font-medium">${portfolioData.about.subtitle}</p>
                    </div>

                    <div class="space-y-4 text-slate-300 text-base leading-relaxed mb-8">
                        ${portfolioData.about.paragraphs.map(p => `<p>${p}</p>`).join('')}
                    </div>

                    <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        ${portfolioData.about.pillars.map(pillar => `
                            <div class="bg-slate-950/60 border border-white/5 rounded-xl p-4">
                                <i class="${pillar.iconClass} text-amber-500 text-base mb-2.5 block"></i>
                                <h3 class="text-sm font-bold text-white mb-1.5">${pillar.title}</h3>
                                <p class="text-xs text-slate-400 leading-relaxed">${pillar.text}</p>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </section>

            <!-- C. PROFESSIONAL EXPERIENCE SECTION -->
            <section id="experience" class="mb-24">
                <div class="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
                    <div>
                        <span class="text-amber-500 font-bold tracking-widest text-xs uppercase mb-2 block">Leadership &amp; Delivery Track Record</span>
                        <h2 class="text-3xl font-bold text-white">Professional <span class="gradient-text">Experience</span></h2>
                    </div>
                    <p class="text-sm text-slate-400 max-w-md">
                        Highlighting team leadership, Agile coordination, and stakeholder alignment alongside software delivery.
                    </p>
                </div>

                <div class="space-y-6">
                    ${portfolioData.experience.map(exp => {
                        const isLead = exp.tier === "leadership";
                        return `
                            <article class="glass-card ${isLead ? 'border-l-4 border-l-amber-500 p-8' : 'opacity-90 p-6'}">
                                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                                    <div>
                                        <div class="flex flex-wrap items-center gap-2.5">
                                            <h3 class="${isLead ? 'text-2xl' : 'text-lg'} font-bold text-white">${exp.role}</h3>
                                            ${isLead
                                                ? '<span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-400 border border-amber-500/30">Leadership &amp; Delivery</span>'
                                                : '<span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-900 text-slate-400 border border-white/10">Engineering Foundation</span>'}
                                        </div>
                                        <p class="text-amber-400 font-semibold text-sm mt-1">${exp.company}</p>
                                    </div>
                                    <span class="text-xs font-bold uppercase tracking-wider text-slate-400 bg-slate-950/70 px-3 py-1.5 rounded-lg border border-white/5 self-start sm:self-center">
                                        ${exp.period}
                                    </span>
                                </div>

                                <ul class="grid ${isLead ? 'md:grid-cols-2' : 'md:grid-cols-1'} gap-x-6 gap-y-2.5 text-sm text-slate-300 leading-relaxed">
                                    ${exp.highlights.map(item => `
                                        <li class="flex items-start gap-2.5">
                                            <span class="text-amber-500 font-bold mt-0.5">•</span>
                                            <span>${item}</span>
                                        </li>
                                    `).join('')}
                                </ul>
                            </article>
                        `;
                    }).join('')}
                </div>
            </section>

            <!-- D. MANAGEMENT COMPETENCIES SECTION -->
            <section id="competencies" class="mb-24">
                <div class="text-center max-w-2xl mx-auto mb-12">
                    <span class="text-amber-500 font-bold tracking-widest text-xs uppercase mb-2 block">Core Capabilities</span>
                    <h2 class="text-3xl font-bold text-white mb-3">Management <span class="gradient-text">Competencies</span></h2>
                    <p class="text-slate-400 text-sm leading-relaxed">
                        Practical project coordination, Agile ceremonies, team leadership, stakeholder communication, and risk/quality practices.
                    </p>
                </div>

                <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mb-6">
                    ${portfolioData.competencyGroups.map(group => `
                        <div class="glass-card flex flex-col justify-between">
                            <div>
                                <div class="flex items-center gap-3 mb-4">
                                    <div class="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500">
                                        <i class="${group.iconClass}"></i>
                                    </div>
                                    <h3 class="text-lg font-bold text-white">${group.title}</h3>
                                </div>
                                <div class="flex flex-wrap gap-2">
                                    ${group.items.map(skill => `
                                        <span class="px-3 py-1 rounded-lg bg-slate-950/70 border border-white/10 text-xs font-medium text-slate-200">${skill}</span>
                                    `).join('')}
                                </div>
                            </div>
                        </div>
                    `).join('')}

                    <div class="glass-card flex flex-col justify-between bg-slate-900/80">
                        <div>
                            <div class="flex items-center gap-3 mb-4">
                                <div class="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500">
                                    <i class="fas fa-toolbox"></i>
                                </div>
                                <h3 class="text-lg font-bold text-white">Project &amp; Workflow Tools</h3>
                            </div>
                            <p class="text-xs text-slate-400 mb-4 leading-relaxed">
                                Familiar with visual boards, documentation hubs, and task tracking workflows used to coordinate sprints and deliverables.
                            </p>
                            <div class="flex flex-wrap gap-2">
                                ${portfolioData.pmTools.map(tool => `
                                    <span class="px-3.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs font-bold text-amber-300">${tool}</span>
                                `).join('')}
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <!-- E. MANAGEMENT PORTFOLIO / PROOF OF WORK -->
            <section id="proof-of-work" class="mb-24">
                <div class="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
                    <div>
                        <span class="text-amber-500 font-bold tracking-widest text-xs uppercase mb-2 block">Artifacts, Simulations &amp; Frameworks</span>
                        <h2 class="text-3xl font-bold text-white">Management Portfolio &amp; <span class="gradient-text">Proof of Work</span></h2>
                    </div>
                    <p class="text-xs text-slate-400 max-w-md">
                        Clearly labeled management simulations, personal case studies, and learning projects—distinct from employment history.
                    </p>
                </div>

                <div class="grid lg:grid-cols-12 gap-6 items-start">
                    <div class="lg:col-span-5 space-y-3 max-h-[680px] overflow-y-auto custom-scroll pr-1">
                        ${portfolioData.proofOfWorkProjects.map(proj => {
                            const isSelected = proj.id === activeProject.id;
                            return `
                                <button type="button"
                                        data-pow-id="${proj.id}"
                                        onclick="window.selectProofProject('${proj.id}')"
                                        class="pow-tab-btn w-full text-left p-4 rounded-xl border transition ${isSelected ? 'border-amber-500/60 bg-amber-500/10 text-white' : 'border-white/10 bg-slate-900/60 text-slate-300 hover:border-amber-500/30'}">
                                    <span class="text-[10px] font-bold uppercase tracking-wider text-amber-400 block mb-1">${proj.label}</span>
                                    <div class="font-bold text-sm leading-snug text-white">${proj.title}</div>
                                </button>
                            `;
                        }).join('')}
                    </div>

                    <div id="pow-detail-panel" class="lg:col-span-7">
                        ${renderProofProjectDetail(activeProject)}
                    </div>
                </div>
            </section>

            <!-- F. CASE STUDIES SECTION -->
            <section id="case-studies" class="mb-24">
                <div class="mb-10">
                    <span class="text-amber-500 font-bold tracking-widest text-xs uppercase mb-2 block">Delivery &amp; Coordination Scenarios</span>
                    <h2 class="text-3xl font-bold text-white">Management <span class="gradient-text">Case Studies</span></h2>
                </div>

                <div class="grid md:grid-cols-2 gap-6">
                    ${portfolioData.caseStudies.map(cs => `
                        <article class="glass-card flex flex-col justify-between space-y-4">
                            <div>
                                <h3 class="text-xl font-bold text-white mb-2">${cs.title}</h3>
                                <p class="text-sm text-slate-300 leading-relaxed mb-4">${cs.context}</p>
                                <div class="space-y-3 bg-slate-950/60 p-4 rounded-xl border border-white/5 text-xs">
                                    <div>
                                        <span class="text-amber-500 font-bold uppercase tracking-wider block mb-0.5">Project Decisions</span>
                                        <p class="text-slate-300 leading-relaxed">${cs.decisions}</p>
                                    </div>
                                    <div>
                                        <span class="text-amber-500 font-bold uppercase tracking-wider block mb-0.5">Coordination &amp; Communication</span>
                                        <p class="text-slate-300 leading-relaxed">${cs.coordination}</p>
                                    </div>
                                    <div>
                                        <span class="text-amber-500 font-bold uppercase tracking-wider block mb-0.5">Risks &amp; Delivery Outcomes</span>
                                        <p class="text-slate-300 leading-relaxed">${cs.risksAndOutcomes}</p>
                                    </div>
                                </div>
                            </div>
                        </article>
                    `).join('')}
                </div>
            </section>

            <!-- G. PROFESSIONAL LEARNING & CERTIFICATIONS -->
            <section id="learning" class="mb-24">
                <div class="mb-10">
                    <span class="text-amber-500 font-bold tracking-widest text-xs uppercase mb-2 block">Continuous Growth</span>
                    <h2 class="text-3xl font-bold text-white">Professional Learning &amp; <span class="gradient-text">Certifications</span></h2>
                </div>

                <div class="grid md:grid-cols-3 gap-6">
                    <div class="glass-card">
                        <h3 class="text-lg font-bold text-white mb-3">Education &amp; Status</h3>
                        <p class="text-sm font-semibold text-amber-400">${portfolioData.learningAndCertifications.education.degree}</p>
                        <p class="text-xs text-slate-300 mt-1">${portfolioData.learningAndCertifications.education.institution} (${portfolioData.learningAndCertifications.education.period})</p>
                        <p class="text-xs text-slate-400 mt-4 leading-relaxed">${portfolioData.learningAndCertifications.completedNote}</p>
                    </div>

                    <div class="glass-card">
                        <h3 class="text-lg font-bold text-white mb-3">Planned Certifications</h3>
                        <p class="text-xs text-slate-400 mb-3">Targeted credentials on my learning roadmap (not yet held):</p>
                        <ul class="space-y-2 text-xs text-slate-300">
                            ${portfolioData.learningAndCertifications.plannedCertifications.map(cert => `
                                <li class="flex items-center gap-2"><span class="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"></span><span>${cert}</span></li>
                            `).join('')}
                        </ul>
                    </div>

                    <div class="glass-card">
                        <h3 class="text-lg font-bold text-white mb-3">Practical Management Development</h3>
                        <ul class="space-y-2.5 text-xs text-slate-300 leading-relaxed">
                            ${portfolioData.learningAndCertifications.ongoingDevelopment.map(item => `
                                <li class="flex items-start gap-2"><span class="text-amber-500 font-bold">•</span><span>${item}</span></li>
                            `).join('')}
                        </ul>
                    </div>
                </div>
            </section>

            <!-- H. TECHNICAL FOUNDATION (CONCISE SUPPORTING SECTION) -->
            <section id="technical-foundation" class="mb-24">
                <div class="glass-card p-7">
                    <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                        <div>
                            <span class="text-amber-500 font-bold tracking-widest text-xs uppercase mb-1 block">Engineering Context</span>
                            <h2 class="text-2xl font-bold text-white">Technical <span class="gradient-text">Foundation</span></h2>
                        </div>
                        <p class="text-sm text-slate-300 font-medium max-w-xl">
                            "${portfolioData.technicalFoundation.statement}"
                        </p>
                    </div>

                    <div class="flex flex-wrap gap-2 mb-6">
                        ${portfolioData.technicalFoundation.skills.map(tech => `
                            <span class="px-3 py-1 rounded-full bg-slate-950/70 border border-white/10 text-xs font-medium text-slate-300">${tech}</span>
                        `).join('')}
                    </div>

                    <div class="grid md:grid-cols-3 gap-4 pt-4 border-t border-white/10">
                        ${portfolioData.technicalFoundation.referenceProjects.map(ref => `
                            <div class="bg-slate-950/50 p-4 rounded-xl border border-white/5">
                                <h3 class="text-sm font-bold text-white mb-1">${ref.title}</h3>
                                <p class="text-xs text-slate-400 leading-relaxed">${ref.summary}</p>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </section>

            <!-- I. BLOG / KNOWLEDGE SHARING & ENDORSEMENTS -->
            <div class="grid lg:grid-cols-2 gap-8 mb-24">
                <div class="glass-card flex flex-col justify-between h-[520px]">
                    <div class="flex justify-between items-center mb-6">
                        <div>
                            <h2 class="text-2xl font-bold text-white">Knowledge <span class="gradient-text">Sharing</span></h2>
                            <p class="text-xs text-slate-400 mt-0.5">Articles on DEV.to — expanding into delivery, Agile &amp; leadership</p>
                        </div>
                        <button type="button" data-nav="blog-list" class="text-amber-500 hover:underline cursor-pointer font-bold text-xs uppercase tracking-wider shrink-0 bg-transparent border-0">
                            View All
                        </button>
                    </div>
                    <div class="scroll-container custom-scroll overflow-y-auto flex-1 pr-2">
                        <div id="home-articles-list" class="space-y-4"></div>
                    </div>
                </div>

                <div class="glass-card flex flex-col justify-between h-[520px]">
                    <div class="flex justify-between items-center mb-6">
                        <h2 class="text-2xl font-bold text-white">Peer <span class="gradient-text">Endorsements</span></h2>
                        <span class="text-xs text-slate-400 flex items-center gap-1 font-medium">
                            <i class="fas fa-shield-alt text-amber-500"></i> LinkedIn Verified
                        </span>
                    </div>

                    <div class="scroll-container custom-scroll overflow-y-auto flex-1 pr-2">
                        <div class="space-y-4">
                            ${portfolioData.testimonials.map(t => `
                                <div class="p-4 bg-slate-900/60 rounded-xl border-l-4 border-l-amber-500 border border-white/5 flex flex-col justify-between gap-3">
                                    <p class="text-slate-300 text-sm italic leading-relaxed">"${t.text}"</p>
                                    <div class="flex items-center justify-between pt-2 border-t border-white/5">
                                        <div class="flex items-center gap-3">
                                            <div class="h-8 w-8 bg-amber-500 rounded-full flex items-center justify-center font-bold text-black text-xs shrink-0">${t.name.charAt(0)}</div>
                                            <div>
                                                <h3 class="text-sm font-bold text-white leading-none mb-1">${t.name}</h3>
                                                <p class="text-[11px] text-slate-400">${t.title}</p>
                                            </div>
                                        </div>
                                        <a href="${t.linkedInUrl}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg bg-sky-950/50 border border-sky-500/30 text-sky-400 hover:bg-sky-500 hover:text-white transition text-[11px] font-semibold flex items-center gap-1.5 shrink-0">
                                            <i class="fab fa-linkedin text-xs"></i> Verify
                                        </a>
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                </div>
            </div>

            <!-- CONTACT SECTION -->
            <section id="contact" class="mb-12">
                <div class="glass-card p-8 md:p-10">
                    <div class="grid md:grid-cols-2 gap-8 items-start">
                        <div>
                            <span class="text-amber-500 font-bold tracking-widest text-xs uppercase mb-2 block">Get in Touch</span>
                            <h2 class="text-3xl font-bold text-white mb-3">Let's Connect on <span class="gradient-text">Delivery &amp; Leadership</span></h2>
                            <p class="text-slate-300 text-sm leading-relaxed mb-6">
                                Open to discussions around IT Project Manager, Technical Project Manager, Delivery Manager, Technical Delivery Manager, Agile Delivery Lead, and Scrum Master opportunities.
                            </p>
                            <div class="space-y-2.5 text-sm text-slate-300">
                                <p><i class="fas fa-envelope text-amber-500 mr-2.5"></i> <a href="mailto:${portfolioData.email}" class="hover:text-amber-400">${portfolioData.email}</a></p>
                                <p><i class="fas fa-phone text-amber-500 mr-2.5"></i> <span>${portfolioData.phone}</span></p>
                            </div>
                        </div>

                        <form id="contact-form" class="space-y-4">
                            <div>
                                <label for="contact-name" class="block text-xs font-semibold text-slate-300 mb-1">Your Name</label>
                                <input id="contact-name" type="text" required placeholder="Jane Doe" class="w-full bg-slate-950/80 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500">
                            </div>
                            <div>
                                <label for="contact-role" class="block text-xs font-semibold text-slate-300 mb-1">Role / Topic</label>
                                <input id="contact-role" type="text" value="Technical Project / Delivery Management Opportunity" class="w-full bg-slate-950/80 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500">
                            </div>
                            <div>
                                <label for="contact-message" class="block text-xs font-semibold text-slate-300 mb-1">Message</label>
                                <textarea id="contact-message" rows="3" required placeholder="Share role details or project context..." class="w-full bg-slate-950/80 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"></textarea>
                            </div>
                            <button type="submit" class="btn-gold w-full sm:w-auto border-0 cursor-pointer">Send Inquiry</button>
                        </form>
                    </div>
                </div>
            </section>

        </div>

        ${renderFooter()}
    `;

    renderHomeArticlesWidget();
    const contactForm = document.getElementById('contact-form');
    if (contactForm) {
        contactForm.addEventListener('submit', window.handleContactSubmit);
    }
}

// ARTICLES FILTERING & PAGINATION
function filterArticles() {
    const query = window.articleState.searchQuery.toLowerCase().trim();
    const selectedTag = window.articleState.selectedTag.toLowerCase();

    return allArticles.filter(article => {
        const matchesQuery = !query ||
            article.title.toLowerCase().includes(query) ||
            (article.description && article.description.toLowerCase().includes(query)) ||
            (article.tags && article.tags.some(t => t.includes(query)));

        const matchesTag = selectedTag === "all" ||
            (article.tags && article.tags.includes(selectedTag));

        return matchesQuery && matchesTag;
    });
}

window.handleSearchInput = function(e) {
    window.articleState.searchQuery = e.target.value;
    window.articleState.currentPage = 1;
    updateArticlesGridUI();
};

window.handleTagSelect = function(tag) {
    window.articleState.selectedTag = tag;
    window.articleState.currentPage = 1;
    updateArticlesGridUI();
};

window.handlePageChange = function(newPage) {
    window.articleState.currentPage = newPage;
    updateArticlesGridUI();
    window.scrollTo({ top: 180, behavior: 'smooth' });
};

function renderTagFilters() {
    const filterBar = document.getElementById('articles-tag-filters');
    if (!filterBar) return;

    const tagsSet = new Set();
    allArticles.forEach(article => {
        if (Array.isArray(article.tags)) {
            article.tags.forEach(t => tagsSet.add(String(t).toLowerCase().trim()));
        }
    });
    const uniqueTags = Array.from(tagsSet).sort();

    filterBar.innerHTML = `
        <span class="text-xs text-slate-500 font-semibold mr-1">Filter Tag:</span>
        <button type="button" data-tag="all" class="tag-btn px-3.5 py-1.5 rounded-full text-xs font-semibold transition bg-amber-500 text-black shadow-lg shadow-amber-500/20">
            All
        </button>
        ${uniqueTags.map(tag => `
            <button type="button" data-tag="${tag}" class="tag-btn px-3.5 py-1.5 rounded-full text-xs font-semibold transition bg-slate-900/80 text-slate-400 hover:text-white border border-white/10">
                #${tag}
            </button>
        `).join('')}
    `;

    filterBar.querySelectorAll('.tag-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            window.handleTagSelect(btn.getAttribute('data-tag'));
        });
    });
}

function updateArticlesGridUI() {
    const filtered = filterArticles();
    const totalPages = Math.ceil(filtered.length / window.articleState.itemsPerPage) || 1;

    if (window.articleState.currentPage > totalPages) {
        window.articleState.currentPage = totalPages;
    }

    const startIndex = (window.articleState.currentPage - 1) * window.articleState.itemsPerPage;
    const paginatedArticles = filtered.slice(startIndex, startIndex + window.articleState.itemsPerPage);

    const gridContainer = document.getElementById('articles-grid-container');
    if (gridContainer) {
        if (paginatedArticles.length === 0) {
            gridContainer.innerHTML = `
                <div class="col-span-full py-16 text-center glass-card">
                    <i class="fas fa-search-minus text-4xl text-amber-500/60 mb-3"></i>
                    <h3 class="text-xl font-bold text-white mb-1">No articles found</h3>
                    <p class="text-slate-400 text-sm">Try tweaking your search term or selecting another tag filter.</p>
                </div>
            `;
        } else {
            gridContainer.innerHTML = paginatedArticles.map(b => `
                <a href="${b.url}" target="_blank" rel="noopener noreferrer" class="glass-card flex flex-col justify-between cursor-pointer group hover:border-amber-500/50 transition h-full">
                    <div>
                        ${b.cover_image ? `<img src="${b.cover_image}" alt="Article Cover" class="w-full h-36 object-cover rounded-lg mb-4 border border-white/5">` : ''}
                        <span class="text-amber-500 text-[11px] font-bold uppercase tracking-wider block mb-2">${b.date} • ${b.reading_time_minutes} min read</span>
                        <h2 class="text-lg font-bold text-white mb-2 group-hover:text-amber-500 transition leading-snug">${b.title}</h2>
                        ${b.description ? `<p class="text-slate-400 text-xs line-clamp-3 mb-4 leading-relaxed">${b.description}</p>` : ''}
                    </div>
                    <div>
                        <div class="flex flex-wrap gap-1.5 mb-4">
                            ${b.tags.map(t => `<span class="bg-slate-900 text-slate-400 px-2 py-0.5 rounded text-[10px] font-mono border border-white/5">#${t}</span>`).join('')}
                        </div>
                        <div class="text-amber-500 text-xs font-bold uppercase tracking-widest flex items-center gap-1.5 pt-2 border-t border-white/5">
                            Read on Dev.to <i class="fas fa-external-link-alt text-[10px]"></i>
                        </div>
                    </div>
                </a>
            `).join('');
        }
    }

    document.querySelectorAll('.tag-btn').forEach(btn => {
        const tagValue = btn.getAttribute('data-tag');
        if (tagValue === window.articleState.selectedTag) {
            btn.className = "tag-btn px-3.5 py-1.5 rounded-full text-xs font-semibold transition bg-amber-500 text-black shadow-lg shadow-amber-500/20";
        } else {
            btn.className = "tag-btn px-3.5 py-1.5 rounded-full text-xs font-semibold transition bg-slate-900/80 text-slate-400 hover:text-white border border-white/10";
        }
    });

    const paginationContainer = document.getElementById('articles-pagination');
    if (paginationContainer) {
        if (totalPages <= 1) {
            paginationContainer.innerHTML = '';
        } else {
            let pageBtns = '';
            for (let i = 1; i <= totalPages; i++) {
                const isActive = i === window.articleState.currentPage;
                pageBtns += `
                    <button type="button" data-page="${i}" class="page-num-btn w-9 h-9 rounded-lg text-xs font-bold transition ${isActive ? 'bg-amber-500 text-black' : 'bg-slate-900 border border-white/10 text-slate-300 hover:border-amber-500/50'}">
                        ${i}
                    </button>
                `;
            }

            paginationContainer.innerHTML = `
                <div class="flex items-center justify-center gap-2 mt-12">
                    <button type="button" id="prev-page-btn" ${window.articleState.currentPage === 1 ? 'disabled' : ''} class="px-3.5 h-9 rounded-lg text-xs font-bold bg-slate-900 border border-white/10 text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:border-amber-500/50 transition">
                        <i class="fas fa-chevron-left mr-1"></i> Prev
                    </button>
                    ${pageBtns}
                    <button type="button" id="next-page-btn" ${window.articleState.currentPage === totalPages ? 'disabled' : ''} class="px-3.5 h-9 rounded-lg text-xs font-bold bg-slate-900 border border-white/10 text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:border-amber-500/50 transition">
                        Next <i class="fas fa-chevron-right ml-1"></i>
                    </button>
                </div>
            `;

            document.getElementById('prev-page-btn')?.addEventListener('click', () => {
                if (window.articleState.currentPage > 1) window.handlePageChange(window.articleState.currentPage - 1);
            });
            document.getElementById('next-page-btn')?.addEventListener('click', () => {
                if (window.articleState.currentPage < totalPages) window.handlePageChange(window.articleState.currentPage + 1);
            });
            paginationContainer.querySelectorAll('.page-num-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    window.handlePageChange(Number(btn.getAttribute('data-page')));
                });
            });
        }
    }
}

// FULL ARTICLES PAGE VIEW
function renderBlogList() {
    app.innerHTML = `
        <div class="max-w-6xl mx-auto px-6 min-h-[70vh]">

            <div class="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
                <div>
                    <h1 class="text-3xl md:text-4xl font-extrabold text-white mb-2">Knowledge <span class="gradient-text">Sharing</span></h1>
                    <p class="text-slate-400 text-sm">Articles and notes spanning software engineering, architecture, delivery, and leadership.</p>
                </div>

                <div class="flex items-center gap-4 w-full md:w-auto">
                    <div class="relative w-full md:w-72">
                        <i class="fas fa-search absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 text-xs"></i>
                        <input id="article-search-input"
                               type="text"
                               value="${window.articleState.searchQuery}"
                               placeholder="Search articles..."
                               class="w-full bg-slate-900/90 border border-white/10 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500/60 transition">
                    </div>

                    <button type="button" data-nav="home" class="text-amber-500 cursor-pointer font-bold uppercase tracking-wider text-xs hover:underline flex items-center gap-2 shrink-0 bg-transparent border-0">
                        <i class="fas fa-arrow-left"></i> Home
                    </button>
                </div>
            </div>

            <div id="articles-tag-filters" class="mb-8 flex flex-wrap items-center gap-2"></div>
            <div id="articles-grid-container" class="grid md:grid-cols-2 lg:grid-cols-3 gap-6"></div>
            <div id="articles-pagination"></div>

        </div>

        ${renderFooter()}
    `;

    const searchInput = document.getElementById('article-search-input');
    if (searchInput) {
        searchInput.addEventListener('input', window.handleSearchInput);
    }

    renderTagFilters();
    updateArticlesGridUI();
}

// Delegated listeners for top nav & dynamic buttons
document.addEventListener('click', (e) => {
    const navBtn = e.target.closest('[data-nav]');
    if (navBtn) {
        window.navigate(navBtn.getAttribute('data-nav'));
        return;
    }

    const scrollBtn = e.target.closest('[data-scroll]');
    if (scrollBtn) {
        window.scrollToSection(scrollBtn.getAttribute('data-scroll'));
        return;
    }

    if (e.target.closest('[data-scroll-top="true"]')) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
});

// INITIAL STARTUP
renderHome();
syncDevToArticles();