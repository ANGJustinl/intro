import { createTimeline } from 'animejs';
import { clamp } from './math.ts';
import { BlueprintLayer } from './BlueprintLayer.ts';
import { IntroLoaderLayer } from './IntroLoaderLayer.ts';
import { OverlayHud } from './overlay.ts';
import { StageRenderer } from './stage.ts';
import type {
  PresentationState,
  RenderMode,
  SceneController,
  ScrollState,
} from './types.ts';

export class AnimeHomeSceneController implements SceneController {
  private readonly stage = new StageRenderer();

  private readonly blueprint = new BlueprintLayer();

  private readonly loader = new IntroLoaderLayer();

  private readonly overlay = new OverlayHud();

  private readonly state: ScrollState = {
    chapter: 'hero',
    progress: 0,
    reducedMotion: false,
    reveal: 'intro2d',
  };

  private readonly presentation: PresentationState = {
    intro: 0,
    overlay: 0,
  };

  private root: HTMLElement | null = null;

  private frameId = 0;

  private smoothedProgress = 0;

  mount(root: HTMLElement) {
    if (this.root) {
      return;
    }

    this.root = root;
    this.blueprint.setReducedMotion(this.state.reducedMotion);
    this.loader.setReducedMotion(this.state.reducedMotion);
    this.stage.mount(root);
    this.blueprint.mount(root);
    this.loader.mount(root);
    this.overlay.mount(root);

    this.resize({
      width: root.clientWidth || window.innerWidth,
      height: root.clientHeight || window.innerHeight,
    });

    if (!this.state.reducedMotion) {
      createTimeline({
        defaults: {
          ease: 'outExpo',
        },
      })
        .add(
          this.presentation,
          {
            intro: 1,
            duration: 1650,
          },
          0,
        )
        .add(
          this.presentation,
          {
            overlay: 1,
            duration: 920,
          },
          260,
        )
        .init();
    } else {
      this.presentation.intro = 1;
      this.presentation.overlay = 1;
    }

    this.render();
  }

  resize(viewport: { width: number; height: number }) {
    this.stage.resize(viewport);
    this.blueprint.resize(viewport);
    this.loader.resize(viewport);
    this.overlay.resize(viewport);
  }

  setState(state: ScrollState) {
    this.state.chapter = state.chapter;
    this.state.progress = state.progress;
    this.state.reducedMotion = state.reducedMotion;
    this.state.reveal = state.reveal;
    this.blueprint.setReducedMotion(state.reducedMotion);
    this.loader.setReducedMotion(state.reducedMotion);
  }

  dispose() {
    cancelAnimationFrame(this.frameId);
    this.stage.dispose();
    this.blueprint.dispose();
    this.loader.dispose();
    this.overlay.dispose();
    this.root?.replaceChildren();
  }

  private render = () => {
    this.frameId = window.requestAnimationFrame(this.render);

    const mode: RenderMode = {
      compact: window.innerWidth < 920,
      reducedMotion: this.state.reducedMotion,
    };
    const time = performance.now() * 0.001;
    const targetProgress = this.state.progress;

    this.smoothedProgress = mode.reducedMotion
      ? targetProgress
      : this.smoothedProgress + (targetProgress - this.smoothedProgress) * 0.18;
    this.smoothedProgress = clamp(this.smoothedProgress);

    this.stage.update(
      this.smoothedProgress,
      time,
      this.presentation,
      mode,
      this.state.reveal,
    );
    const anchorEntries = this.stage.getAnchorEntries();
    const loaderCenter =
      anchorEntries.find((entry) => entry.id === 'blueprint-center')?.anchor ?? null;
    const loaderRight =
      anchorEntries.find((entry) => entry.id === 'blueprint-right')?.anchor ?? null;
    const loaderTop =
      anchorEntries.find((entry) => entry.id === 'blueprint-top')?.anchor ?? null;
    this.blueprint.update(
      this.state.progress,
      this.presentation,
      mode,
      this.state.reveal,
      anchorEntries,
      (object) => this.stage.project(object),
    );
    this.loader.update(
      this.state.progress,
      this.presentation,
      mode,
      this.state.reveal,
      loaderCenter && loaderRight && loaderTop
        ? {
            center: this.stage.project(loaderCenter),
            right: this.stage.project(loaderRight),
            top: this.stage.project(loaderTop),
          }
        : null,
    );
    this.overlay.update(
      this.state.progress,
      this.presentation,
      mode,
      this.state.reveal,
      anchorEntries,
      (object) => this.stage.project(object),
    );
    this.stage.render();
  };
}
