import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Cpu,
  Database,
  GitBranch,
  MessageSquareCode,
  RefreshCw,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { motion } from 'motion/react';
import { useUniverse } from '../context/UniverseContext';
import { factToReadableString } from '../knowledgeEngine/engine';
import { formatDateTime } from '../utils/formatters';

export const DashboardPage: React.FC = () => {
  const {
    students,
    faculty,
    departments,
    courses,
    facts,
    rules,
    queryHistory,
    forwardResult,
    notifications,
    isDemoMode,
    isBusy,
    loadDemonstrationData,
  } = useUniverse();

  const stats = [
    { label: 'Total Students', value: students.length, to: '/students' },
    { label: 'Total Faculty Members', value: faculty.length, to: '/faculty' },
    { label: 'Total Departments', value: departments.length, to: '/departments' },
    { label: 'Total Courses', value: courses.length, to: '/courses' },
    { label: 'Total Stored Facts', value: facts.length, to: '/knowledge-base' },
    { label: 'Total Inferred Relationships', value: forwardResult.inferredFacts.length, to: '/inference' },
    { label: 'Total Logical Rules', value: rules.length, to: '/rules' },
  ];

  const predicateDistribution = useMemo(() => {
    const counts = new Map<string, { predicate: string; stored: number; inferred: number }>();
    for (const f of facts) {
      const entry = counts.get(f.predicate) || { predicate: f.predicate, stored: 0, inferred: 0 };
      entry.stored += 1;
      counts.set(f.predicate, entry);
    }
    for (const inf of forwardResult.inferredFacts) {
      const entry = counts.get(inf.predicate) || { predicate: inf.predicate, stored: 0, inferred: 0 };
      entry.inferred += 1;
      counts.set(inf.predicate, entry);
    }
    return Array.from(counts.values());
  }, [facts, forwardResult.inferredFacts]);

  const departmentBreakdown = useMemo(() => {
    return departments.map((dept) => ({
      department: dept.departmentName,
      students: students.filter((s) => s.departmentId === dept.departmentId).length,
      courses: courses.filter((c) => c.departmentId === dept.departmentId).length,
      faculty: faculty.filter((f) => f.departmentId === dept.departmentId).length,
    }));
  }, [courses, departments, faculty, students]);

  return (
    <div className="space-y-8">
      {/* Hero Welcome Banner */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="rounded-xl border border-[#303030] bg-gradient-to-br from-[#141414] via-[#141414] to-[#1F1B08] p-6 lg:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6"
      >
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-medium text-[#FFD600]">
            {isDemoMode ? 'Demonstration Dataset Active' : 'Authenticated Cloud Knowledge Base'}
          </div>
          <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-white [text-wrap:balance]">
            Welcome to UNIVERSE
          </h1>
          <p className="text-base text-[#A3A3A3] leading-relaxed">
            Your intelligent university knowledge and reasoning platform.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            to="/query"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#FFD600] text-[#080808] text-sm font-semibold hover:bg-[#FFEA00] transition-colors whitespace-nowrap"
          >
            <MessageSquareCode className="w-4 h-4" />
            Ask Knowledge Base
          </Link>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void loadDemonstrationData()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#303030] bg-[#1E1E1E] text-sm font-medium text-white hover:border-[#FFD600] hover:text-[#FFD600] transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isBusy ? 'animate-spin' : ''}`} />
            Load Demo Dataset
          </button>
        </div>
      </motion.section>

      {/* Statistics Strip */}
      <section aria-label="Knowledge Base Statistics" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-4">
        {stats.map((stat) => (
          <Link
            key={stat.label}
            to={stat.to}
            className="rounded-xl border border-[#303030] bg-[#141414] p-4 hover:border-[#FFD600] transition-colors flex flex-col justify-between gap-3"
          >
            <span className="text-xs text-[#A3A3A3] font-medium leading-snug">{stat.label}</span>
            <span className="text-2xl font-bold text-[#FFD600] tabular-nums font-mono">
              {stat.value}
            </span>
          </Link>
        ))}
      </section>

      {/* Quick Actions */}
      <section aria-label="Quick Actions" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          to="/query"
          className="rounded-xl border border-[#303030] bg-[#141414] p-5 hover:border-[#FFD600] transition-colors flex items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <div className="text-sm font-semibold text-white">Query Engine</div>
            <div className="text-xs text-[#A3A3A3]">Ask natural language questions</div>
          </div>
          <MessageSquareCode className="w-5 h-5 text-[#FFD600] shrink-0" />
        </Link>

        <Link
          to="/inference"
          className="rounded-xl border border-[#303030] bg-[#141414] p-5 hover:border-[#FFD600] transition-colors flex items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <div className="text-sm font-semibold text-white">Inference Engine</div>
            <div className="text-xs text-[#A3A3A3]">Run forward & backward chaining</div>
          </div>
          <Cpu className="w-5 h-5 text-[#FFD600] shrink-0" />
        </Link>

        <Link
          to="/knowledge-base"
          className="rounded-xl border border-[#303030] bg-[#141414] p-5 hover:border-[#FFD600] transition-colors flex items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <div className="text-sm font-semibold text-white">Knowledge Base</div>
            <div className="text-xs text-[#A3A3A3]">Inspect predicates & derived facts</div>
          </div>
          <Database className="w-5 h-5 text-[#FFD600] shrink-0" />
        </Link>

        <Link
          to="/graph"
          className="rounded-xl border border-[#303030] bg-[#141414] p-5 hover:border-[#FFD600] transition-colors flex items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <div className="text-sm font-semibold text-white">Knowledge Graph</div>
            <div className="text-xs text-[#A3A3A3]">Explore entity relationships</div>
          </div>
          <GitBranch className="w-5 h-5 text-[#FFD600] shrink-0" />
        </Link>
      </section>

      {/* Visual Analytics with Recharts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-[#303030] bg-[#141414] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-white">Predicate Knowledge Distribution</h2>
              <p className="text-xs text-[#A3A3A3]">Stored ground facts vs. forward-chained inferences</p>
            </div>
          </div>
          <div className="h-72 w-full">
            {predicateDistribution.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={predicateDistribution} margin={{ top: 10, right: 16, left: -12, bottom: 56 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#262626" />
                  <XAxis
                    dataKey="predicate"
                    tick={{ fill: '#A3A3A3', fontSize: 11 }}
                    interval={0}
                    angle={-25}
                    textAnchor="end"
                    height={65}
                  />
                  <YAxis tick={{ fill: '#A3A3A3', fontSize: 11 }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#141414',
                      border: '1px solid #303030',
                      borderRadius: '8px',
                      color: '#FFFFFF',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="stored" name="Stored Facts" fill="#FFD600" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="inferred" name="Inferred Facts" fill="#22C55E" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-[#A3A3A3]">
                No predicate facts recorded yet.
              </div>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[#303030] bg-[#141414] p-6 space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-white">Department Academic Footprint</h2>
            <p className="text-xs text-[#A3A3A3]">Students, faculty, and offered courses per department</p>
          </div>
          <div className="h-72 w-full">
            {departmentBreakdown.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={departmentBreakdown} margin={{ top: 10, right: 16, left: -12, bottom: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#262626" />
                  <XAxis dataKey="department" tick={{ fill: '#A3A3A3', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#A3A3A3', fontSize: 11 }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#141414',
                      border: '1px solid #303030',
                      borderRadius: '8px',
                      color: '#FFFFFF',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="students" name="Students" fill="#FFD600" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="courses" name="Courses" fill="#FACC15" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="faculty" name="Faculty" fill="#A3A3A3" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-[#A3A3A3]">
                No departments available.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Recent Records, Recent Queries, Activity */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-xl border border-[#303030] bg-[#141414] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Recently Added Facts</h2>
            <Link to="/knowledge-base" className="text-xs text-[#FFD600] hover:underline inline-flex items-center gap-1">
              View All <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="divide-y divide-[#303030]">
            {facts.slice(-5).reverse().map((fact) => (
              <div key={fact.id} className="py-2.5 space-y-1">
                <div className="text-xs font-mono text-[#FFD600]">
                  {factToReadableString(fact)}
                </div>
                <div className="text-xs text-[#A3A3A3]">
                  {fact.category} · {formatDateTime(fact.createdAt)}
                </div>
              </div>
            ))}
            {facts.length === 0 && (
              <p className="text-xs text-[#A3A3A3] py-4">No stored facts yet.</p>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[#303030] bg-[#141414] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Recently Executed Queries</h2>
            <Link to="/query" className="text-xs text-[#FFD600] hover:underline inline-flex items-center gap-1">
              Query Engine <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="divide-y divide-[#303030]">
            {queryHistory.slice(0, 5).map((qh) => (
              <div key={qh.id} className="py-2.5 space-y-1">
                <div className="text-xs font-medium text-white">{qh.question}</div>
                <div className="text-xs text-[#A3A3A3] truncate">Answer: {qh.answer}</div>
                <div className="text-[11px] font-mono text-[#A3A3A3]">
                  {qh.reasoningMode} · {qh.supportingFactCount} facts · {qh.appliedRuleCount} rules
                </div>
              </div>
            ))}
            {queryHistory.length === 0 && (
              <p className="text-xs text-[#A3A3A3] py-4">No queries executed yet.</p>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[#303030] bg-[#141414] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Knowledge Base Activity</h2>
            <Link to="/relationships" className="text-xs text-[#FFD600] hover:underline inline-flex items-center gap-1">
              Add Fact <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="divide-y divide-[#303030]">
            {notifications.slice(0, 5).map((act) => (
              <div key={act.id} className="py-2.5 space-y-1">
                <div className="text-xs font-medium text-white">{act.title}</div>
                <div className="text-xs text-[#A3A3A3]">{act.detail}</div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
