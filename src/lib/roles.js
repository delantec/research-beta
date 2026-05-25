// Role-based access control and permission checking

export const ROLE_LABELS = {
  admin: "Admin",
  authority: "CAS Authority",
  assessor: "CAS Assessor",
  researcher: "Researcher",
  observer: "Observer",
  user: "User",
};

/**
 * Get all roles for a user (may have multiple)
 */
export function getUserRoles(user) {
  if (!user) return [];
  const roles = [];
  if (user.roles && Array.isArray(user.roles)) {
    roles.push(...user.roles);
  }
  if (user.role && !roles.includes(user.role)) {
    roles.push(user.role);
  }
  return [...new Set(roles)];
}

/**
 * Check if user can create new assessments
 */
export function canCreateAssessments(role, user) {
  if (!role) return false;
  return ["admin", "assessor", "authority"].includes(role);
}

/**
 * Check if user can create research-type assessments
 */
export function canCreateResearchIntake(role, user) {
  if (!role) return false;
  return ["admin", "authority", "researcher"].includes(role);
}

/**
 * Check if user is a researcher
 */
export function isResearcherUser(user) {
  if (!user) return false;
  const roles = getUserRoles(user);
  return roles.includes("researcher");
}

/**
 * Check if user can upload evidence
 */
export function canUploadEvidence(role, user) {
  if (!role) return false;
  return ["admin", "assessor", "authority"].includes(role);
}

/**
 * Check if user can enter/edit scores
 */
export function canEnterScores(role, user) {
  if (!role) return false;
  return ["admin", "assessor", "authority"].includes(role);
}

/**
 * Check if user can approve/certify assessments
 */
export function canApprove(role, user) {
  if (!role) return false;
  return ["admin", "authority"].includes(role);
}

/**
 * Check if user can view all assessments (vs only their own)
 */
export function canViewAllAssessments(role, user) {
  if (!role) return false;
  return ["admin", "authority"].includes(role);
}

/**
 * Check if user can manage other users
 */
export function canManageUsers(role, user) {
  if (!role || !user) return false;
  // Only true admin (role=admin) or Delante (by name check in component)
  return role === "admin";
}

/**
 * Check if intake form is complete (all required fields filled)
 */
export function isIntakeComplete(assessment) {
  if (!assessment) return false;
  const required = [
    "organization_name",
    "system_product_name",
    "system_type",
    "primary_url",
    "assessment_type",
    "scope_description",
    "included_components",
    "excluded_components",
  ];
  return required.every(field => assessment[field] && assessment[field].toString().trim());
}

/**
 * Check if assessment is in a state where user can view/edit
 */
export function canViewAssessment(assessment, user) {
  if (!user || !assessment) return false;
  const roles = getUserRoles(user);

  // Admins and authorities can view all
  if (roles.includes("admin") || roles.includes("authority")) return true;

  // Assessors can view their own or assessments they're assigned to
  if (roles.includes("assessor")) {
    return assessment.created_by === user.email || assessment.assessor_email === user.email;
  }

  // Researchers can view their own research assessments
  if (roles.includes("researcher")) {
    return assessment.created_by === user.email && assessment.assessment_type === "Research";
  }

  return false;
}

/**
 * Get human-readable role label
 */
export function getRoleLabel(role) {
  return ROLE_LABELS[role] || role;
}