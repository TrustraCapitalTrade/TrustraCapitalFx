export default function Terms() {
  return (
    <div className="pt-28 pb-24 px-6 min-h-screen bg-gradient-to-b from-gray-950 to-black text-gray-100">
      <div className="max-w-5xl mx-auto">
        <h1 className="text-4xl md:text-5xl font-black text-cyan-400 mb-8 tracking-tight">
          Terms & Conditions
        </h1>

        <p className="text-lg text-gray-400 mb-10">
          Last updated: January 23, 2026
        </p>

        <div className="prose prose-invert max-w-none space-y-10 text-gray-300">
          <section>
            <h2 className="text-3xl font-bold text-cyan-400 mb-5">1. Acceptance of Terms</h2>
            <p className="leading-relaxed">
              By accessing or using Trustra Capital Trade (the "Platform"), you agree to be bound by these Terms & Conditions ("Terms"). If you do not agree with any part of these Terms, you must not use the Platform.
            </p>
            <p className="mt-4 leading-relaxed">
              These Terms constitute a legally binding agreement between you and Trustra Capital Trade.
            </p>
          </section>

          <section>
            <h2 className="text-3xl font-bold text-cyan-400 mb-5">2. High-Risk Investment Warning</h2>
            <p className="leading-relaxed text-yellow-300 font-medium mb-4">
              Trading digital assets (cryptocurrencies) and forex involves a high level of risk and is not suitable for all investors.
            </p>
            <ul className="list-disc pl-6 space-y-3">
              <li>You may lose some or all of your invested capital.</li>
              <li>Past performance is not indicative of future results.</li>
              <li>Market volatility, liquidity risk, and counterparty risk are significant.</li>
              <li>Trading on margin can magnify both gains and losses.</li>
              <li>You are solely responsible for all trading decisions and bear full financial risk.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-3xl font-bold text-cyan-400 mb-5">3. Nature of Services</h2>
            <p className="leading-relaxed">
              Trustra Capital Trade provides an online execution and trading infrastructure platform only. We are not a broker, exchange, custodian, or financial advisor.
            </p>
            <p className="mt-4 leading-relaxed">
              All trades are executed on third-party venues or liquidity providers. We do not guarantee prices, fills, or execution quality.
            </p>
          </section>

          <section>
            <h2 className="text-3xl font-bold text-cyan-400 mb-5">4. Eligibility & Account Verification</h2>
            <p className="leading-relaxed">
              You must be at least 18 years old (or the age of majority in your jurisdiction) and have full legal capacity to use the Platform.
            </p>
            <p className="mt-4 leading-relaxed">
              We may require identity verification (KYC/AML) at any time. Failure to provide requested information may result in account suspension or termination.
            </p>
          </section>

          <section>
            <h2 className="text-3xl font-bold text-cyan-400 mb-5">5. Prohibited Conduct</h2>
            <ul className="list-disc pl-6 space-y-3">
              <li>Using the Platform for illegal activities, money laundering, or fraud</li>
              <li>Manipulating markets or engaging in abusive trading practices</li>
              <li>Sharing account credentials or allowing third-party access</li>
              <li>Attempting to hack, reverse-engineer, or interfere with the Platform</li>
              <li>Spreading false information or market manipulation rumors</li>
            </ul>
            <p className="mt-4 text-red-400 font-medium">
              Violation may result in immediate account termination and reporting to authorities.
            </p>
          </section>

          <section>
            <h2 className="text-3xl font-bold text-cyan-400 mb-5">6. Fees, Deposits & Withdrawals</h2>
            <p className="leading-relaxed">
              Fees are displayed in your account dashboard and may change with notice. Deposits and withdrawals are subject to verification and processing times.
            </p>
            <p className="mt-4 leading-relaxed">
              Minimum deposit and withdrawal amounts apply. We reserve the right to reject transactions suspected of fraud or non-compliance.
            </p>
          </section>

          <section>
            <h2 className="text-3xl font-bold text-cyan-400 mb-5">7. Limitation of Liability</h2>
            <p className="leading-relaxed">
              To the maximum extent permitted by law, Trustra Capital Trade, its affiliates, officers, and employees shall not be liable for any indirect, incidental, special, consequential, or punitive damages arising from use of the Platform.
            </p>
            <p className="mt-4 leading-relaxed">
              We are not responsible for losses due to market movements, technical failures, force majeure, or third-party actions.
            </p>
          </section>

          <section>
            <h2 className="text-3xl font-bold text-cyan-400 mb-5">8. Termination & Suspension</h2>
            <p className="leading-relaxed">
              We may suspend or terminate your account at any time, with or without cause, including for violation of these Terms, suspicious activity, or regulatory requirements.
            </p>
          </section>

          <section>
            <h2 className="text-3xl font-bold text-cyan-400 mb-5">9. Governing Law & Dispute Resolution</h2>
            <p className="leading-relaxed">
              These Terms are governed by the laws of [Jurisdiction – e.g., England and Wales / Singapore / Seychelles]. Any disputes shall be resolved through arbitration or courts in [City/Country].
            </p>
          </section>

          <section>
            <h2 className="text-3xl font-bold text-cyan-400 mb-5">10. Changes to Terms</h2>
            <p className="leading-relaxed">
              We may update these Terms at any time. Continued use of the Platform after changes constitutes acceptance of the new Terms.
            </p>
          </section>

          <section>
            <h2 className="text-3xl font-bold text-cyan-400 mb-5">Contact Us</h2>
            <p className="leading-relaxed">
              For questions regarding these Terms, please contact our compliance team at compliance@trustracapitaltrade.com
            </p>
          </section>
        </div>

        <div className="mt-16 text-center text-sm text-gray-500">
          Last updated: January 23, 2026
        </div>
      </div>
    </div>
  );
}
