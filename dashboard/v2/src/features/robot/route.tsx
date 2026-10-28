import type { FeatureModule, Overview } from '@/api/types'
import { useWorkspace } from '@/api/workspace'
import './robot.css'

type Agent = NonNullable<Overview['agentState']['agents']>[number]

function ticketIdFromMessage(message: string | undefined): string | null {
  if (!message) return null
  const match = message.match(/BS-\d+/)
  return match?.[0] ?? null
}

function AgentFields({ agent }: { agent: Agent }) {
  const name = agent.name?.trim() || agent.id
  return (
    <>
      <span className="robot-corner__name">{name}</span>
      {agent.activityState ? (
        <span className="robot-corner__state">{agent.activityState}</span>
      ) : null}
      {agent.message ? (
        <span className="robot-corner__message">{agent.message}</span>
      ) : null}
    </>
  )
}

function RobotCorner() {
  const { overview, selectTicket, showSection } = useWorkspace()
  const agents = overview?.agentState?.agents ?? []

  return (
    <aside className="robot-corner" aria-label="Live agents">
      <p className="robot-corner__label">Agents</p>
      {agents.length === 0 ? (
        <p className="robot-corner__empty">No live agents</p>
      ) : (
        <ul className="robot-corner__list">
          {agents.map((agent, index) => {
            const ticketId = ticketIdFromMessage(agent.message)
            return (
              <li key={`${agent.id}-${index}`}>
                {ticketId ? (
                  <button
                    type="button"
                    className="robot-corner__agent robot-corner__agent-button"
                    onClick={() => {
                      selectTicket(ticketId)
                      showSection('tickets')
                    }}
                  >
                    <AgentFields agent={agent} />
                  </button>
                ) : (
                  <div className="robot-corner__agent">
                    <AgentFields agent={agent} />
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </aside>
  )
}

export const feature: FeatureModule = {
  id: 'robot',
  slot: 'corner',
  order: 80,
  Component: RobotCorner,
}
