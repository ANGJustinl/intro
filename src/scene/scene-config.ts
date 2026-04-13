import type {
  ArchiveLabelConfig,
  ObservationMetricConfig,
  ResumeContentConfig,
  ThemePaletteConfig,
} from './types.ts';

export const COMPACT_BREAKPOINT = 920;

export const THEME_PALETTE: ThemePaletteConfig = {
  heroDark: {
    bg: '#0b1318',
    ink: '#eef5f8',
    softInk: 'rgba(212, 225, 231, 0.76)',
    line: 'rgba(193, 212, 220, 0.16)',
    accent: '#9de8ff',
    accentSoft: '#f2c782',
  },
  blueprintLight: {
    bg: '#eef3f4',
    ink: '#1f2c34',
    softInk: 'rgba(31, 44, 52, 0.72)',
    line: 'rgba(77, 100, 111, 0.18)',
    accent: '#7fd7ff',
  },
  modularLight: {
    panel: 'rgba(17, 24, 29, 0.95)',
    panelInk: '#f3f8fa',
    panelSoftInk: 'rgba(222, 233, 238, 0.78)',
  },
};

export const RESUME_CONTENT: ResumeContentConfig = {
  identity: {
    markLeading: 'Aster',
    markTrailing: 'Lin',
    role: 'Creative frontend engineer',
    nav: [
      { label: 'Profile', href: '#hero-track' },
      { label: 'Practice', href: '#toolbox-track' },
      { label: 'Atlas', href: '#modular-track' },
      { label: 'Contact', href: '#modular-track' },
    ],
  },
  hero: {
    eyebrow: 'ORBITAL DOSSIER / 01',
    titleLines: ['Aster', 'Lin'],
    roleLine: 'Creative frontend engineer shaping motion-led interfaces and spatial web narratives.',
    body:
      'A portfolio-style resume template for someone working between product UI, motion systems, prototyping, and atmospheric 3D web experiences. Designed to feel like an editorial archive rather than a product homepage.',
    primaryCta: {
      label: 'Selected practice',
      href: '#toolbox-track',
    },
    secondaryCta: {
      label: 'Get in touch',
      href: '#modular-track',
    },
    note: {
      label: 'Availability',
      value: 'Open to product, brand, and creative-tech roles',
      detail: 'Asia / Shanghai timezone. Remote friendly, with room for select freelance collaborations.',
    },
  },
  practice: {
    eyebrow: 'SELECTED PRACTICE',
    titleLines: ['Work,', 'seen as', 'archives'],
    body:
      'Instead of listing every responsibility, this middle chapter frames the kind of practice brought into teams: building polished interfaces, shaping motion direction, and translating rough ideas into concrete artifacts.',
    items: [
      {
        period: 'Recent',
        title: 'Product surfaces with motion intent',
        body:
          'Build interfaces that balance clarity, depth, performance, and narrative motion without losing product discipline.',
        tags: ['UI systems', 'interaction', 'shipping'],
      },
      {
        period: 'Ongoing',
        title: 'Rapid prototyping for alignment',
        body:
          'Turn early concepts into convincing interactive prototypes for reviews, pitches, and cross-functional decision making.',
        tags: ['prototyping', 'frontend', 'concepting'],
      },
      {
        period: 'Selected',
        title: 'Spatial web experiments',
        body:
          'Use Three.js, motion, and editorial composition to explore interfaces that feel atmospheric without losing usability.',
        tags: ['3D web', 'storytelling', 'direction'],
      },
    ],
  },
  atlas: {
    eyebrow: 'CAPABILITY ATLAS',
    titleLines: ['Systems,', 'craft, and', 'contact'],
    body:
      'The strongest work sits where frontend systems, motion craft, visual direction, and close design-engineering collaboration overlap. The final chapter turns that overlap into a readable dossier.',
    contacts: [
      {
        label: 'Email',
        href: 'mailto:hello@yourname.dev',
        caption: 'Primary contact',
      },
      {
        label: 'GitHub',
        href: 'https://github.com/yourname',
        caption: 'Code and experiments',
        external: true,
      },
      {
        label: 'LinkedIn',
        href: 'https://www.linkedin.com/in/yourname',
        caption: 'Professional profile',
        external: true,
      },
      {
        label: 'Resume PDF',
        href: '#',
        caption: 'Printable dossier',
      },
    ],
  },
  catalogue: {
    label: 'Capability atlas',
    value: 'Creative frontend profile',
    items: [
      {
        label: 'Creative Frontend',
        color: '#9de8ff',
        value: 'Core',
        detail: 'Production-minded UI implementation with visual ambition',
      },
      {
        label: 'Motion Systems',
        color: '#c9f1ff',
        value: 'Core',
        detail: 'Timing, choreography, and interactive feel',
      },
      {
        label: '3D Narratives',
        color: '#82bfff',
        value: 'Applied',
        detail: 'Three.js staging and spatial composition',
      },
      {
        label: 'Design Systems',
        color: '#a8d8c5',
        value: 'Shipped',
        detail: 'Component clarity, consistency, and scale',
      },
      {
        label: 'Rapid Prototyping',
        color: '#f2c782',
        value: 'Fast',
        detail: 'From loose direction to convincing artifact quickly',
      },
      {
        label: 'Cross-functional',
        color: '#9eaef8',
        value: 'Strong',
        detail: 'Bridging product, design, and engineering',
      },
      {
        label: 'Visual Direction',
        color: '#d9f3ff',
        value: 'Intentional',
        detail: 'Typography, atmosphere, and motion language',
      },
      {
        label: 'Performance',
        color: '#83d0e5',
        value: 'Careful',
        detail: 'Measured, responsive, and deliberate',
      },
    ],
  },
  rail: {
    label: 'Archive index',
    ticks: 42,
  },
  sectionMarkers: {
    hero: 'PROFILE',
    focus: 'INTENT',
    toolbox: 'PRACTICE',
    modular: 'ATLAS',
  },
};

