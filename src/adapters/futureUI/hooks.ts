/**
 * Governance Service + UI-Independent Platform Facade
 * Exposes all V2 services and future Google Stitch UI headless adapters.
 */

import { GovernanceEngine } from '../../core/governance/privacyAndAuth.ts';
import { SessionManager } from '../../core/sessions/sessionEngine.ts';
import { SessionService } from '../../services/sessionService.ts';
import { BiomarkerService } from '../../services/biomarkerService.ts';
import {
  BaselineService,
  FusionService,
  LongitudinalService,
  ReportService,
} from '../../services/intelligenceServices.ts';
import { ResearchService } from '../../services/researchService.ts';

export interface IntelligencePlatformContainer {
  governance: GovernanceEngine;
  sessionManager: SessionManager;
  sessions: SessionService;
  biomarkers: BiomarkerService;
  fusion: FusionService;
  baseline: BaselineService;
  longitudinal: LongitudinalService;
  reports: ReportService;
  research: ResearchService;
}

export function createIntelligencePlatform(): IntelligencePlatformContainer {
  const governance = new GovernanceEngine();
  const sessionManager = new SessionManager();

  return {
    governance,
    sessionManager,
    sessions: new SessionService(sessionManager, governance),
    biomarkers: new BiomarkerService(),
    fusion: new FusionService(),
    baseline: new BaselineService(),
    longitudinal: new LongitudinalService(),
    reports: new ReportService(governance),
    research: new ResearchService(),
  };
}
