// src/components/Privacy.jsx
export default function Privacy() {
  return (
    <div className="pt-28 pb-24 px-6 min-h-screen bg-gradient-to-b from-gray-950 to-black text-gray-100">
      <div className="max-w-5xl mx-auto">
        <h1 className="text-4xl md:text-5xl font-black text-blue-400 mb-8 tracking-tight">
          Privacy Policy
        </h1>

        <p className="text-lg text-gray-400 mb-10">
          Last updated: January 23, 2026
        </p>

        <div className="prose prose-invert max-w-none space-y-10 text-gray-300">
          {/* Paste your Privacy content here */}
          <section>
            <h2 className="text-3xl font-bold text-cyan-400 mb-5">1. Information We Collect</h2>
            <p>We collect personal information such as email, IP address, trading activity, and KYC documents when required by law.</p>
          </section>

          {/* Add more sections as needed */}
        </div>
      </div>
    </div>
  );
}
