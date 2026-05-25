// SIA Registry — all fixed flags, triggers, and cohorts as specified

export const AIO_COHORTS = [
  { id: "children", label: "Children", range: "≤12" },
  { id: "adolescents", label: "Adolescents", range: "13–17" },
  { id: "young_adults", label: "Young Adults", range: "18–29" },
  { id: "working_age_adults", label: "Working-Age Adults", range: "30–64" },
  { id: "older_adults", label: "Older Adults", range: "65+" },
];

export const AIO_TRIGGERS = [
  {
    id: "AIO-A1",
    label: "Developmental Pressure & Social Urgency",
    cohorts: ["adolescents"],
    trigger: "Urgency language + social visibility (streaks, 'missed,' rankings)",
    design_assumption: "Emotional regulation under pressure",
    hpa: {
      design_feature: "Urgency + social signals",
      structural_vulnerability: "Developmental sensitivity to social pressure",
      likely_harm_outcome: "Anxiety, compulsive engagement, punitive exposure",
    },
    evidence_questions: [
      "Does the system use urgency language (e.g., 'act now', 'missed', 'overdue')?",
      "Does the system display streaks, rankings, or social compliance/non-compliance visibility?",
    ],
  },
  {
    id: "AIO-A2",
    label: "Executive Function & Time-Autonomy Assumption",
    cohorts: ["children", "adolescents"],
    trigger: "Strict deadlines, no recovery, no adult mediation",
    design_assumption: "Full control over time",
    hpa: {
      design_feature: "Time-critical requirements",
      structural_vulnerability: "Limited autonomy and scheduling control",
      likely_harm_outcome: "Unavoidable non-compliance, sanction exposure",
    },
    evidence_questions: [
      "Does the system impose strict deadlines without recovery or grace periods?",
      "Does the system assume multi-tasking capability or autonomous time management?",
      "Are there no adult mediation or proxy pathways available?",
    ],
  },
  {
    id: "AIO-O1",
    label: "Memory Load & Interface Density",
    cohorts: ["older_adults"],
    trigger: "Dense UI, multi-step workflows, recall-dependent tasks",
    design_assumption: "Stable working memory",
    hpa: {
      design_feature: "High cognitive and memory load",
      structural_vulnerability: "Age-related memory change",
      likely_harm_outcome: "Errors, exclusion, administrative failure",
    },
    evidence_questions: [
      "Does the system present dense, information-heavy interfaces?",
      "Are there multi-step workflows without state persistence or prompts?",
      "Does navigation rely on recall rather than recognition?",
    ],
  },
  {
    id: "AIO-O2",
    label: "Speed Norm & Reaction Time Bias",
    cohorts: ["older_adults"],
    trigger: "Timeouts, fast confirmations",
    design_assumption: "Uniform reaction speed",
    hpa: {
      design_feature: "Speed-normed interaction",
      structural_vulnerability: "Reduced reaction speed",
      likely_harm_outcome: "Task failure, loss of access",
    },
    evidence_questions: [
      "Does the system have timed sessions or auto-logout without adequate warning?",
      "Are confirmations or navigation actions speed-dependent?",
    ],
  },
  {
    id: "AIO-Y1",
    label: "Always-On Availability Norm",
    cohorts: ["young_adults"],
    trigger: "After-hours alerts, continuous availability",
    design_assumption: "Continuous attention supply",
    hpa: {
      design_feature: "Persistent engagement expectation",
      structural_vulnerability: "Precarious labor & social dependency",
      likely_harm_outcome: "Burnout, stress normalization",
    },
    evidence_questions: [
      "Does the system send after-hours alerts or notifications?",
      "Does the system expect continuous or always-on availability?",
      "Are there no clear work/life or off-hours boundaries in the system design?",
    ],
  },
];

