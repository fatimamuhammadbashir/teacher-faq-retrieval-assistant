import type {
  DocumentDetail,
  DocumentsResponse,
  Meta,
  SearchResponse,
  UnresolvedResponse,
} from '../types'

export const metaFixture: Meta = {
  service: 'teacher-faq-retrieval',
  version: '1.0.0',
  document_count: 12,
  section_count: 47,
  tag_count: 40,
  tags: ['homework', 'behaviour', 'exams', 'safeguarding'],
  last_reviewed: '2026-10-03',
  unresolved_count: 1,
  limits: {
    top_k_default: 3,
    top_k_max: 5,
    max_query_length: 500,
  },
  thresholds: {
    min_score: 0.35,
    min_keyword_score: 0.5,
  },
  weights: {
    keyword: 0.55,
    tag: 0.25,
    title: 0.15,
    fuzzy: 0.05,
  },
  sample_questions: {
    answerable: [
      'How much homework should Year 7 get?',
      'Who do I tell if I am worried about a student?',
    ],
    tag_filtered: [
      {
        query: 'What happens if a student misses an exam?',
        tag: 'exams',
      },
    ],
    unanswerable: ['What is the cafeteria menu this week?'],
  },
}

export const resolvedFixture: SearchResponse = {
  query: 'How much homework should Year 7 get?',
  normalized_query: 'how much homework should year 7 get',
  tag_filter: null,
  resolved: true,
  fallback_message: null,
  corrections: {},
  suggestions: [],
  results: [
    {
      doc_id: 'HW-001',
      title: 'Homework Policy',
      owner: 'Academic Office',
      reviewed: '2026-09-01',
      tags: ['homework', 'workload', 'assessment'],
      section: 'Time expectations',
      section_id: 'HW-001-S1',
      source_file: 'data/documents/homework_policy.md',
      excerpt:
        'Year 7 students should expect 45 to 60 minutes of homework per night.',
      score: 0.82,
      score_breakdown: {
        keyword: 1,
        tag: 1,
        title: 0.0667,
        fuzzy: 0,
      },
      matched_terms: ['homework', 'year', '7'],
      citation:
        "Homework Policy (HW-001), section 'Time expectations', data/documents/homework_policy.md",
    },
    {
      doc_id: 'HW-001',
      title: 'Homework Policy',
      owner: 'Academic Office',
      reviewed: '2026-09-01',
      tags: ['homework', 'workload', 'assessment'],
      section: 'Support and missed homework',
      section_id: 'HW-001-S3',
      source_file: 'data/documents/homework_policy.md',
      excerpt:
        'The homework club runs every Tuesday and Thursday from 3:30pm to 4:30pm in the library.',
      score: 0.61,
      score_breakdown: {
        keyword: 0.6,
        tag: 1,
        title: 0,
        fuzzy: 0,
      },
      matched_terms: ['homework'],
      citation:
        "Homework Policy (HW-001), section 'Support and missed homework', data/documents/homework_policy.md",
    },
  ],
}

export const fallbackFixture: SearchResponse = {
  query: 'What is the cafeteria menu this week?',
  normalized_query: 'what is the cafeteria menu this week',
  tag_filter: null,
  resolved: false,
  fallback_message:
    'I could not find an approved document that answers this question. The question has been logged so the policy index can be improved.',
  corrections: {},
  results: [],
  suggestions: [
    {
      doc_id: 'AS-002',
      title: 'Marking and Feedback Policy',
      section: 'Reports and grades',
      score: 0.17,
    },
  ],
}

export const documentsFixture: DocumentsResponse = {
  count: 2,
  tags: ['homework', 'assessment', 'marking'],
  documents: [
    {
      doc_id: 'HW-001',
      title: 'Homework Policy',
      owner: 'Academic Office',
      reviewed: '2026-09-01',
      tags: ['homework', 'workload', 'assessment'],
      section_count: 3,
      source_file: 'data/documents/homework_policy.md',
    },
    {
      doc_id: 'AS-002',
      title: 'Marking and Feedback Policy',
      owner: 'Teaching and Learning Team',
      reviewed: '2026-09-05',
      tags: ['assessment', 'marking', 'feedback'],
      section_count: 4,
      source_file: 'data/documents/marking_and_feedback_policy.md',
    },
  ],
}

export const documentFixture: DocumentDetail = {
  doc_id: 'HW-001',
  title: 'Homework Policy',
  owner: 'Academic Office',
  reviewed: '2026-09-01',
  tags: ['homework', 'workload', 'assessment'],
  source_file: 'data/documents/homework_policy.md',
  sections: [
    {
      section_id: 'HW-001-S1',
      heading: 'Time expectations',
      text: 'Year 7 students should expect 45 to 60 minutes of homework per night.',
      keywords: ['homework', 'year', 'students'],
    },
    {
      section_id: 'HW-001-S2',
      heading: 'Setting and recording',
      text: 'Teachers must set homework in the shared planner.',
      keywords: ['teachers', 'homework', 'planner'],
    },
  ],
}

export const unresolvedFixture: UnresolvedResponse = {
  count: 2,
  records: [
    {
      timestamp_utc: '2026-11-20T10:15:00Z',
      query: 'What is the cafeteria menu this week?',
      normalized_query: 'what is the cafeteria menu this week',
      reason: 'below_threshold',
      best_score: 0.17,
      best_doc_id: 'AS-002',
      tag_filter: null,
    },
    {
      timestamp_utc: '2026-11-21T09:30:00Z',
      query: 'When is the next school bus departing?',
      normalized_query: 'when is the next school bus departing',
      reason: 'no_match',
      best_score: 0,
      best_doc_id: null,
      tag_filter: null,
    },
  ],
}
