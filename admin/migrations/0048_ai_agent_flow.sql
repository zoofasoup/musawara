-- AI agent, step 2: the agent's steps, rules and tools, kept as one document per agent. Empty = the near-blank default (shared/aiFlow.ts).
ALTER TABLE ai_agents ADD COLUMN flow_json TEXT NOT NULL DEFAULT '';