export const DDIO_FLAGS = [
  // DD-1 Access
  {
    id: "DD-1A",
    label: "Digital-Only Access Requirement",
    category: "DD-1 (Access)",
    trigger: "Internet required, no offline option",
    hpa: {
      design_feature: "Mandatory digital-only workflows",
      structural_vulnerability: "Lack of broadband, devices, or stable connectivity",
      likely_harm_outcome: "Inability to access essential services; forced exclusion",
    },
    evidence_questions: [
      "Does the system require internet access to complete core functions?",
      "Is there no non-digital or offline alternative provided?",
    ],
  },
  {
    id: "DD-1B",
    label: "High-Bandwidth Dependency",
    category: "DD-1 (Access)",
    trigger: "Video / real-time systems without low-bandwidth mode",
    hpa: {
      design_feature: "High-speed internet assumptions",
      structural_vulnerability: "Rural, low-income, or unstable connectivity environments",
      likely_harm_outcome: "Persistent access failure; degraded participation",
    },
    evidence_questions: [
      "Does the system require high-bandwidth (video, real-time sync, large assets)?",
      "Is there no low-bandwidth or lite mode available?",
    ],
  },
  {
    id: "DD-1C",
    label: "Device Exclusivity",
    category: "DD-1 (Access)",
    trigger: "Requires specific device type",
    hpa: {
      design_feature: "Device-specific functionality",
      structural_vulnerability: "Device scarcity or shared device environments",
      likely_harm_outcome: "Reduced or blocked system access",
    },
    evidence_questions: [
      "Does the system require a specific device type (e.g., desktop only, smartphone only)?",
      "Is the system inaccessible on common alternative devices?",
    ],
  },
  // DD-2 Skills
  {
    id: "DD-2A",
    label: "Digital Literacy Assumption",
    category: "DD-2 (Skills)",
    trigger: "Complex flows without guidance",
    hpa: {
      design_feature: "Complex workflows and abstract interface logic",
      structural_vulnerability: "Low digital literacy or non-expert users",
      likely_harm_outcome: "Errors, task failure, process abandonment",
    },
    evidence_questions: [
      "Does the system require advanced digital literacy to complete core tasks?",
      "Is there no guided support, tutorials, or simplified pathways available?",
    ],
  },
  {
    id: "DD-2B",
    label: "Language & Comprehension Load",
    category: "DD-2 (Skills)",
    trigger: "Dense technical or bureaucratic language",
    hpa: {
      design_feature: "High reading and comprehension demands",
      structural_vulnerability: "ESL users, low literacy, cognitive fatigue",
      likely_harm_outcome: "Misinterpretation, incorrect compliance",
    },
    evidence_questions: [
      "Does the system use dense technical, legal, or bureaucratic language?",
      "Is content written above accessible reading levels without plain-language alternatives?",
    ],
  },
  {
    id: "DD-2C",
    label: "Navigation & Memory Burden",
    category: "DD-2 (Skills)",
    trigger: "Multi-step non-persistent workflows",
    hpa: {
      design_feature: "Multi-step, non-persistent workflows",
      structural_vulnerability: "Limited working memory or attention capacity",
      likely_harm_outcome: "Incomplete processes, administrative errors",
    },
    evidence_questions: [
      "Does the system require users to remember multi-step processes across sessions?",
      "Is there no state persistence or progress saving between sessions?",
    ],
  },
  // DD-3 Outcomes
  {
    id: "DD-3A",
    label: "Penalty-Weighted Design",
    category: "DD-3 (Outcomes)",
    trigger: "Automatic penalties, no recovery",
    hpa: {
      design_feature: "Hard deadlines and sanction escalation",
      structural_vulnerability: "Low time autonomy or high dependency",
      likely_harm_outcome: "Disproportionate loss of benefits or access",
    },
    evidence_questions: [
      "Does missing a deadline trigger automatic penalties or loss of access?",
      "Is there no recovery mechanism or appeal process for missed actions?",
    ],
  },
  {
    id: "DD-3B",
    label: "Unequal Outcome Realization",
    category: "DD-3 (Outcomes)",
    trigger: "Benefits require surplus resources",
    hpa: {
      design_feature: "Resource-dependent success pathways",
      structural_vulnerability: "Low socioeconomic or time resources",
      likely_harm_outcome: "Unequal benefit distribution despite equal participation",
    },
    evidence_questions: [
      "Do the system's benefits require surplus time, money, or technical resources to realize?",
      "Are outcomes asymmetric based on resource availability rather than effort?",
    ],
  },
  {
    id: "DD-3C",
    label: "Compounding Failure Risk",
    category: "DD-3 (Outcomes)",
    trigger: "Failure cascades across systems",
    hpa: {
      design_feature: "Linked system escalation",
      structural_vulnerability: "High institutional dependency",
      likely_harm_outcome: "Cumulative exclusion and long-term disadvantage",
    },
    evidence_questions: [
      "Does a failure in this system cascade into negative consequences in other systems?",
      "Does the system link to other institutional processes where errors compound?",
    ],
  },
];

