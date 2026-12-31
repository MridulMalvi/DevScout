const { createHash } = require("node:crypto");
const clean = (value, max = 300) => typeof value === "string" ? value.trim().replace(/\s+/g," ").slice(0,max) : "";
const normalize = value => clean(value).normalize("NFKC").toLowerCase();
const dateOrNull = value => {
  if (typeof value !== "string" || !value.trim()) return null;
  const result = new Date(value);
  return Number.isFinite(result.getTime()) ? result : null;
};
function safeUrl(value) {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (!["https:","http:"].includes(url.protocol) || url.username || url.password || !url.hostname.includes(".")) return null;
    return url.href;
  } catch { return null; }
}
const EMPLOYMENT = {FULLTIME:"FULLTIME", FULL_TIME:"FULLTIME", PARTTIME:"PARTTIME", PART_TIME:"PARTTIME", CONTRACTOR:"CONTRACTOR", CONTRACT:"CONTRACTOR", INTERN:"INTERN", INTERNSHIP:"INTERN"};
function normalizeJSearch(raw, domain, now = new Date()) {
  if (!raw || typeof raw !== "object") return null;
  const id = clean(raw.job_id,500);
  const title = clean(raw.job_title);
  const company = clean(raw.employer_name);
  const url = safeUrl(raw.job_apply_link) || (Array.isArray(raw.apply_options) ? raw.apply_options.map(option => safeUrl(option?.apply_link)).find(Boolean) : null);
  if (!id || !title || !company || !url) return null;
  const city = clean(raw.job_city), state = clean(raw.job_state), country = clean(raw.job_country);
  const deadline = dateOrNull(raw.job_offer_expiration_datetime_utc);
  const posted = dateOrNull(raw.job_posted_at_datetime_utc);
  // Canonical URL preserves requisition-specific query params; only remove known tracking params.
  const canonical = new URL(url);
  canonical.hash = "";
  for (const key of [...canonical.searchParams.keys()]) if (/^(utm_|fbclid$|gclid$)/i.test(key)) canonical.searchParams.delete(key);
  canonical.searchParams.sort();
  const fingerprint = createHash("sha256").update(JSON.stringify([normalize(company),normalize(title),normalize(city),normalize(state),normalize(country),canonical.href])).digest("hex");
  const type = EMPLOYMENT[clean(raw.job_employment_type).toUpperCase()] || "UNKNOWN";
  const remote = typeof raw.job_is_remote === "boolean" ? raw.job_is_remote : null;
  return {
    job_id:id, provider_job_id:id, source_provider:"jsearch", fingerprint,
    job_title:title, employer_name:company, employer_logo:safeUrl(raw.employer_logo),
    normalized_company:normalize(company), domain,
    job_employment_type:type, job_is_remote:remote,
    work_mode:remote === true ? "remote" : "unknown",
    job_apply_link:url, job_description:typeof raw.job_description === "string" ? raw.job_description.slice(0,60000) : "",
    job_city:city, job_state:state, job_country:country,
    job_posted_at_datetime_utc:posted, application_deadline:deadline,
    last_verified_at:now, expired:!!(deadline && deadline <= now), is_demo:false
  };
}
module.exports = { normalizeJSearch, safeUrl, dateOrNull };
