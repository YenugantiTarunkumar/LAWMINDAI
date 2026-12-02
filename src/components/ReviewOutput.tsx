'use client';

import { useCallback } from 'react';
import type { ReviewResult } from '@/lib/types';
import RiskBadge from './RiskBadge';
import ClauseCard from './ClauseCard';
import RedlineView from './RedlineView';
import DocumentChat from './DocumentChat';
import {
  summarizeReviewFindings,
  type ReviewFindingsSummary,
} from '@/lib/ai/review-findings';

interface ReviewOutputProps {
  result: ReviewResult;
  reviewId?: string;
  documentText?: string;
}

function QualityMeter({ score }: { score: number }) {
  const pct = Math.min(Math.max(score, 0), 10) * 10;
  const color =
    score >= 7
      ? 'bg-emerald-500'
      : score >= 4
        ? 'bg-amber-500'
        : 'bg-red-500';

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between">
        <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
          Drafting Quality
        </span>
        <span className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
          {score}
          <span className="text-sm font-normal text-zinc-400">/10</span>
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-700">
        <div
          className={`h-full rounded-full transition-all duration-500 ${color}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function resultToMarkdown(r: ReviewResult): string {
  const lines: string[] = [];
  lines.push('# Contract Review Results\n');
  lines.push(`**Overall Risk Level:** ${r.overallRiskLevel.toUpperCase()}\n`);
  lines.push(`**Drafting Quality:** ${r.draftingQualityScore}/10\n`);
  if (r.draftingQualityBreakdown) {
    lines.push(
      `**Dimension scores:** Clarity ${r.draftingQualityBreakdown.clarity}/10; Completeness ${r.draftingQualityBreakdown.completeness}/10; Consistency ${r.draftingQualityBreakdown.consistency}/10; Risk allocation ${r.draftingQualityBreakdown.riskAllocation}/10; Operational precision ${r.draftingQualityBreakdown.operationalPrecision}/10; Dispute resolution ${r.draftingQualityBreakdown.disputeResolution}/10; Drafting structure ${r.draftingQualityBreakdown.draftingStructure}/10.\n`,
    );
  }
  const findings = summarizeReviewFindings(r);
  lines.push(
    `**Evidence-supported existing clauses:** ${findings.analyzedClauseCount}; **risky clauses:** ${findings.riskyClauseCount}; **insufficiently supported observations:** ${findings.insufficientEvidenceCount}; **missing provisions:** ${findings.missingClauseCount}; **ambiguous provisions:** ${findings.ambiguousProvisionCount}\n`,
  );
  if (r.documentInfo) {
    lines.push(
      `**Document:** ${r.documentInfo.format.toUpperCase()} · ${r.documentInfo.characterCount.toLocaleString()} characters · ${r.documentInfo.pageCount ?? 'Page count unavailable'} pages\n`,
    );
  }
  lines.push('## Executive Summary\n');
  lines.push(r.executiveSummary + '\n');

  if (r.contractStrengths?.length) {
    lines.push('## Contract Strengths\n');
    r.contractStrengths.forEach((strength) => lines.push(`- ${strength}`));
    lines.push('');
  }

  if (r.missingClauses?.length) {
    lines.push('## Missing Provisions (not identified in extracted document)\n');
    r.missingClauses.forEach((clause) => {
      lines.push(`### ${clause.clauseTitle} (${clause.riskLevel.toUpperCase()})`);
      lines.push(`**Why it matters:** ${clause.whyItMatters}`);
      lines.push(`**Potential consequences:** ${clause.potentialConsequences}`);
      lines.push(`**Recommended action:** ${clause.recommendedAction}\n`);
      lines.push(`**Suggested wording:** ${clause.proposedWording}\n`);
      if (clause.evidenceLimitations) {
        lines.push(`**Evidence limitations:** ${clause.evidenceLimitations}\n`);
      }
      clause.legalReferences.forEach((reference) => {
        lines.push(
          `**General legal reference (unverified):** ${reference.actName}, section ${reference.section} — ${reference.relevance} (not checked against current official law)\n`,
        );
      });
    });
  }

  if (r.ambiguousProvisions?.length) {
    lines.push('## Ambiguous Provisions\n');
    r.ambiguousProvisions.forEach((provision) => {
      lines.push(`### ${provision.clauseTitle} (${provision.riskLevel.toUpperCase()})`);
      lines.push(`**Original:** ${provision.originalText}`);
      lines.push(`**Ambiguity:** ${provision.ambiguity}`);
      lines.push(`**Possible interpretations:** ${provision.possibleInterpretations.join('; ')}\n`);
    });
  }

  if (r.draftingQualityNotes) {
    lines.push('## Drafting Quality Notes\n');
    lines.push(r.draftingQualityNotes + '\n');
  }

  if (r.recommendations.length) {
    lines.push('## Recommendations\n');
    r.recommendations.forEach((rec, i) => lines.push(`${i + 1}. ${rec}`));
    lines.push('');
  }

  if (findings.clauses.length) {
    lines.push('## Clause Analysis\n');
    findings.clauses.forEach((c) => {
      lines.push(`### ${c.clauseTitle} (${c.riskLevel.toUpperCase()} risk)\n`);
      if (c.originalText) {
        lines.push(`**Original:** ${c.originalText}\n`);
      } else {
        lines.push('**Evidence status:** Insufficiently supported; no exact quotation was matched.\n');
      }
      lines.push(`**Issue:** ${c.issue}\n`);
      if (c.ambiguity) {
        lines.push(`**Ambiguity:** ${c.ambiguity}\n`);
        if (c.possibleInterpretations?.length) {
          lines.push(
            `**Possible interpretations:** ${c.possibleInterpretations.join('; ')}\n`,
          );
        }
      }
      lines.push(`**Why it matters:** ${c.whyItMatters || ''}\n`);
      lines.push(`**Potential consequences:** ${c.potentialConsequences || ''}\n`);
      lines.push(`**Recommended action:** ${c.recommendedAction || ''}\n`);
      lines.push(`**Proposed Revision:** ${c.proposedRevision}\n`);
      lines.push(`**Reasoning:** ${c.reasoning}\n`);
      if (c.evidenceLimitations) {
        lines.push(`**Evidence limitations:** ${c.evidenceLimitations}\n`);
      }
      if (c.legalReferences?.length) {
        c.legalReferences.forEach((reference) => {
          lines.push(
            `**General legal reference (unverified):** ${reference.actName}, section ${reference.section} — ${reference.relevance} (not checked against current official law)\n`,
          );
        });
      }
    });
  }

  if (r.legalReferences?.length) {
    lines.push('## Legal References\n');
    r.legalReferences.forEach((reference) => {
      lines.push(
        `- General reference only (unverified): ${reference.actName}, section ${reference.section}: ${reference.relevance}. Current official law was not checked.`,
      );
    });
    lines.push('');
  }

  if (r.limitations?.length) {
    lines.push('## Limitations\n');
    r.limitations.forEach((limitation) => lines.push(`- ${limitation}`));
  }

  return lines.join('\n');
}

