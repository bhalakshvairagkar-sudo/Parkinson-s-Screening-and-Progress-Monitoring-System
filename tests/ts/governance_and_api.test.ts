import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  GovernanceEngine,
  MemoryGovernanceStore,
} from '../../src/core/governance/privacyAndAuth.ts';
import { ResearchService } from '../../src/services/researchService.ts';
import { SessionManager, MemorySessionStore } from '../../src/core/sessions/sessionEngine.ts';
import { SessionService } from '../../src/services/sessionService.ts';

describe('Privacy Governance, RBAC, Deletion & Graceful API Fallback', () => {
  it('enforces consent before session creation and clinician/patient authorization boundaries', () => {
    const gov = new GovernanceEngine(new MemoryGovernanceStore());
    const mgr = new SessionManager(new MemorySessionStore());
    const sessionSvc = new SessionService(mgr, gov);

    // Patient without consent cannot start session
    assert.throws(() =>
      sessionSvc.startSession({
        participantId: 'PT-A',
        consentId: null,
      })
    );

    const consent = gov.grantConsent({
      participantId: 'PT-A',
      purposes: ['local_screening_assessment', 'clinician_review_sharing'],
      scope: 'clinician_shared',
    });
    assert.equal(consent.retainRawMedia, false);

    const ses = sessionSvc.startSession({
      participantId: 'PT-A',
      consentId: consent.id,
    });
    assert.equal(ses.participantId, 'PT-A');

    // Clinician allowed while consent is active
    const clinicianRead = sessionSvc.getSession({
      sessionId: ses.id,
      actorId: 'DOC-1',
      actorRole: 'clinician',
    });
    assert.equal(clinicianRead?.id, ses.id);

    // Cross-patient read denied
    assert.throws(() =>
      sessionSvc.getSession({
        sessionId: ses.id,
        actorId: 'PT-OTHER',
        actorRole: 'patient',
      })
    );

    // Revoking consent immediately blocks clinician access
    gov.revokeConsent('PT-A', consent.id);
    assert.throws(() =>
      sessionSvc.getSession({
        sessionId: ses.id,
        actorId: 'DOC-1',
        actorRole: 'clinician',
      })
    );

    // Admin can inspect audit trail; patient cannot
    assert.throws(() => gov.getAuditLog('patient'));
    const audit = gov.getAuditLog('admin');
    assert.ok(audit.some((e) => e.action === 'consent.revoked'));
    assert.ok(audit.some((e) => e.outcome === 'denied'));
  });

  it('degrades gracefully without throwing when Python FastAPI service is offline', async () => {
    const research = new ResearchService();
    const health = await research.checkPythonServiceHealth('http://127.0.0.1:59999');
    assert.equal(health.ok, false);
    assert.ok(health.error !== null);

    const models = await research.listRemoteModels('http://127.0.0.1:59999');
    assert.equal(models.ok, false);
    assert.deepEqual(models.data, []);

    // Local registry & models remain available offline
    assert.ok(research.getDatasetRegistry().length >= 3);
    assert.ok(research.getLocalModelRegistry().length >= 2);
  });
});