export const RSIO_FLAGS = [
  {
    id: "RSIO-R1",
    label: "Bureaucratic Density Risk",
    trigger: "Multi-agency layered compliance",
    sociological_mechanism: "Racialized communities face higher institutional density",
    hpa: {
      design_feature: "Bureaucratic layering",
      structural_vulnerability: "Concentrated institutional exposure",
      likely_harm_outcome: "Cognitive exhaustion, exclusion",
    },
    evidence_questions: [
      "Does the system involve multiple agencies, authorities, or compliance checkpoints?",
      "Are there repeated documentation requirements across the workflow?",
    ],
  },
  {
    id: "RSIO-R2",
    label: "Surveillance-Weighted Design",
    trigger: "Monitoring emphasized over assistance",
    sociological_mechanism: "Historical over-monitoring of racialized populations",
    hpa: {
      design_feature: "Surveillance-first logic",
      structural_vulnerability: "Racialized monitoring environments",
      likely_harm_outcome: "Elevated sanction risk, mistrust",
    },
    evidence_questions: [
      "Does the system prioritize monitoring and audit functions over assistance?",
      "Are compliance policing mechanisms present without discretion or override?",
    ],
  },
  {
    id: "RSIO-R3",
    label: "Digital Exclusion Clustering",
    trigger: "Digital-only compliance in clustered areas",
    sociological_mechanism: "Digital exclusion geographically and racially clustered",
    hpa: {
      design_feature: "Digital monoculture",
      structural_vulnerability: "Concentrated access gaps",
      likely_harm_outcome: "Systematic exclusion",
    },
    evidence_questions: [
      "Is compliance enforced exclusively through digital channels with no human intermediaries?",
      "Is there no localized or in-person alternative for digital-only requirements?",
    ],
  },
  {
    id: "RSIO-R4",
    label: "Penalty Concentration Risk",
    trigger: "Automated penalties with escalation",
    sociological_mechanism: "Disproportionate penalty exposure across racialized systems",
    hpa: {
      design_feature: "Penalty-weighted automation",
      structural_vulnerability: "High institutional dependency",
      likely_harm_outcome: "Compounding disadvantage",
    },
    evidence_questions: [
      "Does the system apply automatic penalties with escalation and no discretionary review?",
      "Do sanctions propagate across systems without override authority?",
    ],
  },
];

export const AER_CATEGORIES = [
  { id: "E1", label: "AER-E1 — Emergency / Safety-Critical Systems", description: "Emergency alerts, medical triage systems" },
  { id: "E2", label: "AER-E2 — Voluntary Professional Systems", description: "Specialized engineering tools, systems used only by credentialed experts" },
  { id: "E3", label: "AER-E3 — Explicit Population Exclusion", description: "Systems that legally and technically exclude minors or specific populations" },
];

export const AER_SCOPES = ["Entire SIA", "AIO only", "DDIO only", "RSIO only"];