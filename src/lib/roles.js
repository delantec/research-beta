/**
 * CAS Platform Role Definitions
 * admin      = CAS Authority
 * assessor   = CAS Accredited Assessor
 * participant= Institutional Participant
 * observer   = Observer
 * researcher = Researcher
 * trainee    = Trainee
 */

export const ROLES = {
  AUTHORITY: 'admin',
  ASSESSOR: 'assessor',
  PARTICIPANT: 'participant',
  OBSERVER: 'observer',
  RESEARCHER: 'researcher',
  TRAINEE: 'trainee',
};

export const ROLE_LABELS = {
  admin: 'Authority',
  assessor: 'CAS Accredited Assessor',
  participant: 'Institutional Participant',
  observer: 'Observer',
  researcher: 'Researcher',
  trainee: 'Trainee',
};

export const ROLE_COLORS = {
  admin: 'bg-purple-100 text-purple-800 border-purple-200',
  assessor: 'bg-blue-100 text-blue-800 border-blue-200',
  participant: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  observer: 'bg-slate-100 text-slate-600 border-slate-200',
  researcher: 'bg-amber-100 text-amber-800 border-amber-200',
  trainee: 'bg-cyan-100 text-cyan-800 border-cyan-200',
};

/** Returns all roles for a user (supports multi-role via `roles` array) */
export const getUserRoles = (user) => {
  if (!user) return [];
  const rolesArr = Array.isArray(user.roles) && user.roles.length > 0 ? user.roles : [];
  const singleRole = user.role || '';
  // Merge: union of roles array + single role field
  const all = [...new Set([...rolesArr, ...(singleRole ? [singleRole] : [])])].filter(Boolean);
  return all;
};

export const hasRole = (user, role) => getUserRoles(user).includes(role);

const effectiveRole = (user) => user?.role ?? '';

// Researchers can only submit Research-type intake forms; full assessments (scoring, certification) are admin-only
export const canCreateAssessments = (role, user) => ['admin', 'assessor'].includes(role) || hasRole(user, 'assessor');
export const canCreateResearchIntake = (role, user) => ['admin', 'assessor', 'researcher'].includes(role) || hasRole(user, 'assessor') || hasRole(user, 'researcher');
export const canRunFullAssessment = (role, user) => role === 'admin' || hasRole(user, 'admin');
export const canEnterScores = (role, user) => ['admin', 'assessor'].includes(role) || hasRole(user, 'assessor');
export const canApprove = (role, user) => role === 'admin' || hasRole(user, 'admin');
export const canManageUsers = (role, user) => role === 'admin' || hasRole(user, 'admin');
export const canUploadEvidence = (role, user) => ['admin', 'assessor', 'participant', 'researcher'].includes(role) || hasRole(user, 'assessor') || hasRole(user, 'researcher');
export const canViewAllAssessments = (role, user) => role === 'admin' || hasRole(user, 'admin');
export const canViewReports = (role, user) => ['admin', 'assessor', 'participant', 'researcher'].includes(role);

// Observer = read-only
export const isObserverUser = (user) =>
  user?.role === 'observer' && !hasRole(user, 'admin') && !hasRole(user, 'assessor');

// Researcher = can only access Research-type intake + view research assessments they submitted
export const isResearcherUser = (user) =>
  user?.role === 'researcher' && !hasRole(user, 'admin') && !hasRole(user, 'assessor');

export const canTakeActions = (user) => !isObserverUser(user);

export const isIntakeComplete = (assessment) => {
  const base = [
    'organization_name', 'system_product_name', 'system_type',
    'primary_url', 'assessment_type', 'scope_description',
    'included_components', 'excluded_components',
  ];
  const researchFields = ['researcher_full_name', 'researcher_school', 'researcher_school_email'];
  const nonResearchFields = ['liaison_name', 'liaison_email'];

  const required = assessment?.assessment_type === 'Research'
    ? [...base, ...researchFields]
    : [...base, ...nonResearchFields];

  return required.every((f) => assessment?.[f] && String(assessment[f]).trim().length > 0);
};