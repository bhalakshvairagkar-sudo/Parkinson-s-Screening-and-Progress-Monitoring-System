import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BRAIN_EXPLORER_UI,
  BRAIN_REGIONS,
  NEURAL_PATHWAYS,
  getBrainRegionById,
  getPrimaryRegionForModality,
} from '../../src/core/brain/brainRegions.ts';
import type { CheckModality, LanguageCode } from '../../src/core/i18n/translations.ts';

test('3D Brain Regions & Neural Pathways Contracts', async (t) => {
  await t.test('provides 6 distinct anatomical regions with finite 3D coordinates and EN/HI/MR explanations', () => {
    assert.equal(BRAIN_REGIONS.length, 6);
    const languages: LanguageCode[] = ['en', 'hi', 'mr'];

    for (const region of BRAIN_REGIONS) {
      assert.equal(region.position.length, 3);
      assert.equal(region.labelOffset.length, 3);
      for (const coord of [...region.position, ...region.labelOffset]) {
        assert.equal(Number.isFinite(coord), true);
      }

      for (const lang of languages) {
        const copy = region.copy[lang];
        assert.ok(copy.name.length > 0);
        assert.ok(copy.shortLabel.length > 0);
        assert.ok(copy.functionTitle.length > 0);
        assert.ok(copy.simpleExplanation.length > 10);
        assert.ok(copy.parkinsonsConnection.length > 5);
        assert.ok(copy.relatedCheckHint.length > 5);
      }
    }
  });

  await t.test('maps every screening modality to a valid primary brain region and connects valid tracts', () => {
    const modalities: CheckModality[] = ['tremor', 'tapping', 'spiral', 'gait', 'voice'];
    const regionIds = new Set(BRAIN_REGIONS.map((r) => r.id));

    for (const modality of modalities) {
      const region = getPrimaryRegionForModality(modality);
      assert.ok(regionIds.has(region.id));
      assert.equal(getBrainRegionById(region.id).id, region.id);
    }

    for (const tract of NEURAL_PATHWAYS) {
      assert.ok(regionIds.has(tract.from));
      assert.ok(regionIds.has(tract.to));
      assert.equal(tract.controlPoint.length, 3);
    }
  });

  await t.test('provides complete EN/HI/MR UI copy for Home preview and Interactive 3D Explorer', () => {
    const languages: LanguageCode[] = ['en', 'hi', 'mr'];
    for (const lang of languages) {
      const ui = BRAIN_EXPLORER_UI[lang];
      assert.ok(ui.homeBadge.length > 0);
      assert.ok(ui.homeExploreBtn.length > 0);
      assert.ok(ui.assessmentTabLabel.length > 0);
      assert.ok(ui.explorerTitle.length > 0);
      assert.ok(ui.zoomIn.length > 0);
      assert.ok(ui.zoomOut.length > 0);
      assert.ok(ui.resetView.length > 0);
    }
  });
});
