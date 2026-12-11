import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  buildCameraConstraints,
  CAMERA_UI_COPY,
  getInitialCameraFacing,
  getNextCameraFacing,
  openCameraWithFallback,
  saveCameraFacing,
  shouldMirrorCameraPreview,
} from '../../src/core/camera/cameraFacing.ts';

describe('Smartphone Front/Back Camera Helpers', () => {
  it('builds exact and ideal MediaStreamConstraints cleanly without audio', () => {
    const exactBack = buildCameraConstraints('environment', true);
    assert.deepEqual(exactBack.audio, false);
    assert.deepEqual(
      (exactBack.video as MediaTrackConstraints).facingMode,
      { exact: 'environment' }
    );

    const idealFront = buildCameraConstraints('user', false);
    assert.deepEqual(
      (idealFront.video as MediaTrackConstraints).facingMode,
      { ideal: 'user' }
    );
  });

  it('toggles facing mode, mirrors front preview only, and provides EN/HI/MR labels', () => {
    assert.equal(getNextCameraFacing('user'), 'environment');
    assert.equal(getNextCameraFacing('environment'), 'user');
    assert.equal(shouldMirrorCameraPreview('user'), true);
    assert.equal(shouldMirrorCameraPreview('environment'), false);

    for (const lang of ['en', 'hi', 'mr'] as const) {
      const copy = CAMERA_UI_COPY[lang];
      assert.ok(copy.frontCamera.length > 0);
      assert.ok(copy.backCamera.length > 0);
      assert.ok(copy.switchToBack.length > 0);
      assert.ok(copy.switchToFront.length > 0);
      assert.ok(copy.unavailableHint.length > 0);
    }
  });

  it('persists selected facing mode safely in localStorage and defaults safely in Node', () => {
    assert.equal(getInitialCameraFacing('user'), 'user');
    assert.equal(getInitialCameraFacing('environment'), 'environment');

    const store = new Map<string, string>();
    const prevStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
      },
    });

    try {
      saveCameraFacing('environment');
      assert.equal(getInitialCameraFacing('user'), 'environment');
      saveCameraFacing('user');
      assert.equal(getInitialCameraFacing('environment'), 'user');
    } finally {
      if (prevStorage) Object.defineProperty(globalThis, 'localStorage', prevStorage);
      else delete (globalThis as Record<string, unknown>).localStorage;
    }
  });

  it('opens exact rear camera cleanly and falls back gracefully on single-camera devices', async () => {
    const prevNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

    // Mock 1: Smartphone with real back camera returning facingMode: 'environment'
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        mediaDevices: {
          getUserMedia: async () => ({
            getVideoTracks: () => [
              { getSettings: () => ({ facingMode: 'environment' }), stop: () => {} },
            ],
          }),
        },
      },
    });

    try {
      const mobileRes = await openCameraWithFallback('environment');
      assert.equal(mobileRes.activeFacing, 'environment');
      assert.equal(mobileRes.fellBackToSingleCamera, false);

      // Mock 2: Laptop where { exact: 'environment' } rejects and fallback yields front 'user' webcam
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: {
          mediaDevices: {
            getUserMedia: async (constraints: MediaStreamConstraints) => {
              const video = constraints.video as MediaTrackConstraints;
              if (
                video &&
                typeof video === 'object' &&
                video.facingMode &&
                typeof video.facingMode === 'object' &&
                'exact' in video.facingMode
              ) {
                throw new Error('OverconstrainedError');
              }
              return {
                getVideoTracks: () => [
                  { getSettings: () => ({ facingMode: 'user' }), stop: () => {} },
                ],
              };
            },
          },
        },
      });

      const laptopRes = await openCameraWithFallback('environment');
      assert.equal(laptopRes.activeFacing, 'user');
      assert.equal(laptopRes.fellBackToSingleCamera, true);
    } finally {
      if (prevNavigator) Object.defineProperty(globalThis, 'navigator', prevNavigator);
      else delete (globalThis as Record<string, unknown>).navigator;
    }
  });
});
