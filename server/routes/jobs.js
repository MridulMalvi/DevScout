const express = require("express");
const Job = require("../models/Job");
const auth = require("../middleware/auth");
const { parseJobQuery } = require("../services/http-policy");
const router = express.Router();
router.get("/", auth, async (req, res, next) => {
  try {
    const { filter, page, limit } = parseJobQuery(req.query);
    const [jobs, total] = await Promise.all([
      Job.find(filter).sort({ job_posted_at_datetime_utc: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Job.countDocuments(filter),
    ]);
    res.json({ jobs, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (err) { next(err); }
});
module.exports = router;
