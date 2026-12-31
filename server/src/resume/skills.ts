// Explicit vocabulary, not a prediction of proficiency.
const aliases: Record<string, readonly string[]> = {
  "Python":["python"], "Java":["java"], "JavaScript":["javascript","js"], "TypeScript":["typescript","ts"],
  "C++":["c++","cpp"], "C#":["c#","csharp"], "Go":["golang"], "Rust":["rust"], "SQL":["sql"],
  "React":["react","react.js","reactjs"], "Node.js":["node.js","nodejs"], "Express":["express.js","expressjs","express"],
  "FastAPI":["fastapi"], "Django":["django"], "Flask":["flask"], "Spring Boot":["spring boot"],
  "PostgreSQL":["postgresql","postgres"], "MongoDB":["mongodb","mongo db"], "MySQL":["mysql"], "Redis":["redis"],
  "Git":["git"], "Docker":["docker"], "Kubernetes":["kubernetes","k8s"], "AWS":["aws","amazon web services"],
  "Azure":["azure"], "GCP":["gcp","google cloud platform"], "Linux":["linux"], "REST APIs":["rest api","rest apis","restful"],
  "Machine Learning":["machine learning"], "Deep Learning":["deep learning"], "NLP":["nlp","natural language processing"],
  "Pandas":["pandas"], "NumPy":["numpy"], "Scikit-learn":["scikit-learn","sklearn"], "PyTorch":["pytorch"], "TensorFlow":["tensorflow"],
  "XGBoost":["xgboost"], "Power BI":["power bi"], "Tableau":["tableau"], "Excel":["excel"], "Spark":["apache spark","pyspark"],
  "LangChain":["langchain"], "RAG":["retrieval augmented generation","retrieval-augmented generation","rag"], "LLMs":["llm","llms","large language models"],
  "HTML":["html","html5"], "CSS":["css","css3"], "Tailwind CSS":["tailwind css","tailwindcss"], "Testing":["unit testing","integration testing"],
  "CI/CD":["ci/cd","continuous integration"], "Terraform":["terraform"], "Kafka":["kafka"], "Data Engineering":["data engineering"],
  "ETL":["etl"], "Data Visualization":["data visualization"], "Statistics":["statistics"]
};
export const knownSkills = Object.keys(aliases).sort();
const escape = (value:string) => value.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
export function detectSkills(text:string): string[] {
  return knownSkills.filter(skill => aliases[skill].some(alias => new RegExp("(?<![\\p{L}\\p{N}_+#])"+escape(alias)+"(?![\\p{L}\\p{N}_+#])","iu").test(text)));
}
export function extractSuggestions(text:string) {
  // A mention is not proof of competence. No grades or experience are inferred.
  const yearMatches = [...text.matchAll(/(?:graduation(?: year)?|expected graduation)\s*[:–-]?\s*(20\d{2})/gi)];
  const years = [...new Set(yearMatches.map(match=>Number(match[1])))];
  return { suggestedSkills: detectSkills(text), suggestedGraduationYear: years.length===1 ? years[0] : null };
}
