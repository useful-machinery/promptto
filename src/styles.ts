export const componentStyle = `
    .promptto-controls {
      --pt-accent: var(--promptto-accent, #116151);
      --pt-radius: var(--promptto-radius, .65em);
      display: flex; align-items: stretch; flex-wrap: wrap; row-gap: .5em; margin-top: 1em;
      font-size: .92em; line-height: 1.35;
    }
    .promptto-controls [hidden] { display: none }
    .promptto-controls button {
      display: inline-flex; align-items: center; justify-content: center; gap: .55em;
      font: inherit; font-weight: 600; cursor: pointer; padding: .65em 1em;
      background: var(--pt-accent); color: var(--promptto-on-accent, white);
      border: 0; border-radius: var(--pt-radius); box-sizing: border-box;
      min-height: 2.75rem; margin: 0; overflow-wrap: anywhere;
    }
    .promptto-controls svg {
      width: 1.14em; height: 1.14em; flex: none; fill: none; stroke: currentColor;
      stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round;
    }
    .promptto-controls > button:hover { filter: brightness(1.12) }
    .promptto-controls > button:active { filter: brightness(.92) }
    .promptto-controls .pt-split { max-width: calc(100% - 2.75rem); border-start-end-radius: 0; border-end-end-radius: 0 }
    .promptto-controls .pt-toggle {
      border-start-start-radius: 0; border-end-start-radius: 0;
      border-inline-start: 1px solid #ffffff55; padding-inline: .4em; width: 2.75rem; flex: none;
    }
    .promptto-controls .pt-toggle[aria-expanded=true] svg { transform: rotate(180deg) }
    .promptto-controls .pt-panel {
      position: fixed; inset: auto; z-index: 1000; margin: 0; padding: .35em;
      width: max-content; min-width: min(13em, 100vw - 1rem); max-width: calc(100vw - 1rem);
      background: var(--promptto-surface, Canvas); color: var(--promptto-text, CanvasText);
      font: inherit; overflow: auto; box-sizing: border-box; border: 1px solid #81938d55;
      border-radius: calc(var(--pt-radius) + .18em);
      box-shadow: 0 12px 32px #082f2721, 0 2px 6px #082f2712;
    }
    .promptto-controls .pt-panel hr { border: 0; border-top: 1px solid #81938d44; margin: .25em .5em }
    .promptto-controls .pt-panel button {
      display: flex; width: 100%; background: transparent; color: inherit; font-weight: 500; gap: .8em;
      justify-content: flex-start; text-align: start; padding: .55em .75em;
    }
    .promptto-controls .pt-back svg { transform: rotate(90deg) }
    .promptto-controls .pt-more svg { transform: rotate(-90deg); order: 1; margin-inline-start: auto }
    .promptto-controls .pt-panel button:hover,
    .promptto-controls .pt-panel button:focus-visible { background: var(--promptto-hover, #81938d22) }
    .promptto-controls [role=status]:empty { position: absolute }
    .promptto-controls [role=status]:not(:empty) {
      align-self: center; padding-inline-start: .75em; font-size: .88em; overflow-wrap: anywhere;
    }
    .promptto-controls :focus-visible { outline: 2px solid var(--pt-accent); outline-offset: 2px; z-index: 1 }
    .promptto-controls .pt-panel :focus-visible { outline-offset: -2px }
  `;
