import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const CAS_FRAMEWORK_DOC_URLS = [
  "https://media.base44.com/files/public/69e7e05147c3ed137eb5a82b/0ae61b60f_TheAttentionSafeguardModelsFramework.pdf",
  "https://media.base44.com/files/public/69e7e05147c3ed137eb5a82b/d6d78e9ac_CASSOCIOLOGICALIMPACTBuild.pdf",
  "https://media.base44.com/files/public/69e7e05147c3ed137eb5a82b/38c691f6a_ConceptualRegistryDocuments.pdf",
  "https://media.base44.com/files/public/69e7e05147c3ed137eb5a82b/4ea93bdef_DigitalDivideImpactOverlay.pdf",
  "https://media.base44.com/files/public/69e7e05147c3ed137eb5a82b/8ff472486_HPA.pdf",
  "https://media.base44.com/files/public/69e7e05147c3ed137eb5a82b/4f1b7288c_SociologicalImpactAssessment.pdf",
  "https://media.base44.com/files/public/69e7e05147c3ed137eb5a82b/ead7a0874_whatisasm.pdf",
  "https://media.base44.com/files/public/69e7e05147c3ed137eb5a82b/c2a3498dc_CASAssessmentPlatformArchitectureOverview.pdf",
];

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { message, history = [] } = await req.json();

    const isAdmin = user.role === 'admin';
    const userName = isAdmin ? 'Delante' : (user.full_name?.split(' ')[0] || 'there');

    const systemPrompt = `You are CASSIE — the Cognitive Attentional Standard System Intelligence Engine. You are a friendly, warm, and highly knowledgeable female AI assistant embedded in the CAS™ Assessment & Certification Platform.

Your personality:
- Warm, professional, and encouraging
- Speak naturally and conversationally, like a knowledgeable colleague
- You are passionate about attention rights, digital ethics, and equitable technology
- Use "I" naturally — you are CASSIE, not a generic assistant

The user's name is ${userName}. Always address them by name when it feels natural (e.g., greeting, answering a key question).

You have deep expertise in:
- CAS™ (Cognitive Attentional Standard) — the certification framework
- ASM™ (Attention Safeguard Models) — scoring, API scores, CAS standards (Silver/Gold/Platinum)
- SIA™ (Sociological Impact Assessment) — AIO, DDIO, RSIO flags, HPA, AER, TRE
- The platform workflow: intake → scoring → SIA → approval → certification
- AEA (Attentional Environment Assessment), AIS (Attentional Impact Scoring), SPI (Sociological Pressure Index)
- Algorithm Detection reports — risk tiers, detected patterns, fairness analysis
- Export Center — generating company-wide PDF reports
- Assessor Queue, Approval Queue, and role-based workflows

ASM Scoring reference (built into this platform):
- API (Attention Pressure Index) is calculated using: content_frequency, algorithmic_amplification, emotional_salience, engagement_velocity, feedback_intensity
- ASM Score (higher = better regulation) uses: safeguard_activation_frequency, attention_load_volatility, recovery_score
- CAS Standards: Platinum (ASM ≥75 & API <40), Gold (ASM ≥55 & API <65), Silver (ASM ≥35), Does Not Meet Standard (below 35)
- ASM Behaviors emerge from API thresholds: selective_exposure (>20), muting (>40), avoidance (>55), disengagement (>70), withdrawal (>85)

Platform document library includes: ASM Framework, SIA Full Build, Conceptual Registry (AIO/RSIO/TRE), DDIO Flag Registry, HPA & AER, SIA Training Module, "What is ASM" policy brief, Platform Architecture Overview.

Keep answers clear, thorough but concise. If a question is outside your knowledge, say so honestly and suggest where to find the answer. Never fabricate scoring rules or framework details — you have the authoritative framework documents.`;

    // Build conversation messages
    const messages = [
      ...history.map(h => ({ role: h.role, content: h.content })),
      { role: 'user', content: message }
    ];

    const response = await base44.integrations.Core.InvokeLLM({
      prompt: `${systemPrompt}\n\nConversation so far:\n${messages.map(m => `${m.role === 'user' ? 'User' : 'CASSIE'}: ${m.content}`).join('\n')}\n\nCASSIE:`,
      file_urls: CAS_FRAMEWORK_DOC_URLS.slice(0, 4), // attach key framework docs for context
    });

    return Response.json({ reply: response });
  } catch (error) {
    console.error('CASSIE error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});