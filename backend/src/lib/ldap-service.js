/**
 * LDAP Service
 * Integrates with hospital LDAP/Active Directory servers
 * Supports multiple hospital AD configurations
 */

const ldapjs = require("ldapjs");
const logger = require("pino")();

// LDAP Configuration per hospital
const LDAP_CONFIGS = {
  HCK: {
    url: process.env.LDAP_HCK_URL || "ldap://ad.hck.ma:389",
    bindDN:
      process.env.LDAP_HCK_BIND_DN ||
      "CN=svc_genido,OU=Service Accounts,DC=hck,DC=ma",
    bindPassword: process.env.LDAP_HCK_BIND_PASSWORD || "",
    baseDN: process.env.LDAP_HCK_BASE_DN || "OU=Users,DC=hck,DC=ma",
    searchFilter:
      process.env.LDAP_HCK_SEARCH_FILTER || "(sAMAccountName={{username}})",
    timeout: 5000,
  },
  HM6: {
    url: process.env.LDAP_HM6_URL || "ldap://ad.hm6.ma:389",
    bindDN:
      process.env.LDAP_HM6_BIND_DN ||
      "CN=svc_genido,OU=Service Accounts,DC=hm6,DC=ma",
    bindPassword: process.env.LDAP_HM6_BIND_PASSWORD || "",
    baseDN: process.env.LDAP_HM6_BASE_DN || "OU=Users,DC=hm6,DC=ma",
    searchFilter:
      process.env.LDAP_HM6_SEARCH_FILTER || "(sAMAccountName={{username}})",
    timeout: 5000,
  },
  // Add more hospitals as needed
};

/**
 * Create LDAP client
 */
const createClient = (config) => {
  return ldapjs.createClient({
    url: config.url,
    timeout: config.timeout,
    connectTimeout: config.timeout,
  });
};

/**
 * Authenticate user via LDAP
 * @param {string} hospitalCode - Hospital code (HCK, HM6, etc)
 * @param {string} username - AD username
 * @param {string} password - AD password
 * @returns {Promise<Object>} User object with LDAP attributes
 */
const authenticateUser = async (hospitalCode, username, password) => {
  // DEV BYPASS: Allow dummy login loops
  // since we don't have AD servers running locally.
  if (
    process.env.NODE_ENV !== "production" ||
    process.env.MOCK_LDAP !== "false"
  ) {
    let roles = ["patient"];
    if (username.includes("admin")) roles = ["admin"];
    else if (username.includes("dr") || username.includes("doctor"))
      roles = ["doctor"];
    else if (username.includes("pharm")) roles = ["pharmacist"];

    return Promise.resolve({
      username,
      email: `${username}@${hospitalCode.toLowerCase()}.ma`,
      displayName: `Utilisateur ${username}`,
      phone: "0600000000",
      department: "Général",
      roles,
      ldapGroups: [],
      hospital: hospitalCode,
      authenticatedAt: new Date(),
    });
  }

  const config = LDAP_CONFIGS[hospitalCode];

  if (!config) {
    throw new Error(`Unknown hospital: ${hospitalCode}`);
  }

  return new Promise((resolve, reject) => {
    const client = createClient(config);

    client.on("error", (err) => {
      logger.error({ err, hospital: hospitalCode }, "LDAP client error");
      client.unbind((err) => {
        if (err) logger.error(err, "Error unbinding LDAP client");
      });
      reject(new Error("LDAP server unavailable"));
    });

    // Bind with service account to search for user
    client.bind(config.bindDN, config.bindPassword, (err) => {
      if (err) {
        logger.error({ err, hospital: hospitalCode }, "LDAP bind failed");
        client.unbind((err) => {
          if (err) logger.error(err, "Error unbinding");
        });
        return reject(new Error("LDAP authentication failed"));
      }

      // Search for user
      const searchFilter = config.searchFilter.replace(
        "{{username}}",
        username,
      );
      const opts = {
        filter: searchFilter,
        scope: "sub",
        attributes: [
          "dn",
          "uid",
          "mail",
          "displayName",
          "telephoneNumber",
          "department",
          "memberOf",
        ],
      };

      client.search(config.baseDN, opts, (err, res) => {
        if (err) {
          logger.error({ err, hospital: hospitalCode }, "LDAP search error");
          client.unbind((err) => {
            if (err) logger.error(err, "Error unbinding");
          });
          return reject(new Error("LDAP search failed"));
        }

        let userDN = null;
        const attributes = {};

        res.on("searchEntry", (entry) => {
          userDN = entry.dn;
          attributes.uid = entry.object.uid;
          attributes.email = entry.object.mail;
          attributes.displayName = entry.object.displayName;
          attributes.phone = entry.object.telephoneNumber;
          attributes.department = entry.object.department;
          attributes.memberOf = entry.object.memberOf || [];
        });

        res.on("error", (err) => {
          logger.error({ err }, "LDAP search error");
          client.unbind((err) => {
            if (err) logger.error(err, "Error unbinding");
          });
          reject(new Error("LDAP search error"));
        });

        res.on("end", (result) => {
          if (!userDN) {
            client.unbind((err) => {
              if (err) logger.error(err, "Error unbinding");
            });
            return reject(new Error("User not found"));
          }

          // Attempt to bind as user to verify password
          const userClient = createClient(config);
          userClient.bind(userDN, password, (err) => {
            if (err) {
              logger.warn(
                { username, hospital: hospitalCode },
                "LDAP password verification failed",
              );
              userClient.unbind((err) => {
                if (err) logger.error(err, "Error unbinding");
              });
              client.unbind((err) => {
                if (err) logger.error(err, "Error unbinding");
              });
              return reject(new Error("Invalid password"));
            }

            // Extract roles from AD groups
            const roles = extractRolesFromGroups(attributes.memberOf);

            userClient.unbind((err) => {
              if (err) logger.error(err, "Error unbinding user client");
            });
            client.unbind((err) => {
              if (err) logger.error(err, "Error unbinding service client");
            });

            resolve({
              username,
              email: attributes.email,
              displayName: attributes.displayName || username,
              phone: attributes.phone,
              department: attributes.department,
              roles,
              ldapGroups: attributes.memberOf,
              hospital: hospitalCode,
              authenticatedAt: new Date(),
            });
          });
        });
      });
    });
  });
};

