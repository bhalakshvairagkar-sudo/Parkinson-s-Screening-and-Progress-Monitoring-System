/**
 * Runtime Schema Validation Utilities
 * Zero-dependency deterministic validators ensuring strict boundary safety
 * across biomarkers, fusion inputs, sessions, consent records, and API payloads.
 */

import type {
  AssessmentSession,
  ConsentPurpose,
  ConsentRecord,
  DataProvenance,
  DigitalBiomarker,
  FusionModalityInput,
  MeasurementStatus,
  Modality,
  SessionStatus,
} from '../types/index.ts';

export interface ValidationIssue {
  path: string;
  code: string;
  message: string;
}

export interface ValidationResult<T> {
  valid: boolean;
  value: T | null;
  issues: ValidationIssue[];
}

const VALID_MODALITIES = new Set<Modality>(['tremor', 'tapping', 'spiral', 'gait', 'voice']);
const VALID_STATUSES = new Set<MeasurementStatus>(['valid', 'low_quality', 'missing', 'not_applicable']);
const VALID_PROVENANCE = new Set<DataProvenance>(['measured', 'derived', 'simulated']);
const VALID_SESSION_STATUSES = new Set<SessionStatus>([
  'CREATED',
  'IN_PROGRESS',
  'PARTIALLY_COMPLETED',
  'COMPLETED',
  'FAILED',
  'CANCELLED',
]);
const VALID_CONSENT_PURPOSES = new Set<ConsentPurpose>([
  'local_screening_assessment',
  'longitudinal_feature_storage',
  'pseudonymous_research_export',
  'clinician_review_sharing',
  'consented_media_retention',
]);

export function isFiniteNumber(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val);
}

export function isValidIsoTimestamp(val: unknown): val is string {
  if (typeof val !== 'string' || val.trim().length < 10) return false;
  const parsed = Date.parse(val);
  return !Number.isNaN(parsed);
}

export function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

export function clamp01(val: number): number {
  return clamp(val, 0, 1);
}

export function validateDigitalBiomarker(input: unknown): ValidationResult<DigitalBiomarker> {
  const issues: ValidationIssue[] = [];
  if (!input || typeof input !== 'object') {
    return {
      valid: false,
      value: null,
      issues: [{ path: '$', code: 'INVALID_OBJECT', message: 'Biomarker must be an object.' }],
    };
  }

  const b = input as Record<string, unknown>;

  if (typeof b.id !== 'string' || b.id.trim() === '') {
    issues.push({ path: 'id', code: 'REQUIRED', message: 'Biomarker id must be a non-empty string.' });
  }
  if (!VALID_MODALITIES.has(b.modality as Modality)) {
    issues.push({ path: 'modality', code: 'INVALID_ENUM', message: `Unsupported modality: ${String(b.modality)}` });
  }
  if (typeof b.name !== 'string' || b.name.trim() === '') {
    issues.push({ path: 'name', code: 'REQUIRED', message: 'Biomarker name must be a non-empty string.' });
  }
  if (b.value !== null && !isFiniteNumber(b.value)) {
    issues.push({ path: 'value', code: 'NON_FINITE', message: 'Biomarker value must be null or a finite number.' });
  }
  if (typeof b.unit !== 'string') {
    issues.push({ path: 'unit', code: 'REQUIRED', message: 'Biomarker unit must be a string.' });
  }
  if (b.qualityScore !== null && (!isFiniteNumber(b.qualityScore) || b.qualityScore < 0 || b.qualityScore > 1)) {
    issues.push({ path: 'qualityScore', code: 'OUT_OF_RANGE', message: 'qualityScore must be null or within [0, 1].' });
  }
  if (b.confidence !== null && (!isFiniteNumber(b.confidence) || b.confidence < 0 || b.confidence > 1)) {
    issues.push({ path: 'confidence', code: 'OUT_OF_RANGE', message: 'confidence must be null or within [0, 1].' });
  }
  if (!VALID_STATUSES.has(b.status as MeasurementStatus)) {
    issues.push({ path: 'status', code: 'INVALID_ENUM', message: `Invalid measurement status: ${String(b.status)}` });
  }
  if (b.status === 'valid' && b.value === null) {
    issues.push({ path: 'value', code: 'MISSING_VALUE', message: 'Valid biomarker cannot have a null value.' });
  }
  if (!isValidIsoTimestamp(b.timestamp)) {
    issues.push({ path: 'timestamp', code: 'INVALID_TIMESTAMP', message: 'timestamp must be valid ISO-8601.' });
  }
  if (typeof b.algorithmVersion !== 'string' || b.algorithmVersion.trim() === '') {
    issues.push({ path: 'algorithmVersion', code: 'REQUIRED', message: 'algorithmVersion must be a non-empty string.' });
  }
  if (!VALID_PROVENANCE.has(b.provenance as DataProvenance)) {
    issues.push({ path: 'provenance', code: 'INVALID_ENUM', message: `Invalid provenance: ${String(b.provenance)}` });
  }

  return {
    valid: issues.length === 0,
    value: issues.length === 0 ? (input as DigitalBiomarker) : null,
    issues,
  };
}

