# Compatibility baseline

The current engine is a deterministic baseline, not a trained model or employer ATS. Users confirm skills and optionally enter project evidence and graduation/experience information before analysis. Resume and listing IDs are scoped and validated. No documents are sent to any AI service.

- Recognizes known technology names and aliases, using explicit required/preferred headings or words. Mentions in ambiguous and alternative expressions are unclassified.
- Available score components: required skill coverage (40), preferred skill coverage (10), and project evidence coverage (25). Each is computed as the proportion of detected skills represented in user-confirmed fields. Weights are normalized over available components; no applicable evidence produces an unscored result. The requested semantic and clarity components are not implemented.
- Explicit graduation-year and minimum experience checks produce three separate eligibility states. Education remains insufficient information pending a confirmed profile schema. Missing confirmed skills are gaps, not proof of inability. Location and education eligibility require human review.
- A score cannot determine shortlisting. No machine-learned ranking, semantic embeddings, recommendations, persistent cached analyses or evaluation dataset has been implemented here.
- Heuristic classification can misread complex phrasing and project descriptions. The user should review the original job description and confirm actual evidence.
