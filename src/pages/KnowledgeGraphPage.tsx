import React, { useMemo, useState } from 'react';
import {
  Background,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  type Edge,
  type Node,
} from '@xyflow/react';
import { Search } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { factToReadableString } from '../knowledgeEngine/engine';
import type { EntityReference } from '../knowledgeEngine/types';

export const KnowledgeGraphPage: React.FC = () => {
  const { students, faculty, departments, courses, facts, forwardResult } = useUniverse();

  const [search, setSearch] = useState('');
  const [showInferred, setShowInferred] = useState(true);
  const [selectedEntity, setSelectedEntity] = useState<EntityReference | null>(null);

  const entityMap = useMemo(() => {
    const map = new Map<string, EntityReference>();
    students.forEach((s) => map.set(s.studentId, { id: s.studentId, label: s.fullName, type: 'student' }));
    faculty.forEach((f) => map.set(f.facultyId, { id: f.facultyId, label: f.fullName, type: 'faculty' }));
    departments.forEach((d) => map.set(d.departmentId, { id: d.departmentId, label: d.departmentName, type: 'department' }));
    courses.forEach((c) => map.set(c.courseId, { id: c.courseId, label: c.courseName, type: 'course' }));
    return map;
  }, [courses, departments, faculty, students]);

  const searchLower = search.trim().toLowerCase();

  const { nodes, edges } = useMemo(() => {
    const graphNodes: Node[] = [];
    const graphEdges: Edge[] = [];

    const layoutColumn = (
      items: Array<{ id: string; label: string; sub: string; type: EntityReference['type'] }>,
      x: number,
      borderColor: string,
      typeLabel: string
    ) => {
      items.forEach((item, idx) => {
        const isMatch =
          Boolean(searchLower) &&
          (item.label.toLowerCase().includes(searchLower) ||
            item.id.toLowerCase().includes(searchLower));
        const isSelected = selectedEntity?.id === item.id;

        graphNodes.push({
          id: item.id,
          position: { x, y: 40 + idx * 120 },
          data: {
            label: (
              <div className="text-left space-y-0.5">
                <div className="text-[10px] font-mono uppercase text-[#A3A3A3]">{typeLabel}</div>
                <div className="text-xs font-semibold text-white">{item.label}</div>
                <div className="text-[11px] text-[#A3A3A3] truncate">{item.sub}</div>
              </div>
            ),
          },
          style: {
            background: isSelected || isMatch ? '#1F1B08' : '#141414',
            border: `2px solid ${isSelected || isMatch ? '#FFEA00' : borderColor}`,
            borderRadius: 10,
            padding: 10,
            width: 190,
            color: '#FFFFFF',
            boxShadow: isSelected || isMatch ? '0 0 0 2px rgba(255, 214, 0, 0.35)' : undefined,
          },
        });
      });
    };

    layoutColumn(
      students.map((s) => ({ id: s.studentId, label: s.fullName, sub: s.departmentName, type: 'student' })),
      40,
      '#FFD600',
      'Student'
    );
    layoutColumn(
      departments.map((d) => ({ id: d.departmentId, label: d.departmentName, sub: d.departmentHeadName || 'Department', type: 'department' })),
      310,
      '#FACC15',
      'Department'
    );
    layoutColumn(
      courses.map((c) => ({ id: c.courseId, label: c.courseName, sub: c.courseCode, type: 'course' })),
      590,
      '#FFFFFF',
      'Course'
    );
    layoutColumn(
      faculty.map((f) => ({ id: f.facultyId, label: f.fullName, sub: f.designation, type: 'faculty' })),
      860,
      '#A3A3A3',
      'Faculty'
    );

    const validNodeIds = new Set(graphNodes.map((n) => n.id));

    facts.forEach((fact) => {
      if (!validNodeIds.has(fact.subjectId) || !validNodeIds.has(fact.objectId)) return;
      graphEdges.push({
        id: `stored_${fact.id}`,
        source: fact.subjectId,
        target: fact.objectId,
        label: fact.predicate,
        labelStyle: { fill: '#FFD600', fontSize: 10, fontFamily: 'JetBrains Mono' },
        labelBgStyle: { fill: '#141414', fillOpacity: 0.9 },
        style: { stroke: '#FFD600', strokeWidth: 1.8 },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#FFD600' },
      });
    });

    if (showInferred) {
      forwardResult.inferredFacts
        .filter((f) => f.predicate === 'course_available_to' || f.predicate === 'faculty_associated_with')
        .forEach((inf) => {
          if (!validNodeIds.has(inf.subjectId) || !validNodeIds.has(inf.objectId)) return;
          graphEdges.push({
            id: `inf_${inf.id}`,
            source: inf.subjectId,
            target: inf.objectId,
            label: `${inf.predicate} (inferred)`,
            animated: true,
            labelStyle: { fill: '#22C55E', fontSize: 10, fontFamily: 'JetBrains Mono' },
            labelBgStyle: { fill: '#141414', fillOpacity: 0.9 },
            style: { stroke: '#22C55E', strokeWidth: 1.5, strokeDasharray: '5 5' },
            markerEnd: { type: MarkerType.ArrowClosed, color: '#22C55E' },
          });
        });
    }

    return { nodes: graphNodes, edges: graphEdges };
  }, [courses, departments, facts, faculty, forwardResult.inferredFacts, searchLower, selectedEntity, showInferred, students]);

  const selectedEntityFacts = useMemo(() => {
    if (!selectedEntity) return { stored: [], inferred: [] };
    return {
      stored: facts.filter(
        (f) => f.subjectId === selectedEntity.id || f.objectId === selectedEntity.id
      ),
      inferred: forwardResult.inferredFacts.filter(
        (f) => f.subjectId === selectedEntity.id || f.objectId === selectedEntity.id
      ),
    };
  }, [facts, forwardResult.inferredFacts, selectedEntity]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Knowledge Graph</h1>
          <p className="text-sm text-[#A3A3A3]">
            Interactive network of university entities. Solid yellow edges show stored facts; dashed green edges show inferred relationships.
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 shrink-0">
          <div className="relative">
            <label htmlFor="graph-search" className="sr-only">
              Search and highlight entity node
            </label>
            <Search className="w-4 h-4 text-[#A3A3A3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="graph-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Highlight node (e.g. Aarav)..."
              className="h-10 w-64 pl-9 pr-4 rounded-lg bg-[#141414] border border-[#303030] text-sm text-white placeholder-[#A3A3A3] focus:outline-none focus:border-[#FFD600]"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowInferred((s) => !s)}
            className={`h-10 px-4 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              showInferred
                ? 'border-[#22C55E] bg-[#22C55E]/15 text-[#22C55E]'
                : 'border-[#303030] bg-[#141414] text-[#A3A3A3]'
            }`}
          >
            {showInferred ? 'Showing Inferred Edges' : 'Inferred Edges Hidden'}
          </button>
        </div>
      </div>

      {/* Graph + Inspector Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
        <div
          data-testid="knowledge-graph-canvas"
          className="xl:col-span-3 h-[560px] rounded-xl border border-[#303030] bg-[#0B0B0B] overflow-hidden"
        >
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodeClick={(_event, node) => {
              const found = entityMap.get(node.id);
              if (found) setSelectedEntity(found);
            }}
            fitView
            fitViewOptions={{ padding: 0.18 }}
          >
            <Background color="#242424" gap={22} />
            <Controls />
            <MiniMap
              nodeColor={(n) => {
                const entity = entityMap.get(n.id);
                if (entity?.type === 'student') return '#FFD600';
                if (entity?.type === 'department') return '#FACC15';
                if (entity?.type === 'course') return '#FFFFFF';
                return '#A3A3A3';
              }}
            />
          </ReactFlow>
        </div>

        <aside className="rounded-xl border border-[#303030] bg-[#141414] p-5 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-white">Node Inspector</h2>
            <p className="text-xs text-[#A3A3A3] mt-0.5">
              Click any node in the graph to inspect its stored and inferred facts.
            </p>
          </div>

          {/* Legend */}
          <div className="p-3 rounded-lg bg-[#1A1A1A] border border-[#303030] space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#FFD600]">Solid Yellow Edge</span>
              <span className="text-[#A3A3A3]">Stored Fact</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#22C55E]">Dashed Green Edge</span>
              <span className="text-[#A3A3A3]">Inferred Rule</span>
            </div>
          </div>

          {selectedEntity ? (
            <div className="space-y-4">
              <div className="pb-3 border-b border-[#303030]">
                <div className="text-xs font-mono uppercase text-[#FFD600]">{selectedEntity.type}</div>
                <div className="text-lg font-semibold text-white">{selectedEntity.label}</div>
                <div className="text-xs font-mono text-[#A3A3A3]">ID: {selectedEntity.id}</div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-white">
                  Stored Relationships ({selectedEntityFacts.stored.length})
                </div>
                <ul className="space-y-1 font-mono text-[11px] text-[#FACC15]">
                  {selectedEntityFacts.stored.map((f) => (
                    <li key={f.id}>{factToReadableString(f)}</li>
                  ))}
                  {selectedEntityFacts.stored.length === 0 && (
                    <li className="text-[#A3A3A3] font-sans">None</li>
                  )}
                </ul>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-white">
                  Inferred Relationships ({selectedEntityFacts.inferred.length})
                </div>
                <ul className="space-y-1 font-mono text-[11px] text-[#22C55E]">
                  {selectedEntityFacts.inferred.map((f) => (
                    <li key={f.id}>
                      {factToReadableString(f)} ({f.derivedByRuleCode})
                    </li>
                  ))}
                  {selectedEntityFacts.inferred.length === 0 && (
                    <li className="text-[#A3A3A3] font-sans">None</li>
                  )}
                </ul>
              </div>
            </div>
          ) : (
            <div className="text-xs text-[#A3A3A3] py-6">
              No node selected yet.
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