function RiskDistribution({
  summary,
}: {
  summary: ReviewFindingsSummary;
}) {
  const counts = {
    high: summary.highRisk,
    medium: summary.mediumRisk,
    low: summary.lowRisk,
  };
  const total = summary.analyzedClauseCount;
  const risks = [
    { key: 'high', label: 'High', color: 'bg-red-500', count: counts.high },
    { key: 'medium', label: 'Medium', color: 'bg-amber-500', count: counts.medium },
    { key: 'low', label: 'Low', color: 'bg-emerald-500', count: counts.low },
  ];

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-700 dark:bg-zinc-900">
      <h3 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
        Risk distribution
      </h3>
      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
        Based on {total} unique, evidence-supported existing clause
        {total === 1 ? '' : 's'}. Missing provisions and ambiguous provisions
        are separate categories; insufficiently supported observations are not
        counted.
      </p>
      <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
        {risks.map((risk) => (
          <div
            key={risk.key}
            className={risk.color}
            style={{ width: total ? `${(risk.count / total) * 100}%` : '0%' }}
          />
        ))}
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3">
        {risks.map((risk) => (
          <div key={risk.key} className="flex items-center gap-2 text-xs">
            <span className={`h-2 w-2 rounded-full ${risk.color}`} />
            <span className="text-zinc-600 dark:text-zinc-400">
              {risk.label}
            </span>
            <span className="ml-auto font-semibold text-zinc-800 dark:text-zinc-200">
              {risk.count}
            </span>
          </div>
        ))}
      </div>
      <p className="mt-4 border-t border-zinc-100 pt-3 text-xs leading-relaxed text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
        {summary.riskyClauseCount} risky existing clause
        {summary.riskyClauseCount === 1 ? '' : 's'} ·{' '}
        {summary.missingClauseCount} missing provision
        {summary.missingClauseCount === 1 ? '' : 's'} ·{' '}
        {summary.ambiguousProvisionCount} evidence-supported ambiguous
        provision{summary.ambiguousProvisionCount === 1 ? '' : 's'} ·{' '}
        {summary.insufficientEvidenceCount} insufficiently supported
        observation{summary.insufficientEvidenceCount === 1 ? '' : 's'}
      </p>
    </section>
  );
}

