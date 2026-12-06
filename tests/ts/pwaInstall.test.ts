import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  APP_RELEASE_TAG,
  detectStandaloneMode,
  getAppReleaseDownloadUrl,
  PORTABLE_ARCHIVE_NAME,
} from '../../src/core/pwa/installPrompt.ts';

describe('PWA Install & Portable Release Helpers', () => {
  it('returns false for standalone detection cleanly in Node without DOM', () => {
    assert.equal(detectStandaloneMode(), false);
  });

  it('builds valid GitHub release download URL for portable app bundle', () => {
    const url = getAppReleaseDownloadUrl();
    assert.ok(url.includes(`/releases/download/${APP_RELEASE_TAG}/${PORTABLE_ARCHIVE_NAME}`));
    assert.ok(url.startsWith('https://github.com/'));
  });
});
