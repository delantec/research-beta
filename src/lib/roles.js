/**
 * CAS Platform Role Definitions
 * admin      = CAS Authority
 * assessor   = CAS Accredited Assessor
 * participant= Institutional Participant
 * observer   = Observer
 */

export const ROLES = {
  AUTHORITY: 'admin',
  ASSESSOR: 'assessor',
  PARTICIPANT: 'participant',
  OBSERVER: 'observer',
};

export const ROLE_LABELS = {
  admin: 'Authority',
  assessor: 'CAS Accredited Assessor',
  participant: 'Institutional Participant',
  observer: 'Observer',
};

export const ROLE_COLORS = {
  admin: 'bg-purple-100 text-purple-800 border-purple-200',
  assessor: 'bg-blue-100 text-blue-800 border-blue-200',
  participant: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  observer: 'bg-slate-100 text-slate-600 border-slate-200',
};

// Delante is always treated as admin regardless of assigned role
const isDelante = (user) => user?.full_name?.toLowerCase() === 'delante';
const effectiveRole = (user) => isDelante(user) ? 'admin' : (user?.role ?? '');

export const canCreateAssessments = (role, user) => isDelante(user) || ['admin', 'assessor'].includes(role);
export const canEnterScores = (role, user) => isDelante(user) || ['admin', 'assessor'].includes(role);
export const canApprove = (role, user) => isDelante(user) || role === 'admin';
export const canManageUsers = (role, user) => isDelante(user) || role === 'admin';
export const canUploadEvidence = (role, user) => isDelante(user) || ['admin', 'assessor', 'participant'].includes(role);
export const canViewAllAssessments = (role, user) => isDelante(user) || role === 'admin';
export const canViewReports = (role, user) => isDelante(user) || ['admin', 'assessor', 'participant'].includes(role);

// Observer = read-only; Delante gets full access regardless of role
export const isObserverUser = (user) =>
  user?.role === 'observer' && !isDelante(user);
export const canTakeActions = (user) => !isObserverUser(user);

export const isIntakeComplete = (assessment) => {
  const requiredFields = [
    'organization_name',
    'system_product_name',
    'system_type',
    'primary_url',
    'assessment_type',
    'scope_description',
    'included_components',
    'excluded_components',
    'liaison_name',
    'liaison_email',
  ];
  return requiredFields.every(
    (f) => assessment?.[f] && String(assessment[f]).trim().length > 0
  );
};