const { OAuth2Client } = require("google-auth-library");
const { createRemoteJWKSet, jwtVerify, decodeJwt } = require("jose");

const googleClient = new OAuth2Client();

const microsoftJwks = createRemoteJWKSet(
  new URL("https://login.microsoftonline.com/common/discovery/v2.0/keys")
);

async function verifyGoogleIdToken(idToken) {
  const clientId = process.env.GOOGLE_CLIENT_ID;

  if (!clientId) {
    throw new Error("Google OAuth is not configured.");
  }

  if (!idToken || typeof idToken !== "string") {
    throw new Error("Google ID token is required.");
  }

  const ticket = await googleClient.verifyIdToken({
    idToken,
    audience: clientId
  });

  const payload = ticket.getPayload();

  if (!payload || !payload.sub || !payload.email) {
    throw new Error("Google did not provide a valid account identity.");
  }

  const email = String(payload.email).trim().toLowerCase();
  const isGmail = email.endsWith("@gmail.com");
  const isWorkspace = Boolean(payload.hd);

  return {
    providerId: payload.sub,
    email,
    name: String(payload.name || "").trim(),
    emailVerified:
      payload.email_verified === true && (isGmail || isWorkspace),
    provider: "google"
  };
}

async function verifyMicrosoftIdToken(idToken) {
  const clientId = process.env.MICROSOFT_CLIENT_ID;

  if (!clientId) {
    throw new Error("Microsoft OAuth is not configured.");
  }

  if (!idToken || typeof idToken !== "string") {
    throw new Error("Microsoft ID token is required.");
  }

  // Read tenant only to determine the issuer; it is not trusted
  // until the signature and claims are verified below.
  const untrusted = decodeJwt(idToken);
  const tenantId = String(untrusted.tid || "");

  if (!tenantId) {
    throw new Error("Microsoft token is missing its tenant identifier.");
  }

  const configuredTenant = String(
    process.env.MICROSOFT_TENANT_ID || "common"
  ).toLowerCase();

  if (
    configuredTenant !== "common" &&
    configuredTenant !== "organizations" &&
    configuredTenant !== "consumers" &&
    configuredTenant !== tenantId.toLowerCase()
  ) {
    throw new Error("This Microsoft account's tenant is not allowed.");
  }

  const issuer = `https://login.microsoftonline.com/${tenantId}/v2.0`;

  const { payload } = await jwtVerify(idToken, microsoftJwks, {
    audience: clientId,
    issuer,
    algorithms: ["RS256"]
  });

  const providerSubject = payload.oid || payload.sub;

  if (!providerSubject) {
    throw new Error("Microsoft did not provide a valid account identifier.");
  }

  const email = String(
    payload.email || payload.preferred_username || ""
  ).trim().toLowerCase();

  if (!email || !email.includes("@")) {
    throw new Error("Microsoft did not provide an email address.");
  }

  return {
    providerId: `${tenantId}:${providerSubject}`,
    email,
    name: String(payload.name || "").trim(),
    emailVerified:
      payload.email_verified === true || payload.xms_edov === true,
    provider: "microsoft"
  };
}

module.exports = {
  verifyGoogleIdToken,
  verifyMicrosoftIdToken
};
