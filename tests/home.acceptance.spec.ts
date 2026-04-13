import { expect, test } from '@playwright/test';

const allowedWarnings = [
  /Automatic fallback to software WebGL/i,
  /GPU stall due to ReadPixels/i,
  /CONTEXT_LOST_WEBGL/i,
];

type RuntimeState = {
  chapter: string | null;
  theme: string | null;
  viewport: string | null;
  motion: string | null;
  sceneReveal: string | null;
  sceneLayout: string | null;
  sceneProgress: string;
  toolboxProgress: string;
  modularProgress: string;
  heroOpacity: string | null;
  toolboxOpacity: string | null;
  modularOpacity: string | null;
  engineReady: boolean;
  blueprintOpacity: string | null;
  loaderOpacity: string | null;
  loaderArcCount: number;
  loaderBarCount: number;
  stageCanvasOpacity: string | null;
  visibleCallouts: number;
  visibleMetrics: number;
  catalogueOpacity: string | null;
  profileNoteOpacity: string | null;
  brandText: string | null;
  heroText: string | null;
  toolboxText: string | null;
  modularText: string | null;
  catalogueText: string | null;
  practiceCards: number;
  contactActions: number;
  hasLegacyProductLanguage: boolean;
};

const collectDiagnostics = async (page: Parameters<typeof test>[0]['page']) => {
  const pageErrors: string[] = [];
  const consoleMessages: { type: string; text: string }[] = [];

  page.on('pageerror', (error) => {
    pageErrors.push(String(error));
  });

  page.on('console', (message) => {
    consoleMessages.push({
      type: message.type(),
      text: message.text(),
    });
  });

  return {
    pageErrors,
    consoleMessages,
  };
};

const readState = async (
  page: Parameters<typeof test>[0]['page'],
): Promise<RuntimeState> =>
  page.evaluate(() => {
    const shell = document.querySelector<HTMLElement>('.site-shell');
    const hero = document.querySelector<HTMLElement>('.copy-panel--hero');
    const toolbox = document.querySelector<HTMLElement>('.copy-panel--toolbox');
    const modular = document.querySelector<HTMLElement>('.copy-panel--modular');
    const blueprint = document.querySelector<SVGSVGElement>('.engine-blueprint');
    const loader = document.querySelector<SVGSVGElement>('.engine-loader');
    const canvas = document.querySelector<HTMLCanvasElement>('.engine-canvas');
    const callouts = [...document.querySelectorAll<SVGGElement>('.engine-hud__callout')];
    const metrics = [...document.querySelectorAll<SVGGElement>('.engine-hud__metric')];
    const cataloguePanel = document.querySelector('.catalogue-panel');
    const profileNote = document.querySelector('.profile-note');
    const practiceCards = document.querySelectorAll('.practice-card').length;
    const contactActions = document.querySelectorAll('.contact-chip').length;
    const visibleCallouts = callouts.filter(
      (entry) => Number.parseFloat(getComputedStyle(entry).opacity) > 0.24,
    ).length;
    const visibleMetrics = metrics.filter(
      (entry) => Number.parseFloat(getComputedStyle(entry).opacity) > 0.24,
    ).length;

    return {
      chapter: shell?.dataset.chapter ?? null,
      theme: shell?.dataset.theme ?? null,
      viewport: shell?.dataset.viewport ?? null,
      motion: shell?.dataset.motion ?? null,
      sceneReveal: shell?.dataset.sceneReveal ?? null,
      sceneLayout: shell?.dataset.sceneLayout ?? null,
      sceneProgress: getComputedStyle(shell as Element).getPropertyValue('--scene-progress').trim(),
      toolboxProgress: getComputedStyle(shell as Element).getPropertyValue('--toolbox-progress').trim(),
      modularProgress: getComputedStyle(shell as Element).getPropertyValue('--modular-progress').trim(),
      heroOpacity: hero ? getComputedStyle(hero).opacity : null,
      toolboxOpacity: toolbox ? getComputedStyle(toolbox).opacity : null,
      modularOpacity: modular ? getComputedStyle(modular).opacity : null,
      engineReady: document.querySelector('#engine')?.classList.contains('is-ready') ?? false,
      blueprintOpacity: blueprint ? getComputedStyle(blueprint).opacity : null,
      loaderOpacity: loader ? getComputedStyle(loader).opacity : null,
      loaderArcCount: document.querySelectorAll('.engine-loader__arc').length,
      loaderBarCount: document.querySelectorAll('.engine-loader__bar').length,
      stageCanvasOpacity: canvas ? getComputedStyle(canvas).opacity : null,
      visibleCallouts,
      visibleMetrics,
      catalogueOpacity: cataloguePanel
        ? getComputedStyle(cataloguePanel as Element).opacity
        : null,
      profileNoteOpacity: profileNote
        ? getComputedStyle(profileNote as Element).opacity
        : null,
      brandText: document.querySelector('.brand-mark')?.textContent?.trim() ?? null,
      heroText: hero?.textContent?.trim() ?? null,
      toolboxText: toolbox?.textContent?.trim() ?? null,
      modularText: modular?.textContent?.trim() ?? null,
      catalogueText: cataloguePanel?.textContent?.trim() ?? null,
      practiceCards,
      contactActions,
      hasLegacyProductLanguage:
        /bundle size|\bkb\b|sponsor|docs|easings|all-in-one animation engine/i.test(
          document.body.innerText,
        ),
    };
  });