export const ARCHIVE_LABELS: ArchiveLabelConfig[] = [
  { id: 'role', label: 'role', anchor: 'meridian-ring-right', side: 'right' },
  { id: 'focus', label: 'focus', anchor: 'rete-disc-right', side: 'right' },
  { id: 'motion', label: 'motion', anchor: 'pointer-rule-right', side: 'right' },
  { id: 'systems', label: 'systems', anchor: 'ecliptic-ring-right', side: 'right' },
  { id: 'prototype', label: 'prototype', anchor: 'base-stand-right', side: 'right' },
  { id: 'direction', label: 'direction', anchor: 'polar-axis-right', side: 'right' },
  { id: 'research', label: 'research', anchor: 'meridian-ring-left', side: 'left' },
  { id: 'writing', label: 'writing', anchor: 'rete-disc-left', side: 'left' },
  { id: 'collaboration', label: 'collaboration', anchor: 'equator-ring-left', side: 'left' },
  { id: 'accessibility', label: 'accessibility', anchor: 'ecliptic-ring-left', side: 'left' },
  { id: 'delivery', label: 'delivery', anchor: 'base-stand-left', side: 'left' },
];

export const OBSERVATION_METRICS: ObservationMetricConfig[] = [
  {
    id: 'frontend',
    anchor: 'rete-disc-right',
    color: '#9de8ff',
    value: 'Creative frontend',
    offset: [-112, 24],
  },
  {
    id: 'motion',
    anchor: 'pointer-rule-right',
    color: '#82bfff',
    value: 'Motion systems',
    offset: [-88, -34],
  },
  {
    id: 'spatial',
    anchor: 'equator-ring-left',
    color: '#9eaef8',
    value: 'Spatial interface',
    offset: [-144, 38],
  },
  {
    id: 'iteration',
    anchor: 'rete-disc-left',
    color: '#f2c782',
    value: 'Rapid iteration',
    offset: [-132, 60],
  },
  {
    id: 'partner',
    anchor: 'base-stand-right',
    color: '#a8d8c5',
    value: 'Design partner',
    offset: [52, 86],
  },
];
