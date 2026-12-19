/**
 * ATW Workforce marketing facts for design-preview Option B.
 * Product truth from @ATW Workforce (workforce.atw.net, live in production).
 * Workforce is a sibling system beside One, Directory, and ATW AI
 * (not a One CRM/Finance submodule). Console: workforce.atw.net.
 *
 * Live today: unlimited autonomous AI agents per organization, Jobs, Rules,
 * Stop Conditions, Knowledge, Memory, per-action permissions (Off, Approval,
 * On), daily Credits budgets on scheduled Jobs, Requests inbox, run timelines.
 * Included in the 14-Day Free Trial. Never quote a per-Credit rate here.
 */

export const WORKFORCE = {
  eyebrow: 'ATW Workforce',
  /** Approved one-liner */
  oneLiner:
    "ATW Workforce is where you hire autonomous AI agents that run real work for your team, with no time off and consistent execution inside the rules and budgets you set, billed from the same Credits pool.",
  /** Punchier framing for hero-adjacent heading */
  aspiration: 'Hire Autonomous AI Agents That Run Real Work for Your Team',
  autopilotHonest:
    'Give each agent a Job, Rules, Stop Conditions, Knowledge, and Memory, then set each action to Off, Approval, or On. Scheduled Jobs use a daily Credits budget and auto-pause if the cap is reached.',
  siblingNote:
    'Workforce sits beside One, Directory, and ATW AI as a first-class ATW system on the same organization Credits and base-tier model. Hire unlimited AI agents, with no per-agent fee.',
  trialNote: 'ATW Workforce is live today, and the 14-Day Free Trial includes ATW One, Workforce, Directory, and ATW AI.',
  approvalModes: [
    {
      title: 'Off',
      detail: 'The agent cannot take this action at all.',
    },
    {
      title: 'Approval',
      detail: 'The action waits in the Requests inbox for a person to approve or deny. Outbound email drafts default to Approval.',
    },
    {
      title: 'On',
      detail: 'The agent takes this action on its own, inside the Rules and daily Credits budget you set.',
    },
  ],
  safeBullets: [
    'Unlimited autonomous AI agents per organization, with no per-agent fee',
    'A Job, Rules, Stop Conditions, Knowledge, and Memory for each agent',
    'Per-action permissions: Off, Approval, or On',
    'A daily Credits budget on scheduled Jobs, with runs that auto-pause at the cap',
    'A full timeline for every run, plus the Requests inbox for human approvals and escalations',
  ],
  consoleHref: 'https://workforce.atw.net/',
  consoleLabel: 'Open Workforce Console',
  learnHref: '/workforce/',
  learnLabel: 'Workforce Overview',
} as const;
