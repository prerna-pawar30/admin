export const USER_ROLES = {
  SUPER_ADMIN: 0,
  ADMIN: 1,
  MANAGER: 2,
  EXECUTIVE: 3, // Fixed spelling
  AGENT: 4,
};

export const ROLE_LABELS = {
  0: "Super Admin",
  1: "Admin",
  2: "Manager",
  3: "Executive", // Fixed spelling
  4: "Agent",
};

export const ADMIN_HOME_PATH = "/";                      // Analysis page
export const EMPLOYEE_HOME_PATH = "/workforce/dashboard"; // My Dashboard

/** Super Admin (0) aur Admin (1) ko admin mana jaata hai */
export const isAdminRole = (role) =>
  role !== null && role !== undefined && role !== "" &&
  [USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN].includes(Number(role));

/** Login ke baad kaunsa page khulega: Admin → Analysis, baaki sab → My Dashboard */
export const getHomePath = (role) => (isAdminRole(role) ? ADMIN_HOME_PATH : EMPLOYEE_HOME_PATH);
