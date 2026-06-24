import React from "react";

export default function PrivacyPolicy() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-12">
      <div className="mb-10">
        <p className="text-xs font-semibold text-indigo-400 uppercase tracking-widest mb-2">C.A.S. Research Beta v1.0</p>
        <h1 className="text-3xl font-bold text-slate-100 mb-2">Privacy Policy</h1>
        <p className="text-sm text-slate-400">Effective Date: June 24, 2026</p>
      </div>

      <div className="space-y-8 text-slate-300 text-sm leading-relaxed">

        <section>
          <h2 className="text-lg font-semibold text-slate-100 mb-2">1. Overview</h2>
          <p>
            The Cognitive Attentional Standards (C.A.S.) Research Platform is operated by the Institute for Digital Equity and Attention Science (I.D.E.A.S.). We are committed to protecting the privacy of our researchers and users. This policy explains what information we collect, how we use it, and what we do not do with it.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-100 mb-2">2. Information We Collect</h2>
          <p>We may collect the following types of information when you use this platform:</p>
          <ul className="list-disc list-inside mt-2 space-y-1 text-slate-400">
            <li>Your name and email address (used for account access and communication)</li>
            <li>Your institution or school affiliation</li>
            <li>Assessment data and research submissions you enter into the platform</li>
            <li>Usage activity such as pages visited and actions taken within the platform</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-100 mb-2">3. How We Use Your Information</h2>
          <p>
            All information collected on this platform is used solely for our own internal marketing, platform improvement, and research operations. This includes:
          </p>
          <ul className="list-disc list-inside mt-2 space-y-1 text-slate-400">
            <li>Communicating with researchers about their assessments and platform updates</li>
            <li>Understanding how the platform is being used in order to improve it</li>
            <li>Supporting our own marketing and outreach efforts for the C.A.S. program</li>
            <li>Maintaining the security and integrity of the platform</li>
          </ul>
        </section>

        <section className="bg-indigo-950/40 border border-indigo-700/40 rounded-lg p-5">
          <h2 className="text-lg font-semibold text-indigo-300 mb-2">4. We Do Not Sell Your Information</h2>
          <p className="text-slate-300">
            <strong className="text-white">We do not sell, rent, trade, or otherwise transfer your personal information to any third party for any purpose.</strong> Your data is never shared with advertisers, data brokers, or external commercial entities. Period.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-100 mb-2">5. Data Sharing</h2>
          <p>
            We do not share your personal information with outside parties except in the following limited circumstances:
          </p>
          <ul className="list-disc list-inside mt-2 space-y-1 text-slate-400">
            <li>When required by law or valid legal process</li>
            <li>To protect the rights, safety, or property of our platform or its users</li>
            <li>With platform infrastructure providers (such as hosting services) strictly necessary to operate the platform, under confidentiality obligations</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-100 mb-2">6. Data Security</h2>
          <p>
            We take reasonable technical and organizational measures to protect your information from unauthorized access, loss, or misuse. Access to researcher data is restricted by role-based permissions within the platform.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-100 mb-2">7. Your Rights</h2>
          <p>
            You have the right to request access to the personal information we hold about you, and to request its correction or deletion. To make such a request, please contact your platform administrator or reach out to the I.D.E.A.S. team directly.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-100 mb-2">8. Changes to This Policy</h2>
          <p>
            We may update this Privacy Policy from time to time. Any changes will be posted on this page with an updated effective date. Continued use of the platform after changes are posted constitutes your acceptance of the updated policy.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-100 mb-2">9. Contact</h2>
          <p>
            If you have any questions about this Privacy Policy, please contact the Institute for Digital Equity and Attention Science (I.D.E.A.S.) through your platform administrator.
          </p>
        </section>

      </div>

      <div className="mt-12 pt-6 border-t border-slate-800 text-xs text-slate-500 text-center">
        Cognitive Attentional Standards Research Platform &mdash; Institute for Digital Equity and Attention Science (I.D.E.A.S.)
      </div>
    </div>
  );
}