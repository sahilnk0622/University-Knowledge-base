import React from 'react';
import { Database, KeyRound, LogIn, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';

export const SettingsPage: React.FC = () => {
  const {
    firebaseUser,
    userProfile,
    isDemoMode,
    isBusy,
    students,
    faculty,
    facts,
    rules,
    signInWithGoogle,
    signOutUser,
    loadDemonstrationData,
  } = useUniverse();

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-white">Settings & Security</h1>
        <p className="text-sm text-[#A3A3A3]">
          Manage authentication sessions, role-based access control, encryption posture, and dataset initialization.
        </p>
      </div>

      {/* Authentication & Role */}
      <section className="rounded-xl border border-[#303030] bg-[#141414] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#FFD600]" />
              Firebase Authentication & RBAC Session
            </h2>
            <p className="text-xs text-[#A3A3A3]">
              {firebaseUser
                ? `Authenticated as ${userProfile?.displayName} (${userProfile?.email}) · Role: ${userProfile?.role}`
                : 'Currently browsing in Demonstration Sandbox Mode. Sign in with Google to persist changes to Cloud Firestore.'}
            </p>
          </div>
          {firebaseUser ? (
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#303030] bg-[#1E1E1E] text-xs font-semibold text-white hover:border-[#FFD600]"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FFD600] text-[#080808] text-xs font-semibold hover:bg-[#FFEA00]"
            >
              <LogIn className="w-4 h-4" />
              Sign In with Google
            </button>
          )}
        </div>
      </section>

      {/* Encryption & Data Protection */}
      <section className="rounded-xl border border-[#303030] bg-[#141414] p-6 space-y-4">
        <h2 className="text-base font-semibold text-white flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-[#FFD600]" />
          AES-256-GCM Field Encryption & Searchable Predicates
        </h2>
        <p className="text-xs text-[#A3A3A3] leading-relaxed">
          Sensitive personal fields such as student and faculty emails are encrypted server-side using AES-256-GCM before Cloud Firestore persistence, while core predicate triples remain structured so the Forward and Backward Chaining inference engines operate without decryption overhead.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div className="p-4 rounded-lg bg-[#1E1E1E] border border-[#303030]">
            <div className="text-xs text-[#A3A3A3]">Storage Mode</div>
            <div className="text-sm font-semibold text-white mt-1">
              {isDemoMode ? 'Demonstration Sandbox' : 'Cloud Firestore'}
            </div>
          </div>
          <div className="p-4 rounded-lg bg-[#1E1E1E] border border-[#303030]">
            <div className="text-xs text-[#A3A3A3]">Encrypted Records</div>
            <div className="text-sm font-semibold font-mono tabular-nums text-[#FFD600] mt-1">
              {students.length + faculty.length} profiles
            </div>
          </div>
          <div className="p-4 rounded-lg bg-[#1E1E1E] border border-[#303030]">
            <div className="text-xs text-[#A3A3A3]">Knowledge Base Size</div>
            <div className="text-sm font-semibold font-mono tabular-nums text-white mt-1">
              {facts.length} facts · {rules.length} rules
            </div>
          </div>
        </div>
      </section>

      {/* Dataset Management */}
      <section className="rounded-xl border border-[#303030] bg-[#141414] p-6 space-y-4">
        <h2 className="text-base font-semibold text-white flex items-center gap-2">
          <Database className="w-4 h-4 text-[#FFD600]" />
          Demonstration Dataset
        </h2>
        <p className="text-xs text-[#A3A3A3] leading-relaxed">
          Populate or restore the sample academic universe (Aarav, Rohan, Priya, Dr. Rahul, Dr. Meera, AIML, Computer Science, Electronics, Python, Machine Learning, Data Structures, 9 stored facts, and 6 logical rules).
        </p>
        <button
          type="button"
          disabled={isBusy}
          onClick={() => void loadDemonstrationData()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#303030] bg-[#1E1E1E] text-xs font-semibold text-[#FFD600] hover:border-[#FFD600] disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${isBusy ? 'animate-spin' : ''}`} />
          {firebaseUser ? 'Seed Demo Dataset to Cloud Firestore' : 'Reset Demonstration Dataset'}
        </button>
      </section>
    </div>
  );
};
