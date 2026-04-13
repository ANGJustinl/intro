import { createTimeline, stagger } from 'animejs';
import './style.css';
import { AnimeHomeSceneController } from './scene/AnimeHomeSceneController.ts';
import {
  COMPACT_BREAKPOINT,
  RESUME_CONTENT,
  THEME_PALETTE,
} from './scene/scene-config.ts';
import { clamp, smoothStep } from './scene/math.ts';
import { getSceneLayout, getSceneRevealPhase } from './scene/reveal.ts';
import type { ScrollState } from './scene/types.ts';

const app = document.querySelector<HTMLDivElement>('#app');

if (!app) {
  throw new Error('App root #app was not found.');
}

const renderTitle = (lines: string[], introClass = '') =>
  lines
    .map(
      (line) =>
        `<span class="title-line${introClass ? ` ${introClass}` : ''}">${line}</span>`,
    )
    .join('');

const renderNav = () =>
  RESUME_CONTENT.identity.nav
    .map((item) => `<a href="${item.href}">${item.label}</a>`)
    .join('');

const renderPracticeCards = () =>
  RESUME_CONTENT.practice.items
    .map(
      (item) => `
        <article class="practice-card">
          <span class="practice-card__period">${item.period}</span>
          <h3 class="practice-card__title">${item.title}</h3>
          <p class="practice-card__body">${item.body}</p>
          <div class="practice-card__tags">
            ${item.tags.map((tag) => `<span class="practice-card__tag">${tag}</span>`).join('')}
          </div>
        </article>
      `,
    )
    .join('');

const renderContacts = () =>
  RESUME_CONTENT.atlas.contacts
    .map(
      (item) => `
        <a class="contact-chip" href="${item.href}"${item.external ? ' target="_blank" rel="noreferrer"' : ''}>
          <span class="contact-chip__label">${item.label}</span>
          <span class="contact-chip__caption">${item.caption}</span>
        </a>
      `,
    )
    .join('');

const renderCatalogue = () =>
  RESUME_CONTENT.catalogue.items
    .map(
      (item) => `
        <li class="catalogue-panel__item">
          <span class="catalogue-panel__dot" style="--dot:${item.color}"></span>
          <span class="catalogue-panel__label">${item.label}</span>
          <strong class="catalogue-panel__value">${item.value}</strong>
          <span class="catalogue-panel__detail">${item.detail}</span>
        </li>
      `,
    )
    .join('');