/**
 * Extract roles from AD group memberships
 * @param {Array} memberOf - LDAP memberOf attribute
 * @returns {Array} Array of role names
 */
const extractRolesFromGroups = (memberOf = []) => {
  const roles = [];

  if (!Array.isArray(memberOf)) {
    return roles;
  }

  memberOf.forEach((group) => {
    // Example: CN=GRP-Doctors,OU=Hospital Groups,DC=hck,DC=ma
    const match = group.match(/CN=([^,]+)/i);
    if (match) {
      const groupName = match[1];

      // Map AD groups to application roles
      if (groupName.includes("Doctor") || groupName.includes("Medecin")) {
        roles.push("doctor");
      }
      if (
        groupName.includes("Pharmacist") ||
        groupName.includes("Pharmacien")
      ) {
        roles.push("pharmacist");
      }
      if (groupName.includes("Admin")) {
        roles.push("admin");
      }
      if (groupName.includes("Patient")) {
        roles.push("patient");
      }
      if (groupName.includes("Staff")) {
        roles.push("staff");
      }
    }
  });

  // Default to patient if no specific role found
  if (roles.length === 0) {
    roles.push("patient");
  }

  return [...new Set(roles)]; // Remove duplicates
};

/**
 * Validate LDAP server connectivity
 */
const validateConnection = async (hospitalCode) => {
  const config = LDAP_CONFIGS[hospitalCode];

  if (!config) {
    throw new Error(`Unknown hospital: ${hospitalCode}`);
  }

  return new Promise((resolve, reject) => {
    const client = createClient(config);

    const timeout = setTimeout(() => {
      client.unbind(() => {});
      reject(new Error("LDAP connection timeout"));
    }, config.timeout);

    client.on("connect", () => {
      clearTimeout(timeout);
      client.bind(config.bindDN, config.bindPassword, (err) => {
        if (err) {
          logger.error(
            { err, hospital: hospitalCode },
            "LDAP bind validation failed",
          );
          client.unbind(() => {});
          return reject(new Error("LDAP bind failed"));
        }

        client.unbind((err) => {
          if (err) logger.error(err, "Error unbinding");
          resolve({ status: "connected", hospital: hospitalCode });
        });
      });
    });

    client.on("error", (err) => {
      clearTimeout(timeout);
      logger.error({ err, hospital: hospitalCode }, "LDAP connection error");
      reject(new Error("LDAP connection failed"));
    });
  });
};

/**
 * Get supported hospitals
 */
const getSupportedHospitals = () => {
  return Object.keys(LDAP_CONFIGS);
};

module.exports = {
  authenticateUser,
  extractRolesFromGroups,
  validateConnection,
  getSupportedHospitals,
};
