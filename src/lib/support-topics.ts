export const supportTopics = {
  general: "General question",
  account: "Account & membership",
  technical: "Technical issue",
  concern: "Report a concern",
  feedback: "Feedback & ideas",
} as const;

export const supportTopicKeys = ["general", "account", "technical", "concern", "feedback"] as const;
export type SupportTopic = (typeof supportTopicKeys)[number];

export const supportContexts = ["application", "identity", "activation", "membership"] as const;
export type SupportContext = (typeof supportContexts)[number];

export const supportStatuses = ["new", "in-progress", "resolved"] as const;
export const supportStatusLabels = { new: "New", "in-progress": "In progress", resolved: "Resolved" } as const;
