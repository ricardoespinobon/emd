import React, { useMemo } from 'react';
import { marked } from 'marked';
import type { EmdCalloutDef } from '../core/types';
import { useI18n, type I18nKey } from '../core/i18n';

const LABEL_KEYS: Record<EmdCalloutDef['type'], I18nKey> = {
  insight: 'calloutInsight',
  assumption: 'calloutAssumption',
  risk: 'calloutRisk',
  source: 'calloutSource',
  decision: 'calloutDecision',
};

interface Props {
  callout: EmdCalloutDef;
  hideCosts?: boolean;
}

export const EmdCallout: React.FC<Props> = ({ callout, hideCosts = false }) => {
  const { t } = useI18n();
  const html = useMemo(() => {
    return marked.parse(callout.body || '', { async: false }) as string;
  }, [callout.body]);

  if ((hideCosts && callout.visibility === 'cost') || callout.visibility === 'private') {
    return null;
  }

  return (
    <aside className={`emd-callout emd-callout-${callout.type}`}>
      <div className="emd-callout-head">
        <span className="emd-callout-tag">{t(LABEL_KEYS[callout.type])}</span>
        <span className="emd-callout-title">{callout.title}</span>
      </div>
      <div className="emd-callout-body" dangerouslySetInnerHTML={{ __html: html }} />
    </aside>
  );
};
