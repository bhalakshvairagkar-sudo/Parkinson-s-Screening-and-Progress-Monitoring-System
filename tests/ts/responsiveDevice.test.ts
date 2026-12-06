import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  applyDeviceOptimizationAttributes,
  classifyViewportWidth,
  detectDeviceCapabilities,
} from '../../src/core/responsive/deviceCapabilities.ts';

describe('Responsive Viewport, Orientation & Device Optimization Helpers', () => {
  it('classifies mobile, tablet, and desktop widths accurately', () => {
    assert.equal(classifyViewportWidth(360), 'mobile');
    assert.equal(classifyViewportWidth(639), 'mobile');
    assert.equal(classifyViewportWidth(768), 'tablet');
    assert.equal(classifyViewportWidth(1024), 'desktop');
    assert.equal(classifyViewportWidth(1440), 'desktop');
  });

  it('detects defaults safely in Node without DOM crash and writes data attributes cleanly', () => {
    const profile = detectDeviceCapabilities();
    assert.ok(['mobile', 'tablet', 'desktop'].includes(profile.viewportClass));
    assert.ok(['portrait', 'landscape'].includes(profile.orientation));

    const prevDoc = Object.getOwnPropertyDescriptor(globalThis, 'document');
    const fakeDocEl = { dataset: {} as Record<string, string> };
    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: { documentElement: fakeDocEl },
    });

    try {
      applyDeviceOptimizationAttributes({
        reducedMotion: true,
        lowPowerDevice: true,
        hardwareConcurrency: 2,
        viewportClass: 'mobile',
        orientation: 'portrait',
        isCompactHeight: true,
        viewportWidth: 812,
        viewportHeight: 375,
      });
      assert.equal(fakeDocEl.dataset.reducedMotion, 'true');
      assert.equal(fakeDocEl.dataset.lowPower, 'true');
      assert.equal(fakeDocEl.dataset.viewport, 'mobile');
      assert.equal(fakeDocEl.dataset.orientation, 'portrait');
      assert.equal(fakeDocEl.dataset.compactHeight, 'true');
    } finally {
      if (prevDoc) Object.defineProperty(globalThis, 'document', prevDoc);
      else delete (globalThis as Record<string, unknown>).document;
    }
  });
});
