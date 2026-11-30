CREATE TABLE ai_provider_daily_requests (
  provider text NOT NULL CHECK (provider IN ('groq', 'gemini')),
  usage_date date NOT NULL,
  request_count integer NOT NULL CHECK (request_count >= 0),
  PRIMARY KEY (provider, usage_date)
);