app.innerHTML = `
  <div
    class="site-shell"
    data-chapter="hero"
    data-theme="dark"
    data-scene-reveal="intro2d"
    data-scene-layout="desktop"
  >
    <header class="site-header">
      <a class="brand-mark" href="#hero-track">
        <span class="brand-mark__lead">${RESUME_CONTENT.identity.markLeading}</span>
        <span class="brand-mark__trail">${RESUME_CONTENT.identity.markTrailing}</span>
        <span class="brand-mark__role">${RESUME_CONTENT.identity.role}</span>
      </a>
      <nav class="site-nav" aria-label="Primary">
        ${renderNav()}
      </nav>
    </header>

    <div class="copy-layer">
      <section class="copy-panel copy-panel--hero">
        <div class="copy-panel__inner copy-panel__inner--hero">
          <p class="eyebrow js-intro">${RESUME_CONTENT.hero.eyebrow}</p>
          <h1 class="hero-title">
            ${renderTitle(RESUME_CONTENT.hero.titleLines, 'js-intro')}
          </h1>
          <p class="hero-role js-intro">${RESUME_CONTENT.hero.roleLine}</p>
          <p class="hero-subcopy js-intro">${RESUME_CONTENT.hero.body}</p>
          <div class="hero-actions js-intro">
            <a class="cta-chip cta-chip--primary" href="${RESUME_CONTENT.hero.primaryCta.href}">${RESUME_CONTENT.hero.primaryCta.label}</a>
            <a class="cta-chip cta-chip--secondary" href="${RESUME_CONTENT.hero.secondaryCta.href}">${RESUME_CONTENT.hero.secondaryCta.label}</a>
          </div>
        </div>
      </section>

      <section class="copy-panel copy-panel--toolbox">
        <div class="copy-panel__inner copy-panel__inner--wide">
          <p class="eyebrow">${RESUME_CONTENT.practice.eyebrow}</p>
          <h2 class="section-title">${renderTitle(RESUME_CONTENT.practice.titleLines)}</h2>
          <p class="section-copy">${RESUME_CONTENT.practice.body}</p>
          <div class="practice-grid">
            ${renderPracticeCards()}
          </div>
        </div>
      </section>

      <section class="copy-panel copy-panel--modular">
        <div class="copy-panel__inner copy-panel__inner--wide">
          <p class="eyebrow">${RESUME_CONTENT.atlas.eyebrow}</p>
          <h2 class="section-title">${renderTitle(RESUME_CONTENT.atlas.titleLines)}</h2>
          <p class="section-copy">${RESUME_CONTENT.atlas.body}</p>
          <div class="contact-actions">
            ${renderContacts()}
          </div>
        </div>
      </section>

      <aside class="profile-note" aria-hidden="true">
        <span class="profile-note__label">${RESUME_CONTENT.hero.note.label}</span>
        <strong class="profile-note__value">${RESUME_CONTENT.hero.note.value}</strong>
        <span class="profile-note__detail">${RESUME_CONTENT.hero.note.detail}</span>
      </aside>

      <aside class="catalogue-panel" aria-hidden="true">
        <div class="catalogue-panel__header">
          <span>${RESUME_CONTENT.catalogue.label}</span>
          <strong>${RESUME_CONTENT.catalogue.value}</strong>
        </div>
        <ul class="catalogue-panel__list">
          ${renderCatalogue()}
        </ul>
      </aside>

      <div class="observation-rail" aria-hidden="true">
        <div class="observation-rail__track">
          <span class="observation-rail__label">${RESUME_CONTENT.rail.label}</span>
          ${Array.from({ length: RESUME_CONTENT.rail.ticks }, () => '<span class="observation-rail__tick"></span>').join('')}
          <span class="observation-rail__thumb"></span>
        </div>
      </div>

      <div class="fallback-stage" aria-hidden="true">
        <div class="fallback-stage__plate fallback-stage__plate--outer"></div>
        <div class="fallback-stage__plate fallback-stage__plate--inner"></div>
        <div class="fallback-stage__signal"></div>
      </div>
    </div>

    <main class="scroll-layer">
      <section id="hero-track" class="scroll-section scroll-section--hero">
        <div class="scroll-section__label">
          <span>${RESUME_CONTENT.sectionMarkers.hero}</span>
          <span>00</span>
        </div>
      </section>
      <section id="focus-track" class="scroll-section scroll-section--focus">
        <div class="scroll-section__label">
          <span>${RESUME_CONTENT.sectionMarkers.focus}</span>
          <span>01</span>
        </div>
      </section>
      <section id="toolbox-track" class="scroll-section scroll-section--toolbox">
        <div class="scroll-section__label">
          <span>${RESUME_CONTENT.sectionMarkers.toolbox}</span>
          <span>02</span>
        </div>
      </section>
      <section id="modular-track" class="scroll-section scroll-section--modular">
        <div class="scroll-section__label">
          <span>${RESUME_CONTENT.sectionMarkers.modular}</span>
          <span>03</span>
        </div>
      </section>
      <div class="section-spacer"></div>
    </main>

    <div id="engine" class="engine-layer" aria-hidden="true"></div>
  </div>
`;

const shell = app.querySelector<HTMLElement>('.site-shell');
const engineRoot = app.querySelector<HTMLElement>('#engine');
const heroPanel = app.querySelector<HTMLElement>('.copy-panel--hero');
const toolboxPanel = app.querySelector<HTMLElement>('.copy-panel--toolbox');
const modularPanel = app.querySelector<HTMLElement>('.copy-panel--modular');
const profileNote = app.querySelector<HTMLElement>('.profile-note');
const cataloguePanel = app.querySelector<HTMLElement>('.catalogue-panel');
const observationRail = app.querySelector<HTMLElement>('.observation-rail');
const introTargets = Array.from(app.querySelectorAll<HTMLElement>('.js-intro'));

if (
  !shell ||
  !engineRoot ||
  !heroPanel ||
  !toolboxPanel ||
  !modularPanel ||
  !profileNote ||
  !cataloguePanel ||
  !observationRail
) {
  throw new Error('One or more required DOM nodes were not created.');
}

shell.style.setProperty('--hero-bg', THEME_PALETTE.heroDark.bg);
shell.style.setProperty('--hero-ink', THEME_PALETTE.heroDark.ink);
shell.style.setProperty('--hero-soft-ink', THEME_PALETTE.heroDark.softInk);
shell.style.setProperty('--hero-line', THEME_PALETTE.heroDark.line);
shell.style.setProperty('--hero-accent', THEME_PALETTE.heroDark.accent);
shell.style.setProperty('--hero-accent-soft', THEME_PALETTE.heroDark.accentSoft);
shell.style.setProperty('--blueprint-bg', THEME_PALETTE.blueprintLight.bg);
shell.style.setProperty('--blueprint-ink', THEME_PALETTE.blueprintLight.ink);
shell.style.setProperty('--blueprint-soft-ink', THEME_PALETTE.blueprintLight.softInk);
shell.style.setProperty('--blueprint-line', THEME_PALETTE.blueprintLight.line);
shell.style.setProperty('--blueprint-accent', THEME_PALETTE.blueprintLight.accent);
shell.style.setProperty('--panel-bg', THEME_PALETTE.modularLight.panel);
shell.style.setProperty('--panel-ink', THEME_PALETTE.modularLight.panelInk);
shell.style.setProperty('--panel-soft-ink', THEME_PALETTE.modularLight.panelSoftInk);

