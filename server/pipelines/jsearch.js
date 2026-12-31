const axios = require("axios");
const { normalizeJSearch } = require("./normalize");
const QUERIES = [
  ["Software Development Engineer","SDE"],["Data Science","Data Science"],["Machine Learning","ML"],
  ["Artificial Intelligence","AI"],["Cloud Computing","Cloud Computing"],["Cybersecurity","Cybersecurity"]
];
function createJSearchProvider({ key, http = axios }) {
  if (!key) throw new Error("JSearch key required");
  return {
    name:"jsearch",
    queries:QUERIES,
    async fetchPage(query, domain, page, now) {
      const { data } = await http.get("https://jsearch.p.rapidapi.com/search", {
        timeout:10000,
        maxRedirects:0,
        maxContentLength:2_000_000,
        params:{ query, page:String(page), num_pages:"1", date_posted:"month" },
        headers:{"x-rapidapi-key":key,"x-rapidapi-host":"jsearch.p.rapidapi.com"}
      });
      if (!Array.isArray(data?.data)) throw new Error("Malformed provider result");
      return { jobs:data.data.map(item => normalizeJSearch(item,domain,now)).filter(Boolean), received:data.data.length };
    }
  };
}
module.exports = { createJSearchProvider };
