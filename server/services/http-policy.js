const DOMAINS = new Set(["all", "SDE", "Data Science", "ML", "AI", "Cloud Computing", "Cybersecurity"]);
const TYPES = new Map([["all", null], ["internship", "INTERN"], ["fulltime", "FULLTIME"], ["parttime", "PARTTIME"], ["contract", "CONTRACTOR"]]);

class InputError extends Error {
  constructor(message) { super(message); this.status = 400; }
}
function boundedInteger(value, fallback, max, name) {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) throw new InputError(name + " must be a positive integer");
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number > max) throw new InputError(name + " exceeds the maximum of " + max);
  return number;
}
function parseJobQuery(query) {
  const { domain = "all", type = "all", remote = "false" } = query;
  if (!DOMAINS.has(domain)) throw new InputError("Invalid domain");
  if (!TYPES.has(type)) throw new InputError("Invalid employment type");
  if (remote !== "true" && remote !== "false") throw new InputError("Invalid remote filter");
  const page = boundedInteger(query.page, 1, 1000, "page");
  const limit = boundedInteger(query.limit, 20, 100, "limit");
  const filter = { job_id: { $not: /^seed-/ }, is_demo: { $ne: true }, expired: { $ne: true } };
  if (domain !== "all") filter.domain = domain;
  if (TYPES.get(type)) filter.job_employment_type = TYPES.get(type);
  if (remote === "true") filter.job_is_remote = true;
  return { filter, page, limit };
}
function allowedOrigins(env = process.env) {
  const values = (env.CLIENT_URL || "http://localhost:5173").split(",").map(v => v.trim()).filter(Boolean);
  if (env.VERCEL_URL) values.push("https://" + env.VERCEL_URL);
  return new Set(values.map(value => {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
      throw new Error("CLIENT_URL must contain exact HTTP(S) origins");
    }
    return url.origin;
  }));
}
function parseCredentials(body, registering = false) {
  if (!body || typeof body.email !== "string" || typeof body.password !== "string") throw new InputError("Email and password are required");
  const email = body.email.trim().toLowerCase();
  const password = body.password;
  if (email.length > 254 || !/^\S+@\S+\.\S+$/.test(email) || !password || Buffer.byteLength(password) > 72) throw new InputError("Invalid email or password");
  if (registering && password.length < 8) throw new InputError("Password must be at least 8 characters");
  return { email, password };
}
module.exports = { InputError, parseJobQuery, allowedOrigins, parseCredentials };
