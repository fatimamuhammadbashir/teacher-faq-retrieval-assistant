export interface ScoreBreakdown {
  keyword: number
  tag: number
  title: number
  fuzzy: number
}

export interface SearchResult {
  doc_id: string
  title: string
  owner: string
  reviewed: string
  tags: string[]
  section: string
  section_id: string
  source_file: string
  excerpt: string
  score: number
  score_breakdown: ScoreBreakdown
  matched_terms: string[]
  citation: string
}

export interface Suggestion {
  doc_id: string
  title: string
  section: string
  score: number
}

export interface SearchResponse {
  query: string
  normalized_query: string
  tag_filter: string | null
  resolved: boolean
  fallback_message: string | null
  corrections: Record<string, string>
  results: SearchResult[]
  suggestions: Suggestion[]
}

export interface DocumentSummary {
  doc_id: string
  title: string
  owner: string
  reviewed: string
  tags: string[]
  section_count: number
  source_file: string
}

export interface DocumentsResponse {
  count: number
  tags: string[]
  documents: DocumentSummary[]
}

export interface DocumentSection {
  section_id: string
  heading: string
  text: string
  keywords: string[]
}

export interface DocumentDetail {
  doc_id: string
  title: string
  owner: string
  reviewed: string
  tags: string[]
  source_file: string
  sections: DocumentSection[]
}

export interface UnresolvedRecord {
  timestamp_utc: string
  query: string
  normalized_query: string
  reason: string
  best_score: number
  best_doc_id: string | null
  tag_filter: string | null
}

export interface UnresolvedResponse {
  count: number
  records: UnresolvedRecord[]
}

export interface SampleQuestions {
  answerable: string[]
  tag_filtered: Array<{ query: string; tag: string }>
  unanswerable: string[]
}

export interface Meta {
  service: string
  version: string
  document_count: number
  section_count: number
  tag_count: number
  tags: string[]
  last_reviewed: string | null
  unresolved_count: number
  limits: {
    top_k_default: number
    top_k_max: number
    max_query_length: number
  }
  thresholds: {
    min_score: number
    min_keyword_score: number
  }
  weights: {
    keyword: number
    tag: number
    title: number
    fuzzy: number
  }
  sample_questions: SampleQuestions
}

export interface HealthResponse {
  status: string
  service: string
  version: string
  document_count: number
  section_count: number
}

export interface ApiErrorShape {
  error: {
    type: string
    message: string
  }
}

export interface RecentQuestion {
  query: string
  tag: string | null
  top_k: number
  resolved: boolean
  resultLabel: string | null
  askedAt: string
}