export default function ReviewOutput({
  result,
  reviewId,
  documentText,
}: ReviewOutputProps) {
  const findings = summarizeReviewFindings(result);
  const qualityDimensions: [string, number][] = result.draftingQualityBreakdown
    ? [
        ['Clarity', result.draftingQualityBreakdown.clarity],
        ['Completeness', result.draftingQualityBreakdown.completeness],
        ['Consistency', result.draftingQualityBreakdown.consistency],
        ['Risk allocation', result.draftingQualityBreakdown.riskAllocation],
        ['Operational precision', result.draftingQualityBreakdown.operationalPrecision],
        ['Dispute resolution', result.draftingQualityBreakdown.disputeResolution],
        ['Drafting structure', result.draftingQualityBreakdown.draftingStructure],
      ]
    : [];
  const handleCopy = useCallback(() => {
    const md = resultToMarkdown(result);
    navigator.clipboard.writeText(md);
  }, [result]);

  return (
    <div className="space-y-8">
      {/* Header row */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
            Review Results
          </h2>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Review these findings with qualified counsel before acting.
          </p>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 shadow-sm transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
        >
          <svg
            className="h-3.5 w-3.5"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={2}
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M8.25 7.5V6.108c0-1.135.845-2.098 1.976-2.192.373-.03.748-.057 1.123-.08M15.75 18H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08M15.75 18.75v-1.875a3.375 3.375 0 00-3.375-3.375h-1.5a1.125 1.125 0 01-1.125-1.125v-1.5A3.375 3.375 0 006.375 7.5H6"
            />
          </svg>
          Copy as Markdown
        </button>
      </div>

      {result.documentInfo && (
        <section className="rounded-xl border border-zinc-200 bg-white px-5 py-4 text-xs text-zinc-600 shadow-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
          <p>
            Source: {result.documentInfo.format.toUpperCase()} ·{' '}
            {result.documentInfo.characterCount.toLocaleString()} extracted
            characters
            {result.documentInfo.pageCount !== null &&
              ` · ${result.documentInfo.pageCount} pages`}
          </p>
          {result.documentInfo.warnings.map((warning) => (
            <p key={warning} className="mt-1 text-amber-700 dark:text-amber-300">
              {warning}
            </p>
          ))}
        </section>
      )}

      {/* Executive Summary */}
      <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-700 dark:bg-zinc-900">
        <div className="mb-4 flex items-center gap-3">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Executive Summary
          </h3>
          <RiskBadge level={result.overallRiskLevel} />
        </div>
        <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
          {result.executiveSummary}
        </p>
      </div>

      <DocumentChat
        reviewId={reviewId}
        documentText={documentText}
      />

      <RiskDistribution summary={findings} />

      <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-700 dark:bg-zinc-900">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Contract strengths
        </h3>
        {result.contractStrengths?.length ? (
          <ul className="mt-3 space-y-2">
            {result.contractStrengths.map((strength, index) => (
              <li
                key={`${index}-${strength}`}
                className="flex items-start gap-2 text-sm text-zinc-700 dark:text-zinc-300"
              >
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                {strength}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
            No strengths were identified in the returned analysis.
          </p>
        )}
      </section>

      {result.missingClauses && result.missingClauses.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Missing provisions — not identified in extracted document ({result.missingClauses.length})
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            These are provisions not found in the extracted text. Their absence
            alone does not mean the agreement is invalid or unlawful.
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            {result.missingClauses.map((clause, index) => (
              <article
                key={`${clause.clauseTitle}-${index}`}
                className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-700 dark:bg-zinc-900"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {clause.clauseTitle}
                  </h4>
                  <RiskBadge level={clause.riskLevel} />
                </div>
                <p className="mt-3 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  <strong>Why it matters:</strong> {clause.whyItMatters}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  <strong>Potential consequences:</strong>{' '}
                  {clause.potentialConsequences}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                  <strong>Recommended action:</strong>{' '}
                  {clause.recommendedAction}
                </p>
                {clause.proposedWording && (
                  <div className="mt-3 rounded-lg bg-blue-50 px-3 py-2 text-xs leading-relaxed text-blue-950 dark:bg-blue-900/20 dark:text-blue-100">
                    <strong>Suggested wording:</strong> {clause.proposedWording}
                  </div>
                )}
                {clause.legalReferences.length > 0 && (
                  <ul className="mt-3 space-y-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                    {clause.legalReferences.map((reference) => (
                      <li key={`${reference.actName}-${reference.section}`}>
                        <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                          {reference.actName}, section {reference.section}
                        </span>
                        <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                          {reference.relevance}
                        </p>
                        <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                          General reference only; not checked against current
                          official law and not a verified legal source.
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
                {clause.evidenceLimitations && (
                  <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
                    Evidence limitation: {clause.evidenceLimitations}
                  </p>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {(findings.ambiguousProvisionCount > 0 ||
        (result.ambiguousProvisions?.length ?? 0) > 0) && (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Ambiguous provisions ({findings.ambiguousProvisionCount})
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Ambiguity is shown within the matching clause finding when it cites
            the same text; otherwise it appears below as a separate finding.
          </p>
          {findings.insufficientAmbiguousProvisionCount > 0 && (
            <p className="text-xs text-amber-700 dark:text-amber-300">
              {findings.insufficientAmbiguousProvisionCount} additional
              observation
              {findings.insufficientAmbiguousProvisionCount === 1 ? '' : 's'}
              {' '}could not be matched to exact document text.
            </p>
          )}
          <div className="space-y-3">
            {(result.ambiguousProvisions ?? []).map((provision, index) => (
              <article
                key={`${provision.clauseTitle}-${index}`}
                className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-700 dark:bg-zinc-900"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {provision.clauseTitle}
                  </h4>
                  {provision.evidenceStatus === 'insufficient' ? (
                    <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                      Insufficient evidence
                    </span>
                  ) : (
                    <RiskBadge level={provision.riskLevel} />
                  )}
                </div>
                {provision.originalText ? (
                  <blockquote className="mt-3 border-l-4 border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-950 dark:bg-amber-900/20 dark:text-amber-100">
                    {provision.originalText}
                  </blockquote>
                ) : (
                  <p className="mt-3 rounded bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                    No exact supporting quotation was matched; this ambiguity
                    is insufficiently supported and unconfirmed.
                  </p>
                )}
                <p className="mt-3 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
                  {provision.ambiguity}
                </p>
                {provision.possibleInterpretations.length > 0 && (
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-zinc-600 dark:text-zinc-400">
                    {provision.possibleInterpretations.map((interpretation) => (
                      <li key={interpretation}>{interpretation}</li>
                    ))}
                    {result.ambiguousProvisions?.length === 0 && (
                      <p className="text-sm text-zinc-600 dark:text-zinc-400">
                        Ambiguity details are included with the matching clause above.
                      </p>
                    )}
                  </ul>
                )}
                {provision.pageNumbers.length > 0 && (
                  <p className="mt-2 text-xs text-zinc-500">
                    Source pages: {provision.pageNumbers.join(', ')}
                  </p>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Quality + Recommendations */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-700 dark:bg-zinc-900">
          <QualityMeter score={result.draftingQualityScore} />
          {result.draftingQualityBreakdown && (
            <dl className="mt-4 grid grid-cols-2 gap-2 text-xs text-zinc-600 sm:grid-cols-3 dark:text-zinc-400">
              {qualityDimensions.map(([label, score]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd className="font-semibold text-zinc-800 dark:text-zinc-200">
                    {score}/10
                  </dd>
                </div>
              ))}
            </dl>
          )}
          <p className="mt-3 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
            Heuristic drafting-quality estimate based on extracted text, not an
            objective measure of legal validity or enforceability.
          </p>
          {result.draftingQualityNotes && (
            <p className="mt-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
              {result.draftingQualityNotes}
            </p>
          )}
        </div>

        {result.recommendations.length > 0 && (
          <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-700 dark:bg-zinc-900">
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Recommendations
            </h3>
            <ul className="space-y-2">
              {result.recommendations.map((rec, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2 text-sm text-zinc-700 dark:text-zinc-300"
                >
                  <span className="mt-1.5 block h-1.5 w-1.5 shrink-0 rounded-full bg-zinc-400" />
                  {rec}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {findings.clauses.some(
        (clause) =>
          clause.evidenceStatus !== 'insufficient' &&
          clause.riskLevel !== 'low',
      ) && (
        <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-700 dark:bg-zinc-900">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Risky existing clauses
          </h3>
          <ul className="mt-3 space-y-3">
            {findings.clauses
              .filter(
                (clause) =>
                  clause.evidenceStatus !== 'insufficient' &&
                  clause.riskLevel !== 'low',
              )
              .map((clause, index) => (
                <li
                  key={`${clause.clauseTitle}-${index}`}
                  className="flex items-start gap-3 text-sm"
                >
                  <RiskBadge level={clause.riskLevel} />
                  <span>
                    <strong className="text-zinc-800 dark:text-zinc-200">
                      {clause.clauseTitle}
                    </strong>
                    <span className="mt-1 block text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                      {clause.issue}
                    </span>
                  </span>
                </li>
              ))}
          </ul>
        </section>
      )}

      {/* Clause-by-clause analysis */}
      {findings.clauses.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Existing clause findings (
            {findings.analyzedClauseCount} supported
            {findings.insufficientEvidenceCount > 0 &&
              `, ${findings.insufficientEvidenceCount} insufficiently supported`}
            )
          </h3>

          {/* Redline views for clauses with revisions */}
          {findings.clauses
            .filter(
              (c) =>
                c.proposedRevision &&
                c.originalText &&
                c.evidenceStatus !== 'insufficient',
            )
            .map((clause, i) => (
              <RedlineView
                key={`redline-${i}`}
                original={clause.originalText}
                revised={clause.proposedRevision}
                title={clause.clauseTitle}
              />
            ))}

          {/* Detailed clause cards */}
          {findings.clauses.map((clause, i) => (
            <ClauseCard key={i} clause={clause} defaultExpanded={i === 0} />
          ))}
        </div>
      )}

      {result.legalReferences && result.legalReferences.length > 0 && (
        <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-700 dark:bg-zinc-900">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Legal references
          </h3>
          <ul className="mt-3 space-y-3">
            {result.legalReferences.map((reference) => (
              <li key={`${reference.actName}-${reference.section}`}>
                <span className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  {reference.actName}, section {reference.section}
                </span>
                <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                  {reference.relevance}
                </p>
                <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                  General reference only; not checked against current official
                  law and not a verified legal source.
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {result.limitations && result.limitations.length > 0 && (
        <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-950">
          <h3 className="text-sm font-semibold">Limitations and evidence</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed">
            {result.limitations.map((limitation) => (
              <li key={limitation}>{limitation}</li>
            ))}
          </ul>
          <p className="mt-3 border-t border-amber-200 pt-3 text-xs font-medium">
            AI-generated analysis is for general information only and is not a
            substitute for advice from a qualified Indian advocate.
          </p>
        </section>
      )}
    </div>
  );
}
