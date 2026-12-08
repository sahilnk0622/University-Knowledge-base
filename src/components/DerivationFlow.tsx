import React, { useMemo } from 'react';
import {
  Background,
  Controls,
  MarkerType,
  ReactFlow,
  type Edge,
  type Node,
} from '@xyflow/react';
import type { ProofNode } from '../knowledgeEngine/types';

interface DerivationFlowProps {
  proofTrees: ProofNode[];
  heightClass?: string;
}

export const DerivationFlow: React.FC<DerivationFlowProps> = ({
  proofTrees,
  heightClass = 'h-[360px]',
}) => {
  const { nodes, edges } = useMemo(() => {
    const flowNodes: Node[] = [];
    const flowEdges: Edge[] = [];
    const visited = new Set<string>();

    // Flatten proof trees top-down into layered coordinates
    // Note: in ProofNode, conclusion -> rule -> facts. For visual reading, reverse so Facts -> Rule -> Conclusion!
    let rowOffset = 0;

    for (const root of proofTrees.slice(0, 4)) {
      const factNodes: ProofNode[] = [];
      const ruleNodes: ProofNode[] = [];
      const conclusionNodes: ProofNode[] = [];

      const collect = (n: ProofNode) => {
        if (visited.has(n.id)) return;
        visited.add(n.id);
        if (n.type === 'fact') factNodes.push(n);
        else if (n.type === 'rule') ruleNodes.push(n);
        else conclusionNodes.push(n);
        n.children.forEach(collect);
      };
      collect(root);

      const baseY = rowOffset * 220;

      // Column 1: Supporting Facts
      factNodes.forEach((fn, idx) => {
        flowNodes.push({
          id: fn.id,
          position: { x: 20, y: baseY + idx * 95 },
          data: {
            label: (
              <div className="text-left space-y-1">
                <div className="text-[10px] font-mono text-[#FACC15]">Stored Fact</div>
                <div className="text-xs font-semibold text-white leading-snug">{fn.label}</div>
                {fn.predicateForm && (
                  <div className="text-[11px] font-mono text-[#A3A3A3]">{fn.predicateForm}</div>
                )}
              </div>
            ),
          },
          style: {
            background: '#141414',
            border: '1px solid #FACC15',
            borderRadius: 10,
            padding: 10,
            width: 240,
            color: '#fff',
          },
        });
      });

      // Column 2: Rule Nodes
      ruleNodes.forEach((rn, idx) => {
        const ruleY = baseY + idx * 100 + Math.max(0, (factNodes.length - 1) * 40);
        flowNodes.push({
          id: rn.id,
          position: { x: 320, y: ruleY },
          data: {
            label: (
              <div className="text-left space-y-1">
                <div className="text-[10px] font-mono text-[#FFD600]">Inference Rule</div>
                <div className="text-xs font-semibold text-white leading-snug">{rn.label}</div>
                {rn.predicateForm && (
                  <div className="text-[10px] font-mono text-[#A3A3A3] break-words">
                    {rn.predicateForm}
                  </div>
                )}
              </div>
            ),
          },
          style: {
            background: '#1E1E1E',
            border: '1.5px solid #FFD600',
            borderRadius: 10,
            padding: 10,
            width: 270,
            color: '#fff',
          },
        });

        rn.children.forEach((child) => {
          flowEdges.push({
            id: `e_${child.id}_${rn.id}`,
            source: child.id,
            target: rn.id,
            animated: true,
            style: { stroke: '#FACC15', strokeWidth: 1.8 },
            markerEnd: { type: MarkerType.ArrowClosed, color: '#FACC15' },
          });
        });
      });

      // Column 3: Conclusions
      conclusionNodes.forEach((cn, idx) => {
        const concY = baseY + idx * 100 + Math.max(0, (factNodes.length - 1) * 40);
        const isFailure = cn.type === 'failure';
        flowNodes.push({
          id: cn.id,
          position: { x: 650, y: concY },
          data: {
            label: (
              <div className="text-left space-y-1">
                <div
                  className={`text-[10px] font-mono ${
                    isFailure ? 'text-[#EF4444]' : 'text-[#22C55E]'
                  }`}
                >
                  {isFailure ? 'Unproven' : 'Final Conclusion'}
                </div>
                <div className="text-xs font-semibold text-white leading-snug">{cn.label}</div>
                {cn.predicateForm && (
                  <div className="text-[11px] font-mono text-[#A3A3A3]">{cn.predicateForm}</div>
                )}
              </div>
            ),
          },
          style: {
            background: '#141414',
            border: `1.5px solid ${isFailure ? '#EF4444' : '#22C55E'}`,
            borderRadius: 10,
            padding: 10,
            width: 250,
            color: '#fff',
          },
        });

        cn.children.forEach((child) => {
          flowEdges.push({
            id: `e_${child.id}_${cn.id}`,
            source: child.id,
            target: cn.id,
            animated: true,
            style: { stroke: '#22C55E', strokeWidth: 2 },
            markerEnd: { type: MarkerType.ArrowClosed, color: '#22C55E' },
          });
        });
      });

      rowOffset += Math.max(1, factNodes.length * 0.6);
    }

    return { nodes: flowNodes, edges: flowEdges };
  }, [proofTrees]);

  if (proofTrees.length === 0) {
    return (
      <div className="p-6 rounded-xl border border-[#303030] bg-[#141414] text-sm text-[#A3A3A3]">
        No proof derivation steps are available for this query.
      </div>
    );
  }

  return (
    <div
      data-testid="derivation-flow-canvas"
      className={`${heightClass} w-full rounded-xl border border-[#303030] bg-[#0B0B0B] overflow-hidden`}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        fitView
        fitViewOptions={{ padding: 0.2 }}
      >
        <Background color="#242424" gap={20} />
        <Controls />
      </ReactFlow>
    </div>
  );
};