const reducedMotionMedia = window.matchMedia('(prefers-reduced-motion: reduce)');
const compactMedia = window.matchMedia(`(max-width: ${COMPACT_BREAKPOINT}px)`);

let sceneController: AnimeHomeSceneController | null = null;

try {
  sceneController = new AnimeHomeSceneController();
  sceneController.setState({
    chapter: 'hero',
    progress: 0,
    reducedMotion: reducedMotionMedia.matches,
    reveal: 'intro2d',
  });
  sceneController.mount(engineRoot);
  engineRoot.classList.add('is-ready');
} catch (error) {
  console.warn('Falling back to static hero stage.', error);
  shell.classList.add('scene-fallback');
}

if (!reducedMotionMedia.matches) {
  createTimeline({
    defaults: {
      duration: 1000,
      ease: 'outExpo',
    },
  })
    .add(
      introTargets,
      {
        opacity: [0, 1],
        translateY: ['34px', '0px'],
      },
      stagger(90),
    )
    .init();
} else {
  introTargets.forEach((target) => {
    target.style.opacity = '1';
    target.style.transform = 'translateY(0px)';
  });
}

const updateCopyPanels = (progress: number) => {
  const heroOpacity = 1 - smoothStep(0.14, 0.4, progress);
  const toolboxOpacity =
    smoothStep(0.42, 0.58, progress) * (1 - smoothStep(0.74, 0.86, progress));
  const modularOpacity = smoothStep(0.76, 0.9, progress);
  const profileOpacity = 1 - smoothStep(0.28, 0.46, progress);
  const railOpacity = smoothStep(0.44, 0.58, progress);
  const catalogueOpacity = smoothStep(0.72, 0.86, progress);

  heroPanel.style.opacity = heroOpacity.toFixed(3);
  heroPanel.style.transform = `translate3d(0, ${(-36 * smoothStep(0.12, 0.42, progress)).toFixed(2)}px, 0)`;

  toolboxPanel.style.opacity = toolboxOpacity.toFixed(3);
  toolboxPanel.style.transform = `translate3d(0, ${(48 * (1 - toolboxOpacity)).toFixed(2)}px, 0)`;

  modularPanel.style.opacity = modularOpacity.toFixed(3);
  modularPanel.style.transform = `translate3d(0, ${(42 * (1 - modularOpacity)).toFixed(2)}px, 0)`;

  profileNote.style.opacity = profileOpacity.toFixed(3);
  profileNote.style.transform = `translate3d(0, ${(18 * (1 - profileOpacity)).toFixed(2)}px, 0)`;

  observationRail.style.opacity = railOpacity.toFixed(3);
  observationRail.style.transform = `translate3d(0, ${(14 * (1 - railOpacity)).toFixed(2)}px, 0)`;

  cataloguePanel.style.opacity = catalogueOpacity.toFixed(3);
  cataloguePanel.style.transform = `translate3d(0, ${(20 * (1 - catalogueOpacity)).toFixed(2)}px, 0)`;
};

const updateSceneState = () => {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const progress = clamp(window.scrollY / maxScroll);
  const chapter: ScrollState['chapter'] =
    progress < 0.48 ? 'hero' : progress < 0.8 ? 'toolbox' : 'modular';
  const compact = compactMedia.matches;
  const reducedMotion = reducedMotionMedia.matches;
  const theme = progress < 0.43 ? 'dark' : 'light';
  const reveal = getSceneRevealPhase(progress);
  const layout = getSceneLayout(window.innerWidth);

  shell.dataset.chapter = chapter;
  shell.dataset.theme = theme;
  shell.dataset.viewport = compact ? 'compact' : 'desktop';
  shell.dataset.motion = reducedMotion ? 'reduced' : 'full';
  shell.dataset.sceneReveal = reveal;
  shell.dataset.sceneLayout = layout;
  shell.style.setProperty('--scene-progress', progress.toFixed(3));
  shell.style.setProperty('--toolbox-progress', clamp((progress - 0.44) / 0.26).toFixed(3));
  shell.style.setProperty('--modular-progress', clamp((progress - 0.74) / 0.24).toFixed(3));
  updateCopyPanels(progress);

  sceneController?.setState({
    chapter,
    progress,
    reducedMotion,
    reveal,
  });
};

const handleResize = () => {
  sceneController?.resize({
    width: window.innerWidth,
    height: window.innerHeight,
  });
  updateSceneState();
};

const cleanup = () => {
  window.removeEventListener('scroll', updateSceneState);
  window.removeEventListener('resize', handleResize);
  reducedMotionMedia.removeEventListener('change', handleResize);
  compactMedia.removeEventListener('change', handleResize);
  sceneController?.dispose();
};

window.addEventListener('scroll', updateSceneState, { passive: true });
window.addEventListener('resize', handleResize);
reducedMotionMedia.addEventListener('change', handleResize);
compactMedia.addEventListener('change', handleResize);

handleResize();
updateSceneState();

if (import.meta.hot) {
  import.meta.hot.dispose(cleanup);
}
