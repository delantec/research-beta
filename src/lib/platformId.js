/**
 * Platform ID system
 * Authority (admin)           → A-N
 * CAS Accredited Assessor     → CA-N
 * Institutional Participant   → IP-N
 * Researcher                  → R-N
 * Observer                    → O-N
 * Trainee                     → T-N
 */

export const ROLE_ID_PREFIX = {
  admin: "A",
  assessor: "CA",
  participant: "IP",
  researcher: "R",
  ideas_researcher: "IR",
  observer: "O",
  trainee: "T",
};

/** Returns the prefix for a user based on their primary role */
export function getPrefixForRole(role) {
  return ROLE_ID_PREFIX[role] || "U";
}

/**
 * Given a list of all users (from manageUsers list) and a target role,
 * compute the next sequential number for that prefix.
 */
export function getNextIdForRole(users, role) {
  const prefix = getPrefixForRole(role);
  const pattern = new RegExp(`^${prefix}-(\\d+)$`);
  let max = 0;
  for (const u of users) {
    if (u.platform_id) {
      const m = u.platform_id.match(pattern);
      if (m) max = Math.max(max, parseInt(m[1], 10));
    }
  }
  return `${prefix}-${max + 1}`;
}

/** Capitalize the first letter of a name/string */
export function capitalizeName(name) {
  if (!name) return "";
  return name
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}