/**
 * Biomarker Service
 * Retrieves standardized DigitalBiomarker contracts, capture quality metrics, and catalog definitions.
 */

import type {
  AssessmentSession,
  BiomarkerCatalogEntry,
  DigitalBiomarker,
  Modality,
} from '../core/types/index.ts';
import { BIOMARKER_CATALOG, getCatalogByModality } from '../core/biomarkers/catalog.ts';
import { ALL_MODALITIES } from '../core/fusion/fusionEngineV2.ts';

export class BiomarkerService {
  getCatalog(modality?: Modality): BiomarkerCatalogEntry[] {
    return modality ? getCatalogByModality(modality) : [...BIOMARKER_CATALOG];
  }

  getSessionBiomarkers(session: AssessmentSession, modality?: Modality): DigitalBiomarker[] {
    const mods = modality ? [modality] : ALL_MODALITIES;
    const output: DigitalBiomarker[] = [];
    for (const m of mods) {
      const cap = session.modalityResults[m];
      if (cap) {
        output.push(...cap.biomarkers);
      }
    }
    return output;
  }

  getSessionQualityIndicators(session: AssessmentSession): Record<
    Modality,
    {
      measurementQuality: number | null;
      modelConfidence: number | null;
      status: string;
      flags: string[];
      isEligibleForFusion: boolean;
    }
  > {
    const summary = {} as Record<
      Modality,
      {
        measurementQuality: number | null;
        modelConfidence: number | null;
        status: string;
        flags: string[];
        isEligibleForFusion: boolean;
      }
    >;

    for (const m of ALL_MODALITIES) {
      const cap = session.modalityResults[m];
      if (!cap) {
        summary[m] = {
          measurementQuality: null,
          modelConfidence: null,
          status: session.skippedModalities[m] ? 'SKIPPED' : 'MISSING',
          flags: session.skippedModalities[m] ? [session.skippedModalities[m]!.reason] : [],
          isEligibleForFusion: false,
        };
      } else {
        summary[m] = {
          measurementQuality: cap.reliability.measurementQuality,
          modelConfidence: cap.reliability.modelConfidence,
          status: cap.reliability.qualityStatus,
          flags: cap.reliability.flags,
          isEligibleForFusion: cap.reliability.isEligibleForFusion,
        };
      }
    }

    return summary;
  }
}
