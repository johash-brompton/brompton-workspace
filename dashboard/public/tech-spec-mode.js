// Tech Spec tab view modes. Kept free of DOM access so Node tests can import it.

export const TECH_SPEC_MODES = ['blueprint', 'jira', 'agent'];

const MODE_ARTIFACT_KEYS = {
  blueprint: 'implementationPlan',
  jira: 'jiraTechAnalysis',
  agent: 'agentTechSpec',
};

/** True when the ticket has diagram data the canvas can try to open. */
export function hasImplementationPlan(ticket) {
  return Boolean(
    ticket?.implementationPlan?.version === 2 && !ticket?.implementationPlanError
  );
}

/**
 * The mode to show. The interactive blueprint is the default. A picked mode stays picked.
 */
export function resolveTechSpecMode(requested) {
  if (TECH_SPEC_MODES.includes(requested)) return requested;
  return 'blueprint';
}

export function techSpecArtifactKey(mode) {
  return MODE_ARTIFACT_KEYS[mode] || MODE_ARTIFACT_KEYS.jira;
}
