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
  SUPER_ADMIN: 'super_admin',
  LEAD_ENTERPRISE_ASSESSOR: 'lead_enterprise_assessor',
  ENTERPRISE_ASSESSOR: 'enterprise_assessor',
};

export const ROLE_LABELS = {
  admin: 'Authority',
  assessor: 'CAS Accredited Assessor',
  participant: 'Institutional Participant',
  observer: 'Observer',
  researcher: 'Researcher',
  trainee: 'Trainee',
  super_admin: 'Super Admin',
  lead_enterprise_assessor: 'Lead Enterprise Assessor',
  enterprise_assessor: 'Enterprise Assessor',
};

export const ROLE_COLORS = {
  admin: 'bg-purple-100 text-purple-800 border-purple-200',
  assessor: 'bg-blue-100 text-blue-800 border-blue-200',
  participant: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  observer: 'bg-slate-100 text-slate-600 border-slate-200',
  researcher: 'bg-amber-100 text-amber-800 border-amber-200',
  trainee: 'bg-cyan-100 text-cyan-800 border-cyan-200',
  super_admin: 'bg-rose-100 text-rose-800 border-rose-200',
  lead_enterprise_assessor: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  enterprise_assessor: 'bg-sky-100 text-sky-800 border-sky-200',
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

/**
 * Super Admin = god-mode. Has full access to every feature on the platform,
 * regardless of what `role` or `roles` are otherwise set. This is checked
 * first in every permission helper below.
 */
export const isSuperAdmin = (user) =>
  user?.role === 'super_admin' || hasRole(user, 'super_admin');

// Researchers can only submit Research-type intake forms; full assessments (scoring, certification) are admin-only
export const canCreateAssessments = (role, user) => isSuperAdmin(user) || ['admin', 'assessor'].includes(role) || hasRole(user, 'assessor');
export const canCreateResearchIntake = (role, user) => isSuperAdmin(user) || ['admin', 'assessor', 'researcher'].includes(role) || hasRole(user, 'assessor') || hasRole(user, 'researcher');
export const canRunFullAssessment = (role, user) => isSuperAdmin(user) || role === 'admin' || hasRole(user, 'admin');
export const canEnterScores = (role, user) => isSuperAdmin(user) || ['admin', 'assessor'].includes(role) || hasRole(user, 'assessor');
export const canApprove = (role, user) => isSuperAdmin(user) || role === 'admin' || hasRole(user, 'admin');
export const canManageUsers = (role, user) => isSuperAdmin(user) || role === 'admin' || hasRole(user, 'admin');
export const canUploadEvidence = (role, user) => isSuperAdmin(user) || ['admin', 'assessor', 'participant', 'researcher'].includes(role) || hasRole(user, 'assessor') || hasRole(user, 'researcher');
export const canViewAllAssessments = (role, user) => isSuperAdmin(user) || role === 'admin' || hasRole(user, 'admin');
export const canViewReports = (role, user) => isSuperAdmin(user) || ['admin', 'assessor', 'participant', 'researcher'].includes(role);

// Observer = read-only (super admin is never an observer)
export const isObserverUser = (user) =>
  !isSuperAdmin(user) && user?.role === 'observer' && !hasRole(user, 'admin') && !hasRole(user, 'assessor');

// Researcher = can only access Research-type intake + view research assessments they submitted
// (super admin is never restricted as a researcher)
export const isResearcherUser = (user) =>
  !isSuperAdmin(user) && user?.role === 'researcher' && !hasRole(user, 'admin') && !hasRole(user, 'assessor');

export const canTakeActions = (user) => isSuperAdmin(user) || !isObserverUser(user);

/* ============================================================
 * Export approval permissions
 * - Super Admin: full power, can export anything directly + approve
 * - Lead Enterprise Assessor: can export directly + approve
 * - Enterprise Assessor: must request approval to export
 * - Everyone else falls back to legacy admin/authority gating
 * ============================================================ */

export const isLeadEnterpriseAssessor = (user) =>
  user?.role === 'lead_enterprise_assessor' || hasRole(user, 'lead_enterprise_assessor');

export const isEnterpriseAssessor = (user) =>
  user?.role === 'enterprise_assessor' || hasRole(user, 'enterprise_assessor');

/** Can directly export reports without needing approval. */
export const canExportReports = (user) =>
  isSuperAdmin(user) ||
  isLeadEnterpriseAssessor(user) ||
  user?.role === 'admin' ||
  hasRole(user, 'admin');

/** Must submit an export approval request before downloading. */
export const mustRequestExportApproval = (user) => isEnterpriseAssessor(user);

/** Can approve / reject pending export approval requests. */
export const canApproveExports = (user) =>
  isSuperAdmin(user) || isLeadEnterpriseAssessor(user);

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