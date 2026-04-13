export type Chapter = 'hero' | 'toolbox' | 'modular';

export type SceneRevealPhase =
  | 'intro2d'
  | 'handoff'
  | 'assembled'
  | 'exploded'
  | 'atlas';

export type SceneLayout = 'desktop' | 'compact';

export type ScrollState = {
  chapter: Chapter;
  progress: number;
  reducedMotion: boolean;
  reveal: SceneRevealPhase;
};

export interface SceneLayer {
  mount(root: HTMLElement): void;
  resize(viewport: { width: number; height: number }): void;
  dispose(): void;
}

export interface SceneController {
  mount(root: HTMLElement): void;
  resize(viewport: { width: number; height: number }): void;
  setState(state: ScrollState): void;
  dispose(): void;
}

export type VectorTuple = readonly [number, number, number];

export interface RenderMode {
  compact: boolean;
  reducedMotion: boolean;
}

export interface PresentationState {
  intro: number;
  overlay: number;
}

export interface ResumeNavItem {
  label: string;
  href: string;
  external?: boolean;
}

export interface ResumeAction {
  label: string;
  href: string;
  external?: boolean;
}

export interface ResumeSectionCopy {
  eyebrow: string;
  titleLines: string[];
  body: string;
}

export interface ProfileNoteConfig {
  label: string;
  value: string;
  detail: string;
}

export interface SelectedPracticeItem {
  period: string;
  title: string;
  body: string;
  tags: string[];
}

export interface CapabilityCluster {
  label: string;
  color: string;
  value: string;
  detail: string;
}

export interface ContactAction {
  label: string;
  href: string;
  caption: string;
  external?: boolean;
}

export interface ObservationRailConfig {
  label: string;
  ticks: number;
}

export interface ArchiveLabelConfig {
  id: string;
  label: string;
  anchor: string;
  side: 'left' | 'right';
}

export interface ObservationMetricConfig {
  id: string;
  anchor: string;
  color: string;
  value: string;
  offset: readonly [number, number];
}

export interface ResumeContentConfig {
  identity: {
    markLeading: string;
    markTrailing: string;
    role: string;
    nav: ResumeNavItem[];
  };
  hero: ResumeSectionCopy & {
    roleLine: string;
    primaryCta: ResumeAction;
    secondaryCta: ResumeAction;
    note: ProfileNoteConfig;
  };
  practice: ResumeSectionCopy & {
    items: SelectedPracticeItem[];
  };
  atlas: ResumeSectionCopy & {
    contacts: ContactAction[];
  };
  catalogue: {
    label: string;
    value: string;
    items: CapabilityCluster[];
  };
  rail: ObservationRailConfig;
  sectionMarkers: {
    hero: string;
    focus: string;
    toolbox: string;
    modular: string;
  };
}

export interface ThemePaletteConfig {
  heroDark: {
    bg: string;
    ink: string;
    softInk: string;
    line: string;
    accent: string;
    accentSoft: string;
  };
  blueprintLight: {
    bg: string;
    ink: string;
    softInk: string;
    line: string;
    accent: string;
  };
  modularLight: {
    panel: string;
    panelInk: string;
    panelSoftInk: string;
  };
}