export function validateFusionInput(input: unknown): ValidationResult<FusionModalityInput> {
  const issues: ValidationIssue[] = [];
  if (!input || typeof input !== 'object') {
    return {
      valid: false,
      value: null,
      issues: [{ path: '$', code: 'INVALID_OBJECT', message: 'Fusion input must be an object.' }],
    };
  }
  const f = input as Record<string, unknown>;
  if (!VALID_MODALITIES.has(f.modality as Modality)) {
    issues.push({ path: 'modality', code: 'INVALID_ENUM', message: 'Invalid modality.' });
  }
  if (f.score !== null && (!isFiniteNumber(f.score) || f.score < 0 || f.score > 100)) {
    issues.push({ path: 'score', code: 'SCORE_OUT_OF_RANGE', message: 'Score must be null or within [0, 100].' });
  }
  if (f.confidence !== null && (!isFiniteNumber(f.confidence) || f.confidence < 0 || f.confidence > 1)) {
    issues.push({ path: 'confidence', code: 'CONFIDENCE_OUT_OF_RANGE', message: 'Confidence must be null or within [0, 1].' });
  }
  if (f.qualityScore !== null && (!isFiniteNumber(f.qualityScore) || f.qualityScore < 0 || f.qualityScore > 1)) {
    issues.push({ path: 'qualityScore', code: 'OUT_OF_RANGE', message: 'qualityScore must be null or within [0, 1].' });
  }

  return {
    valid: issues.length === 0,
    value: issues.length === 0 ? (input as FusionModalityInput) : null,
    issues,
  };
}

export function validateConsentRecord(input: unknown): ValidationResult<ConsentRecord> {
  const issues: ValidationIssue[] = [];
  if (!input || typeof input !== 'object') {
    return {
      valid: false,
      value: null,
      issues: [{ path: '$', code: 'INVALID_OBJECT', message: 'Consent record must be an object.' }],
    };
  }
  const c = input as Record<string, unknown>;

  if (typeof c.id !== 'string' || c.id.trim() === '') {
    issues.push({ path: 'id', code: 'REQUIRED', message: 'Consent id required.' });
  }
  if (typeof c.participantId !== 'string' || c.participantId.trim() === '') {
    issues.push({ path: 'participantId', code: 'REQUIRED', message: 'Pseudonymous participantId required.' });
  }
  if (!Array.isArray(c.purposes) || c.purposes.some((p) => !VALID_CONSENT_PURPOSES.has(p as ConsentPurpose))) {
    issues.push({ path: 'purposes', code: 'INVALID_PURPOSE', message: 'Invalid consent purposes array.' });
  }
  if (!isValidIsoTimestamp(c.grantedAt)) {
    issues.push({ path: 'grantedAt', code: 'INVALID_TIMESTAMP', message: 'grantedAt must be valid ISO-8601.' });
  }
  if (c.revokedAt !== null && c.revokedAt !== undefined && !isValidIsoTimestamp(c.revokedAt)) {
    issues.push({ path: 'revokedAt', code: 'INVALID_TIMESTAMP', message: 'revokedAt must be null or ISO-8601.' });
  }

  return {
    valid: issues.length === 0,
    value: issues.length === 0 ? (input as ConsentRecord) : null,
    issues,
  };
}

export function validateAssessmentSession(input: unknown): ValidationResult<AssessmentSession> {
  const issues: ValidationIssue[] = [];
  if (!input || typeof input !== 'object') {
    return {
      valid: false,
      value: null,
      issues: [{ path: '$', code: 'INVALID_OBJECT', message: 'Session must be an object.' }],
    };
  }
  const s = input as Record<string, unknown>;
  if (typeof s.id !== 'string' || s.id.trim() === '') {
    issues.push({ path: 'id', code: 'REQUIRED', message: 'Session id required.' });
  }
  if (typeof s.participantId !== 'string' || s.participantId.trim() === '') {
    issues.push({ path: 'participantId', code: 'REQUIRED', message: 'participantId required.' });
  }
  if (!isValidIsoTimestamp(s.startedAt)) {
    issues.push({ path: 'startedAt', code: 'INVALID_TIMESTAMP', message: 'startedAt must be valid ISO-8601.' });
  }
  if (!VALID_SESSION_STATUSES.has(s.status as SessionStatus)) {
    issues.push({ path: 'status', code: 'INVALID_ENUM', message: `Invalid session status: ${String(s.status)}` });
  }
  if (!VALID_PROVENANCE.has(s.provenance as DataProvenance)) {
    issues.push({ path: 'provenance', code: 'INVALID_ENUM', message: `Invalid session provenance: ${String(s.provenance)}` });
  }

  return {
    valid: issues.length === 0,
    value: issues.length === 0 ? (input as AssessmentSession) : null,
    issues,
  };
}