const assertDiagnostics = (
  diagnostics: Awaited<ReturnType<typeof collectDiagnostics>>,
) => {
  const unexpectedConsole = diagnostics.consoleMessages.filter((message) => {
    if (message.type === 'warning') {
      return !allowedWarnings.some((pattern) => pattern.test(message.text));
    }

    return message.type === 'error';
  });

  expect(
    {
      pageErrors: diagnostics.pageErrors,
      unexpectedConsole,
    },
    'unexpected browser runtime errors',
  ).toEqual({
    pageErrors: [],
    unexpectedConsole: [],
  });
};

test('captures intro blueprint, handoff, exploded, and atlas states on desktop', async ({
  page,
}, testInfo) => {
  const diagnostics = await collectDiagnostics(page);

  await page.setViewportSize({ width: 1600, height: 1200 });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1400);

  const hero = await readState(page);
  await page.screenshot({
    path: testInfo.outputPath('desktop-intro-blueprint.png'),
  });

  await page.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight * 0.32);
  });
  await page.waitForTimeout(900);

  const handoff = await readState(page);
  await page.screenshot({
    path: testInfo.outputPath('desktop-handoff.png'),
  });

  await page.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight * 0.58);
  });
  await page.waitForTimeout(900);

  const practice = await readState(page);
  await page.screenshot({
    path: testInfo.outputPath('desktop-exploded.png'),
  });

  await page.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight * 0.9);
  });
  await page.waitForTimeout(900);

  const atlas = await readState(page);
  await page.screenshot({
    path: testInfo.outputPath('desktop-atlas-recomposed.png'),
  });

  expect(hero.chapter).toBe('hero');
  expect(hero.theme).toBe('dark');
  expect(hero.sceneReveal).toBe('intro2d');
  expect(hero.sceneLayout).toBe('desktop');
  expect(hero.engineReady).toBe(true);
  expect(Number(hero.heroOpacity)).toBeGreaterThan(0.9);
  expect(Number(hero.toolboxOpacity)).toBeLessThan(0.12);
  expect(hero.loaderArcCount).toBeGreaterThanOrEqual(6);
  expect(hero.loaderBarCount).toBeGreaterThanOrEqual(20);
  expect(Number(hero.loaderOpacity)).toBeGreaterThan(0.08);
  expect(Number(hero.stageCanvasOpacity)).toBeLessThan(0.3);
  expect(hero.visibleCallouts).toBe(0);
  expect(hero.visibleMetrics).toBe(0);
  expect(Number(hero.profileNoteOpacity)).toBeGreaterThan(0.4);
  expect(hero.brandText).toContain('Aster');
  expect(hero.heroText).toContain('Creative frontend engineer');

  expect(handoff.chapter).toBe('hero');
  expect(['handoff', 'assembled']).toContain(handoff.sceneReveal);
  expect(Number(handoff.loaderOpacity)).toBeLessThan(0.4);
  expect(handoff.visibleCallouts).toBe(0);

  expect(practice.chapter).toBe('toolbox');
  expect(practice.theme).toBe('light');
  expect(practice.sceneReveal).toBe('exploded');
  expect(Number.parseFloat(practice.toolboxProgress)).toBeGreaterThan(0.45);
  expect(Number(practice.toolboxOpacity)).toBeGreaterThan(0.55);
  expect(Number(practice.blueprintOpacity)).toBeLessThan(0.05);
  expect(practice.visibleCallouts).toBeGreaterThanOrEqual(3);
  expect(practice.visibleCallouts).toBeLessThanOrEqual(6);
  expect(practice.visibleMetrics).toBeLessThanOrEqual(1);
  expect(practice.toolboxText).toContain('SELECTED PRACTICE');
  expect(practice.practiceCards).toBeGreaterThanOrEqual(3);

  expect(atlas.chapter).toBe('modular');
  expect(atlas.sceneReveal).toBe('atlas');
  expect(Number.parseFloat(atlas.modularProgress)).toBeGreaterThan(0.55);
  expect(Number(atlas.modularOpacity)).toBeGreaterThan(0.7);
  expect(atlas.visibleCallouts).toBeLessThanOrEqual(1);
  expect(atlas.visibleMetrics).toBeGreaterThanOrEqual(3);
  expect(Number(atlas.catalogueOpacity)).toBeGreaterThan(0.85);
  expect(atlas.modularText).toContain('CAPABILITY ATLAS');
  expect(atlas.contactActions).toBeGreaterThanOrEqual(4);
  expect(atlas.catalogueText).toContain('Creative frontend profile');
  expect(atlas.hasLegacyProductLanguage).toBe(false);

  assertDiagnostics(diagnostics);
});

