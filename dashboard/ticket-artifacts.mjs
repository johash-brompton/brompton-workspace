// Ticket artifact registry and copy-block extraction, shared by server.mjs and its tests.

/** Artifact key (manifest.artifacts, PUT /api/tickets/:id/artifact/:key) -> file name in the ticket folder. */
export const TICKET_ARTIFACT_FILES = {
  brief: 'brief.md',
  poQuestions: 'po-questions.md',
  jiraTechAnalysis: 'jira-tech-analysis.md',
  agentTechSpec: 'agent-tech-spec.md',
  implementationPlan: 'implementation-plan.json',
  prAndQaHandover: 'pr-and-qa-handover.md',
  manualTestChecklist: 'manual-test-checklist.json',
  reviewFindings: 'review-findings.md',
  devopsHandoff: 'devops-handoff.md',
};

/** Artifacts the whole-file PUT must not overwrite. The checklist changes only through PUT /api/manual-checklist. */
export const READ_ONLY_ARTIFACT_KEYS = new Set(['manualTestChecklist']);

/** True when /senior-review left blockers that /implement-ticket has not yet fixed. */
export function hasOpenReviewBlockers(manifest = {}) {
  return manifest.workflowStage === 'IN_REVIEW' && manifest.seniorReview?.verdict === 'BLOCKED';
}

/** Drops the UTF-8 BOM that Windows PowerShell 5.1 writes, which JSON.parse rejects. */
export function stripBom(text = '') {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

/** Templates the editor offers for artifacts that no skill has generated yet. */
export const ARTIFACT_TEMPLATES = {
  jiraTechAnalysis: 'jira-tech-analysis.template.md',
  agentTechSpec: 'agent-tech-spec.template.md',
  prAndQaHandover: 'pr-and-qa-handover.template.md',
  reviewFindings: 'review-findings.template.md',
};

/**
 * Extracts fenced blocks wrapped in ````markdown ... ```` or ```text ... ```
 */
export function extractFourBacktickBlocks(markdown = '') {
  const blocks = [];
  const regex = /````(?:markdown|text|[a-zA-Z0-9_-]*)?\r?\n([\s\S]*?)````/g;
  let match;
  while ((match = regex.exec(markdown)) !== null) {
    blocks.push(match[1].trim());
  }
  return blocks;
}

/** First fenced block (3+ backticks, any language tag) after a heading. */
export function extractThreeBacktickBlockAfterHeading(markdown = '', headingSubstring = '') {
  const idx = markdown.toLowerCase().indexOf(headingSubstring.toLowerCase());
  const slice = idx >= 0 ? markdown.slice(idx) : markdown;
  const match = slice.match(/(`{3,})[^\r\n]*\r?\n([\s\S]*?)\r?\n\1/);
  return match ? match[2].trim() : '';
}

export function extractCopyBlocks({
  poQuestions = '',
  jiraTechAnalysis = '',
  agentTechSpec = '',
  prAndQaHandover = '',
  devopsHandoff = '',
}) {
  const poBlocks = extractFourBacktickBlocks(poQuestions);
  const techBlocks = extractFourBacktickBlocks(jiraTechAnalysis);
  const agentBlocks = extractFourBacktickBlocks(agentTechSpec);
  const prQaBlocks = extractFourBacktickBlocks(prAndQaHandover);
  const branchAndCommit = extractThreeBacktickBlockAfterHeading(
    prAndQaHandover,
    'Suggested Branch & Commit Message'
  );

  // Fallback when an agent used 3-backtick fences: read the fence under each numbered heading.
  const blockUnder = (heading) =>
    prAndQaHandover.toLowerCase().includes(heading.toLowerCase())
      ? extractThreeBacktickBlockAfterHeading(prAndQaHandover, heading)
      : '';
  const prBlock = prQaBlocks[0] || blockUnder('Copy-Ready Pull Request Description');
  const qaBlock = prQaBlocks[1] || blockUnder('Copy-Ready Jira @QA Handover');

  return {
    poQuestionsBlock: poBlocks[0] || '',
    jiraTechAnalysisBlock: techBlocks[0] || '',
    agentTechSpecBlock: agentBlocks[0] || agentTechSpec || '',
    branchAndCommitBlock: branchAndCommit || '',
    prDescriptionBlock: prBlock,
    qaHandoverBlock: qaBlock,
    // The copy-ready message to DevOps (devops-handoff.md), when every planned file is DevOps-owned.
    devopsHandoffBlock: extractFourBacktickBlocks(devopsHandoff)[0] || '',
  };
}

/** Fills the scaffold placeholders of a template from a ticket manifest. */
export function fillTemplate(tpl = '', manifest = {}) {
  const title = manifest.title || 'Untitled Story';
  return tpl
    .replace(/<TICKET-ID>/g, manifest.ticketId || '')
    .replace(/<EPIC-ID>/g, manifest.parentEpicId || 'BS-3798')
    .replace(/<Story Title>/g, title)
    .replace(/<Title>/g, title)
    .replace(/<repo>/g, (manifest.targetRepositories || []).join(', '))
    .replace(/<branch>/g, 'dev')
    .replace(/<commit-sha>/g, '0a068e281f008dd6860dc5165d2b8417fcaded02')
    .replace(/YYYY-MM-DD/g, new Date().toISOString().slice(0, 10))
    .replace(/<short-kebab-slug>/g, title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40));
}
