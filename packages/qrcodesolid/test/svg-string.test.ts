import { describe, expect, it } from 'vitest';
import type { Scene } from '../src/core/scene';
import { sceneToSVGString } from '../src/render/svg-string';

const base: Scene = {
  width: 10,
  height: 12,
  layers: [{ id: 'modules', d: 'M0 0h1v1h-1z', fill: '#000' }],
  texts: [],
};
const options = { size: 100, idPrefix: 'q1' };

describe('sceneToSVGString', () => {
  it('scales height by the aspect and marks square scenes crisp', () => {
    const svg = sceneToSVGString(base, options);
    expect(svg).toMatch(
      /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" viewBox="0 0 10 12" width="100" height="120" shape-rendering="crispEdges">/,
    );
  });

  it('drops crispEdges when a layer has curves', () => {
    const scene = { ...base, layers: [{ ...base.layers[0]!, d: 'M0 0a1 1 0 0 0 1 1z' }] };
    expect(sceneToSVGString(scene, options)).not.toContain('crispEdges');
  });

  it('escapes the title and text', () => {
    const scene: Scene = {
      ...base,
      texts: [
        { text: 'a<b', x: 5, y: 11, fontSize: 2, fontFamily: 'x', fontWeight: 700, fill: '#000' },
      ],
    };
    const svg = sceneToSVGString(scene, { ...options, title: 'A & "B"' });
    expect(svg).toContain('<title>A &amp; &quot;B&quot;</title>');
    expect(svg).toContain('text-anchor="middle" dominant-baseline="central">a&lt;b</text>');
  });

  it('puts gradients in defs with prefixed ids', () => {
    const fill = {
      type: 'linear' as const,
      x1: 0,
      y1: 5,
      x2: 10,
      y2: 5,
      stops: [
        [0, '#000'],
        [1, '#333'],
      ] as [number, string][],
    };
    const svg = sceneToSVGString({ ...base, layers: [{ ...base.layers[0]!, fill }] }, options);
    expect(svg).toContain(
      '<defs><linearGradient id="q1-modules" gradientUnits="userSpaceOnUse" x1="0" y1="5" x2="10" y2="5">',
    );
    expect(svg).toContain('fill="url(#q1-modules)"');
  });

  it('clips the image to a rounded rect and escapes href', () => {
    const image = {
      href: 'a.png?x=1&y=2',
      x: 4,
      y: 4,
      width: 2,
      height: 2,
      radius: 0.5,
      opacity: 1,
      crossOrigin: 'anonymous' as const,
    };
    const svg = sceneToSVGString({ ...base, image }, options);
    expect(svg).toContain(
      '<clipPath id="q1-image-clip"><rect x="4" y="4" width="2" height="2" rx="0.5" ry="0.5"/></clipPath>',
    );
    expect(svg).toContain('href="a.png?x=1&amp;y=2"');
    expect(svg).toContain(
      'preserveAspectRatio="xMidYMid meet" clip-path="url(#q1-image-clip)" crossorigin="anonymous"',
    );
  });
});
