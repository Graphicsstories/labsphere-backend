
const MSG91_BASE_URL = "https://control.msg91.com/api/v5/otp";

function getConfig() {
  const authkey = process.env.MSG91_AUTH_KEY;
  const templateId = process.env.MSG91_TEMPLATE_ID;

  if (!authkey || !templateId) {
    throw new Error("MSG91 configuration is incomplete.");
  }

  return { authkey, templateId };
}

function formatMobile(phone) {
  const mobile = String(phone || "").replace(/\D/g, "");

  if (mobile.length < 6 || mobile.length > 15) {
    throw new Error("Invalid mobile number.");
  }

  return mobile;
}

async function msg91Request(url, options = {}) {
  const { authkey } = getConfig();

  const response = await fetch(url, {
    ...options,
    headers: {
      authkey,
      ...(options.headers || {})
    }
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok || result.type !== "success") {
    console.error("MSG91 diagnostic:", {
      httpStatus: response.status,
      responseType: result.type || "not provided",
      message: result.message || result.error || "No error message",
      code: result.code || null
    });

    throw new Error("MSG91 request failed.");
  }

  console.log("MSG91 request accepted:", {
    httpStatus: response.status,
    responseType: result.type
  });

  return result;
}

async function sendOtp(phone) {
  const { templateId } = getConfig();
  const url = new URL(MSG91_BASE_URL);

  url.searchParams.set("template_id", templateId);
  url.searchParams.set("mobile", formatMobile(phone));
  url.searchParams.set("otp_length", "6");
  url.searchParams.set("otp_expiry", "10");

  return msg91Request(url.toString(), {
    method: "POST"
  });
}

async function verifyOtp(phone, otp) {
  const url = new URL(`${MSG91_BASE_URL}/verify`);

  if (!/^\d{6}$/.test(String(otp || ""))) {
    throw new Error("Enter a valid six-digit OTP.");
  }

  url.searchParams.set("mobile", formatMobile(phone));
  url.searchParams.set("otp", String(otp));

  return msg91Request(url.toString(), {
    method: "GET"
  });
}

async function resendOtp(phone) {
  const url = new URL(`${MSG91_BASE_URL}/retry`);

  url.searchParams.set("mobile", formatMobile(phone));
  url.searchParams.set("retrytype", "text");

  return msg91Request(url.toString(), {
    method: "GET"
  });
}

module.exports = {
  sendOtp,
  verifyOtp,
  resendOtp
};
