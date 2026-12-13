/**
 * Agent accessibility: every Avirat component renders stable, documented
 * attributes so AI agents (and test tools) can find and read it without
 * guessing from class names or layout.
 *
 * - data-av="<component>"      what the element is (stable across versions)
 * - data-agent-id="<id>"       your stable handle for the element (optional)
 * - data-testid="<id>"         the same handle, for Playwright's getByTestId and Testing Library
 * - data-agent-description     a plain-language hint about what it does
 * - data-state="<state>"       open/closed, checked/unchecked, active, loading...
 *
 * These sit alongside real semantics (native elements, ARIA roles, names),
 * which stay the primary contract for assistive technology and agents alike.
 */
export interface AgentProps {
  /** A stable id agents and tests can use to find this element. Rendered as `data-agent-id`. */
  agentId?: string;
  /** What this element does, in plain words, for agents. Rendered as `data-agent-description`. */
  agentDescription?: string;
}

export type AgentState = string | undefined;

export function agentAttrs(component: string, props: AgentProps, state?: AgentState): Record<string, string | undefined> {
  return {
    "data-av": component,
    "data-agent-id": props.agentId,
    "data-testid": props.agentId,
    "data-agent-description": props.agentDescription,
    "data-state": state,
  };
}

/** Strips agent props so they are not spread onto DOM elements. */
export function splitAgentProps<T extends AgentProps>(props: T): [AgentProps, Omit<T, keyof AgentProps>] {
  const { agentId, agentDescription, ...rest } = props;
  return [{ agentId, agentDescription }, rest];
}