test('uses compact-specific density and keeps the intro blueprint readable', async ({
  page,
}, testInfo) => {
  const diagnostics = await collectDiagnostics(page);

  await page.setViewportSize({ width: 820, height: 1180 });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(900);

  const initial = await readState(page);

  await page.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight * 0.58);
  });
  await page.waitForTimeout(800);

  const practice = await readState(page);

  await page.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight * 0.9);
  });
  await page.waitForTimeout(800);

  const atlas = await readState(page);
  await page.screenshot({
    path: testInfo.outputPath('compact-atlas.png'),
  });

  expect(initial.viewport).toBe('compact');
  expect(initial.sceneLayout).toBe('compact');
  expect(initial.sceneReveal).toBe('intro2d');
  expect(initial.theme).toBe('dark');
  expect(initial.loaderArcCount).toBeGreaterThanOrEqual(6);
  expect(initial.loaderBarCount).toBeGreaterThanOrEqual(20);
  expect(Number(initial.loaderOpacity)).toBeGreaterThan(0.08);
  expect(initial.brandText).toContain('Aster');

  expect(practice.sceneReveal).toBe('exploded');
  expect(practice.visibleCallouts).toBeLessThanOrEqual(4);
  expect(practice.visibleCallouts).toBeGreaterThanOrEqual(2);
  expect(Number(practice.toolboxOpacity)).toBeGreaterThan(0.45);
  expect(practice.practiceCards).toBeGreaterThanOrEqual(3);

  expect(atlas.sceneReveal).toBe('atlas');
  expect(atlas.visibleMetrics).toBeGreaterThanOrEqual(3);
  expect(atlas.visibleCallouts).toBeLessThanOrEqual(1);
  expect(atlas.contactActions).toBeGreaterThanOrEqual(4);
  expect(atlas.catalogueText).toContain('Capability atlas');

  assertDiagnostics(diagnostics);
});

test('keeps blueprint and scene stable when reduced motion is requested', async ({
  page,
}, testInfo) => {
  const diagnostics = await collectDiagnostics(page);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 1080 });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(600);

  const first = await readState(page);
  await page.waitForTimeout(600);
  const second = await readState(page);

  await page.screenshot({
    path: testInfo.outputPath('reduced-intro-blueprint.png'),
  });

  expect(first.motion).toBe('reduced');
  expect(first.chapter).toBe('hero');
  expect(first.sceneReveal).toBe('intro2d');
  expect(first.loaderArcCount).toBeGreaterThanOrEqual(6);
  expect(first.loaderBarCount).toBeGreaterThanOrEqual(20);
  expect(Number(first.loaderOpacity)).toBeGreaterThan(0.05);
  expect(first.sceneProgress).toBe(second.sceneProgress);
  expect(first.visibleCallouts).toBe(second.visibleCallouts);
  expect(first.stageCanvasOpacity).toBe(second.stageCanvasOpacity);
  expect(Number(first.heroOpacity)).toBeGreaterThan(0.9);
  expect(first.profileNoteOpacity).not.toBeNull();
  expect(first.heroText).toContain('Aster');

  assertDiagnostics(diagnostics);
});
