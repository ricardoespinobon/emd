import React, { useMemo } from 'react';
import { marked } from 'marked';
import type { EmdCalloutDef } from '../core/types';

const LABELS: Record<EmdCalloutDef['type'], string> = {
  insight: 'Hallazgo',
  assumption: 'Supuesto',
  risk: 'Riesgo',
  source: 'Fuente y Metodología',
  decision: 'Control / Decisión',
};

interface Props {
  callout: EmdCalloutDef;
  hideCosts?: boolean;
}

export const EmdCallout: React.FC<Props> = ({ callout, hideCosts = false }) => {
  if ((hideCosts && callout.visibility === 'cost') || callout.visibility === 'private') {
    return null;
  }

  const html = useMemo(() => {
    return marked.parse(callout.body || '', { async: false }) as string;
  }, [callout.body]);

  return (
    <aside className={`emd-callout emd-callout-${callout.type}`}>
      <div className="emd-callout-head">
        <span className="emd-callout-tag">{LABELS[callout.type]}</span>
        <span className="emd-callout-title">{callout.title}</span>
      </div>
      <div className="emd-callout-body" dangerouslySetInnerHTML={{ __html: html }} />
    </aside>
  );
};
