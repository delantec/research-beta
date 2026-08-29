/**
 * C.A.S. Research Beta v1.0 — Role Definitions
 * admin      = Platform Administrator
 * researcher = Research Beta Participant
 */

export const ROLES = {
  ADMIN: 'admin',
  RESEARCHER: 'researcher',
  IDEAS_RESEARCHER: 'ideas_researcher',
};

export const ROLE_LABELS = {
  admin: 'Admin',
  researcher: 'Researcher',
  ideas_researcher: 'I.D.E.A.S. Researcher',
};

export const ROLE_COLORS = {
  admin: 'bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-900/40 dark:text-purple-300 dark:border-purple-700',
  researcher: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/40 dark:text-amber-300 dark:border-amber-700',
  ideas_researcher: 'bg-teal-100 text-teal-800 border-teal-200 dark:bg-teal-900/40 dark:text-teal-300 dark:border-teal-700',
};

/** Returns all roles for a user (prefers the multi-role array, falls back to single role) */
export const getUserRoles = (user) => {
  if (!user) return [];
  if (Array.isArray(user.roles) && user.roles.length > 0) {
    return [...new Set(user.roles.filter(Boolean))];
  }
  const role = user.role || '';
  return role ? [role] : [];
};

export const hasRole = (user, role) => user?.role === role;

export const isAdmin = (user) => user?.role === 'admin';
export const isResearcher = (user) => user?.role === 'researcher' || user?.role === 'ideas_researcher';
export const isIdeasResearcher = (user) => user?.role === 'ideas_researcher';

// Researchers can create research-type assessments only
export const canCreateAssessments = (role, user) => isAdmin(user) || isResearcher(user);
export const canCreateResearchIntake = (role, user) => isAdmin(user) || isResearcher(user);
export const canRunFullAssessment = (role, user) => isAdmin(user);
export const canEnterScores = (role, user) => isAdmin(user) || isResearcher(user);
export const canApprove = (role, user) => isAdmin(user);
export const canManageUsers = (role, user) => isAdmin(user);
export const canUploadEvidence = (role, user) => isAdmin(user) || isResearcher(user);
export const canViewAllAssessments = (role, user) => isAdmin(user);
export const canViewReports = (role, user) => isAdmin(user) || isResearcher(user);

// No observer concept in research beta
export const isObserverUser = (user) => false;

// Everyone in research beta can take actions (no observer lockouts)
export const canTakeActions = (user) => true;

// Researchers are the primary users in this beta
export const isResearcherUser = (user) => !isAdmin(user) && (user?.role === 'researcher' || user?.role === 'ideas_researcher');

// Export: research-only beta — everyone exports directly, no approval needed
export const canExportReports = (user) => !!user;
export const mustRequestExportApproval = (user) => false;
export const canApproveExports = (user) => isAdmin(user);

export const isSuperAdmin = (user) => isAdmin(user);

// Legacy compat — these roles no longer exist
export const isLeadEnterpriseAssessor = () => false;
export const isEnterpriseAssessor = () => false;

export const isIntakeComplete = (assessment) => {
  const base = [
    'organization_name', 'system_product_name', 'system_type',
    'primary_url', 'assessment_type', 'scope_description',
    'included_components', 'excluded_components',
  ];
  const researchFields = ['researcher_full_name', 'researcher_school', 'researcher_school_email', 'researcher_orcid'];
  const required = assessment?.assessment_type === 'Research'
    ? [...base, ...researchFields]
    : [...base];

  return required.every((f) => assessment?.[f] && String(assessment[f]).trim().length > 0);
};