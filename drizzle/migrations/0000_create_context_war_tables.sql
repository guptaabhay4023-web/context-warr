CREATE TABLE public.analysis_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id text NOT NULL,
  question text NOT NULL,
  subject_name text,
  document_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX analysis_cases_created_at_idx ON public.analysis_cases (created_at DESC, id);

CREATE TABLE public.case_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  analysis_case_id uuid NOT NULL REFERENCES public.analysis_cases(id) ON DELETE CASCADE,
  doc_id text NOT NULL,
  content text NOT NULL,
  position integer NOT NULL DEFAULT 0,
  category text NOT NULL DEFAULT 'unknown',
  authority text NOT NULL DEFAULT 'Unknown',
  status text NOT NULL DEFAULT 'unrelated',
  is_evidence boolean NOT NULL DEFAULT false,
  UNIQUE (analysis_case_id, doc_id)
);
CREATE INDEX case_documents_case_position_idx ON public.case_documents (analysis_case_id, position);

CREATE TABLE public.analysis_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  analysis_case_id uuid NOT NULL UNIQUE REFERENCES public.analysis_cases(id) ON DELETE CASCADE,
  decision text NOT NULL CHECK (decision IN ('eligible', 'ineligible', 'insufficient_info')),
  evidence text[] NOT NULL DEFAULT '{}',
  evidence_count integer NOT NULL DEFAULT 0,
  explanation text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX analysis_results_decision_idx ON public.analysis_results (decision);

CREATE TABLE public.test_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  total integer NOT NULL,
  passed integer NOT NULL,
  failed integer NOT NULL,
  results jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX test_runs_created_at_idx ON public.test_runs (created_at DESC);

GRANT ALL ON public.analysis_cases, public.case_documents, public.analysis_results, public.test_runs TO service_role;
REVOKE ALL ON public.analysis_cases, public.case_documents, public.analysis_results, public.test_runs FROM anon, authenticated;

ALTER TABLE public.analysis_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.case_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analysis_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_runs ENABLE ROW LEVEL SECURITY;