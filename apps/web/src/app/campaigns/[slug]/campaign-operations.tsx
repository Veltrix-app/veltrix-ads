"use client";

import Link from "next/link";
import { useState } from "react";
import type {
  CampaignDetail,
  CampaignProof,
  CampaignSubmission,
} from "@/lib/veltrix-data";
import {
  formatCampaignStatus,
  formatCampaignWindow,
  formatCurrency,
  formatDateTime,
  formatEscrowStatus,
  formatListingType,
  formatPayoutStatus,
  formatProofStatus,
  formatSubmissionStatus,
} from "@/lib/veltrix-data";

type CampaignOperationsProps = {
  campaign: CampaignDetail;
};

type CampaignFormState = {
  title: string;
  objective: string;
  brief: string;
  successMetric: string;
  notes: string;
  budget: string;
  currency: string;
  startsAt: string;
  endsAt: string;
  status: string;
};

type ProofDraft = {
  id: string;
  label: string;
  url: string;
  note: string;
};

type SubmissionDraft = {
  headline: string;
  summary: string;
  internalNote: string;
  status: string;
  proofs: ProofDraft[];
};

type TargetFormState = {
  status: string;
  notes: string;
  isSaving: boolean;
  saveMessage: string | null;
  saveError: string | null;
  financeNote: string;
  isRunningFinance: boolean;
  financeMessage: string | null;
  financeError: string | null;
  submission: SubmissionDraft;
  isSubmitting: boolean;
  submissionMessage: string | null;
  submissionError: string | null;
};

type ProofReviewState = {
  status: string;
  reviewNote: string;
  isSaving: boolean;
  message: string | null;
  error: string | null;
};

type SubmissionReviewState = {
  status: string;
  reviewNote: string;
  isSaving: boolean;
  message: string | null;
  error: string | null;
  proofs: Record<string, ProofReviewState>;
};

type FinanceSnapshot = {
  lockedSpend: number;
  fundedSpend: number;
  releasedSpend: number;
  payoutReadySpend: number;
  pendingSubmissionCount: number;
  pendingProofCount: number;
  readyTargetCount: number;
};

type FinanceAction = "FUND" | "HOLD" | "RELEASE" | "DISPUTE" | "REFUND";

const campaignStatusOptions = [
  "DRAFT",
  "ACTIVE",
  "IN_REVIEW",
  "COMPLETED",
  "CANCELED",
];
const targetStatusOptions = [
  "TARGETED",
  "CONTACTED",
  "IN_PROGRESS",
  "APPROVED",
  "DECLINED",
];
const submissionStatusOptions = [
  "DRAFT",
  "SUBMITTED",
  "REVISION_REQUESTED",
  "APPROVED",
  "REJECTED",
];
const proofStatusOptions = ["PENDING", "VERIFIED", "REJECTED"];

export function CampaignOperations({ campaign }: CampaignOperationsProps) {
  const [campaignData, setCampaignData] = useState(campaign);
  const [campaignForm, setCampaignForm] = useState(() =>
    createCampaignFormState(campaign),
  );
  const [targetForms, setTargetForms] = useState(() =>
    createTargetFormMap(campaign),
  );
  const [reviewForms, setReviewForms] = useState(() =>
    createReviewFormMap(campaign),
  );
  const [isSavingCampaign, setIsSavingCampaign] = useState(false);
  const [campaignMessage, setCampaignMessage] = useState<string | null>(null);
  const [campaignError, setCampaignError] = useState<string | null>(null);

  const finance = getCampaignFinance(campaignData);
  const reviewQueueCount =
    finance.pendingSubmissionCount + finance.pendingProofCount;

  async function handleCampaignSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setIsSavingCampaign(true);
    setCampaignMessage(null);
    setCampaignError(null);

    try {
      const nextCampaign = await requestCampaignDetail(
        `/api/campaigns/${campaignData.slug}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            title: campaignForm.title.trim(),
            objective: campaignForm.objective.trim(),
            brief: optionalText(campaignForm.brief),
            successMetric: optionalText(campaignForm.successMetric),
            notes: optionalText(campaignForm.notes),
            budget: Number(campaignForm.budget || 0),
            currency: campaignForm.currency.trim().toUpperCase() || "USD",
            startsAt: optionalDate(campaignForm.startsAt),
            endsAt: optionalDate(campaignForm.endsAt),
            status: campaignForm.status,
          }),
        },
      );

      setCampaignData(nextCampaign);
      setCampaignForm(createCampaignFormState(nextCampaign));
      setCampaignMessage("Campaign settings saved.");
    } catch (error) {
      setCampaignError(readErrorMessage(error, "Campaign update failed."));
    } finally {
      setIsSavingCampaign(false);
    }
  }

  async function handleTargetSave(
    event: React.FormEvent<HTMLFormElement>,
    targetId: string,
  ) {
    event.preventDefault();

    const targetState = targetForms[targetId];

    if (!targetState) {
      return;
    }

    setTargetForms((current) => ({
      ...current,
      [targetId]: {
        ...current[targetId],
        isSaving: true,
        saveMessage: null,
        saveError: null,
      },
    }));

    try {
      const nextCampaign = await requestCampaignDetail(
        `/api/campaigns/${campaignData.slug}/targets/${targetId}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status: targetState.status,
            notes: optionalText(targetState.notes),
          }),
        },
      );

      const nextTarget = nextCampaign.targets.find((item) => item.id === targetId);

      setCampaignData(nextCampaign);
      setTargetForms((current) => ({
        ...current,
        [targetId]: {
          ...current[targetId],
          status: nextTarget?.status || current[targetId].status,
          notes: nextTarget?.notes || "",
          isSaving: false,
          saveMessage: "Target updated.",
          saveError: null,
        },
      }));
    } catch (error) {
      setTargetForms((current) => ({
        ...current,
        [targetId]: {
          ...current[targetId],
          isSaving: false,
          saveMessage: null,
          saveError: readErrorMessage(error, "Target update failed."),
        },
      }));
    }
  }

  async function handleTargetFinanceAction(
    targetId: string,
    action: FinanceAction,
  ) {
    const targetState = targetForms[targetId];

    if (!targetState) {
      return;
    }

    setTargetForms((current) => ({
      ...current,
      [targetId]: {
        ...current[targetId],
        isRunningFinance: true,
        financeMessage: null,
        financeError: null,
      },
    }));

    try {
      const nextCampaign = await requestCampaignDetail(
        `/api/campaigns/${campaignData.slug}/targets/${targetId}/finance`,
        {
          method: "PATCH",
          body: JSON.stringify({
            action,
            note: optionalText(targetState.financeNote),
          }),
        },
      );

      const nextTarget = nextCampaign.targets.find((item) => item.id === targetId);

      setCampaignData(nextCampaign);
      setReviewForms(createReviewFormMap(nextCampaign));
      setTargetForms((current) => ({
        ...current,
        [targetId]: {
          ...current[targetId],
          status: nextTarget?.status || current[targetId].status,
          notes: nextTarget?.notes || current[targetId].notes,
          financeNote:
            nextTarget?.payout.note ||
            nextTarget?.escrow.note ||
            current[targetId].financeNote,
          isRunningFinance: false,
          financeMessage: `${formatFinanceAction(action)} applied.`,
          financeError: null,
        },
      }));
    } catch (error) {
      setTargetForms((current) => ({
        ...current,
        [targetId]: {
          ...current[targetId],
          isRunningFinance: false,
          financeMessage: null,
          financeError: readErrorMessage(error, "Finance action failed."),
        },
      }));
    }
  }

  async function handleSubmissionCreate(
    event: React.FormEvent<HTMLFormElement>,
    targetId: string,
  ) {
    event.preventDefault();

    const targetState = targetForms[targetId];

    if (!targetState) {
      return;
    }

    const invalidProof = targetState.submission.proofs.some(
      (proof) => !proof.label.trim() || !proof.url.trim(),
    );

    if (invalidProof) {
      setTargetForms((current) => ({
        ...current,
        [targetId]: {
          ...current[targetId],
          submissionError: "Each proof needs a label and URL before submission.",
          submissionMessage: null,
        },
      }));
      return;
    }

    setTargetForms((current) => ({
      ...current,
      [targetId]: {
        ...current[targetId],
        isSubmitting: true,
        submissionError: null,
        submissionMessage: null,
      },
    }));

    try {
      const nextCampaign = await requestCampaignDetail(
        `/api/campaigns/${campaignData.slug}/submissions`,
        {
          method: "POST",
          body: JSON.stringify({
            targetId,
            headline: targetState.submission.headline.trim(),
            summary: optionalText(targetState.submission.summary),
            internalNote: optionalText(targetState.submission.internalNote),
            status: targetState.submission.status,
            proofs: targetState.submission.proofs.map((proof) => ({
              label: proof.label.trim(),
              url: proof.url.trim(),
              note: optionalText(proof.note),
            })),
          }),
        },
      );

      const nextTarget = nextCampaign.targets.find((item) => item.id === targetId);

      setCampaignData(nextCampaign);
      setReviewForms(createReviewFormMap(nextCampaign));
      setTargetForms((current) => ({
        ...current,
        [targetId]: {
          ...current[targetId],
          status: nextTarget?.status || current[targetId].status,
          notes: nextTarget?.notes || current[targetId].notes,
          isSubmitting: false,
          submission: createSubmissionDraft(),
          submissionMessage: "Submission logged and attached to this target.",
          submissionError: null,
        },
      }));
    } catch (error) {
      setTargetForms((current) => ({
        ...current,
        [targetId]: {
          ...current[targetId],
          isSubmitting: false,
          submissionMessage: null,
          submissionError: readErrorMessage(error, "Submission creation failed."),
        },
      }));
    }
  }

  async function handleSubmissionReview(
    event: React.FormEvent<HTMLFormElement>,
    targetId: string,
    submissionId: string,
  ) {
    event.preventDefault();

    const reviewState = reviewForms[submissionId];

    if (!reviewState) {
      return;
    }

    setReviewForms((current) => ({
      ...current,
      [submissionId]: {
        ...current[submissionId],
        isSaving: true,
        message: null,
        error: null,
      },
    }));

    try {
      const nextCampaign = await requestCampaignDetail(
        `/api/campaigns/${campaignData.slug}/submissions/${submissionId}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status: reviewState.status,
            reviewNote: optionalText(reviewState.reviewNote),
          }),
        },
      );

      syncCampaignAfterReview(nextCampaign, targetId);

      setReviewForms(() => {
        const nextReviewForms = createReviewFormMap(nextCampaign);

        return {
          ...nextReviewForms,
          [submissionId]: {
            ...nextReviewForms[submissionId],
            isSaving: false,
            message: "Submission review saved.",
            error: null,
          },
        };
      });
    } catch (error) {
      setReviewForms((current) => ({
        ...current,
        [submissionId]: {
          ...current[submissionId],
          isSaving: false,
          message: null,
          error: readErrorMessage(error, "Submission review failed."),
        },
      }));
    }
  }

  async function handleProofReview(
    event: React.FormEvent<HTMLFormElement>,
    targetId: string,
    submissionId: string,
    proofId: string,
  ) {
    event.preventDefault();

    const proofState = reviewForms[submissionId]?.proofs[proofId];

    if (!proofState) {
      return;
    }

    setReviewForms((current) => ({
      ...current,
      [submissionId]: {
        ...current[submissionId],
        proofs: {
          ...current[submissionId].proofs,
          [proofId]: {
            ...current[submissionId].proofs[proofId],
            isSaving: true,
            message: null,
            error: null,
          },
        },
      },
    }));

    try {
      const nextCampaign = await requestCampaignDetail(
        `/api/campaigns/${campaignData.slug}/submissions/${submissionId}/proofs/${proofId}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status: proofState.status,
            reviewNote: optionalText(proofState.reviewNote),
          }),
        },
      );

      syncCampaignAfterReview(nextCampaign, targetId);

      setReviewForms(() => {
        const nextReviewForms = createReviewFormMap(nextCampaign);

        return {
          ...nextReviewForms,
          [submissionId]: {
            ...nextReviewForms[submissionId],
            proofs: {
              ...nextReviewForms[submissionId].proofs,
              [proofId]: {
                ...nextReviewForms[submissionId].proofs[proofId],
                isSaving: false,
                message: "Proof review saved.",
                error: null,
              },
            },
          },
        };
      });
    } catch (error) {
      setReviewForms((current) => ({
        ...current,
        [submissionId]: {
          ...current[submissionId],
          proofs: {
            ...current[submissionId].proofs,
            [proofId]: {
              ...current[submissionId].proofs[proofId],
              isSaving: false,
              message: null,
              error: readErrorMessage(error, "Proof review failed."),
            },
          },
        },
      }));
    }
  }

  function syncCampaignAfterReview(nextCampaign: CampaignDetail, targetId: string) {
    const nextTarget = nextCampaign.targets.find((item) => item.id === targetId);

    setCampaignData(nextCampaign);
    setTargetForms((current) => ({
      ...current,
      [targetId]: {
        ...current[targetId],
        status: nextTarget?.status || current[targetId].status,
        notes: nextTarget?.notes || current[targetId].notes,
        financeNote:
          nextTarget?.payout.note ||
          nextTarget?.escrow.note ||
          current[targetId].financeNote,
      },
    }));
  }

  function updateTargetState(
    targetId: string,
    patch: Partial<TargetFormState>,
  ) {
    setTargetForms((current) => ({
      ...current,
      [targetId]: {
        ...current[targetId],
        ...patch,
      },
    }));
  }

  function updateSubmissionDraft(
    targetId: string,
    patch: Partial<SubmissionDraft>,
  ) {
    setTargetForms((current) => ({
      ...current,
      [targetId]: {
        ...current[targetId],
        submission: {
          ...current[targetId].submission,
          ...patch,
        },
      },
    }));
  }

  function updateProofDraft(
    targetId: string,
    proofId: string,
    patch: Partial<ProofDraft>,
  ) {
    setTargetForms((current) => ({
      ...current,
      [targetId]: {
        ...current[targetId],
        submission: {
          ...current[targetId].submission,
          proofs: current[targetId].submission.proofs.map((proof) =>
            proof.id === proofId ? { ...proof, ...patch } : proof,
          ),
        },
      },
    }));
  }

  function addProofDraft(targetId: string) {
    setTargetForms((current) => ({
      ...current,
      [targetId]: {
        ...current[targetId],
        submission: {
          ...current[targetId].submission,
          proofs: [...current[targetId].submission.proofs, createProofDraft()],
        },
      },
    }));
  }

  function removeProofDraft(targetId: string, proofId: string) {
    setTargetForms((current) => {
      const proofs = current[targetId].submission.proofs.filter(
        (proof) => proof.id !== proofId,
      );

      return {
        ...current,
        [targetId]: {
          ...current[targetId],
          submission: {
            ...current[targetId].submission,
            proofs: proofs.length > 0 ? proofs : [createProofDraft()],
          },
        },
      };
    });
  }

  function updateSubmissionReviewState(
    submissionId: string,
    patch: Partial<SubmissionReviewState>,
  ) {
    setReviewForms((current) => ({
      ...current,
      [submissionId]: {
        ...current[submissionId],
        ...patch,
      },
    }));
  }

  function updateProofReviewState(
    submissionId: string,
    proofId: string,
    patch: Partial<ProofReviewState>,
  ) {
    setReviewForms((current) => ({
      ...current,
      [submissionId]: {
        ...current[submissionId],
        proofs: {
          ...current[submissionId].proofs,
          [proofId]: {
            ...current[submissionId].proofs[proofId],
            ...patch,
          },
        },
      },
    }));
  }

  return (
    <main className="min-h-screen px-6 py-8 sm:px-10">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
        <section className="dashboard-enter overflow-hidden rounded-[2rem] border border-white/10 bg-[#06111b]/94 [animation-delay:90ms]">
          <div className="relative overflow-hidden px-7 py-8 sm:px-8">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(142,242,222,0.18),transparent_34%),radial-gradient(circle_at_top_right,rgba(255,191,116,0.18),transparent_30%),linear-gradient(135deg,rgba(255,255,255,0.02),transparent_40%)]" />

            <div className="relative flex flex-col gap-8 xl:flex-row xl:items-end xl:justify-between">
              <div className="max-w-4xl">
                <div className="flex flex-wrap items-center gap-3">
                  <StatusBadge
                    label="Review desk"
                    tone="mint"
                    className="tracking-[0.24em]"
                  />
                  <StatusBadge
                    label={campaignData.viewerRole}
                    tone="slate"
                    className="tracking-[0.24em]"
                  />
                  <StatusBadge
                    label={formatCampaignStatus(campaignData.status)}
                    tone="amber"
                    className="tracking-[0.24em]"
                  />
                </div>

                <h1 className="mt-4 text-4xl font-semibold tracking-[-0.05em] text-white sm:text-5xl">
                  {campaignData.title}
                </h1>
                <p className="mt-4 max-w-3xl text-sm leading-7 text-slate-300 sm:text-base">
                  Review creators, verify proof packages, and surface which spend is actually ready to release.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/campaigns/new"
                  className="rounded-full border border-[#8ef2de]/30 bg-[#8ef2de]/12 px-4 py-2.5 text-sm text-[#8ef2de] transition hover:bg-[#8ef2de]/18"
                >
                  New campaign
                </Link>
                <Link
                  href="/"
                  className="rounded-full border border-white/10 px-4 py-2.5 text-sm text-slate-300 transition hover:border-[#ffbf74]/30 hover:text-white"
                >
                  Back to workspace
                </Link>
              </div>
            </div>

            <div className="relative mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-5">
              <MetricCard
                label="Budget"
                value={formatCurrency(campaignData.budget, campaignData.currency)}
                detail="Commercial ceiling for the whole run."
              />
              <MetricCard
                label="Launch window"
                value={formatCampaignWindow(campaignData.startsAt, campaignData.endsAt)}
                detail="Timing used by the operator and reviewer flows."
              />
              <MetricCard
                label="Review queue"
                value={`${reviewQueueCount}`}
                detail={`${finance.pendingSubmissionCount} submission(s) and ${finance.pendingProofCount} proof(s) still need attention.`}
              />
              <MetricCard
                label="Escrow funded"
                value={formatCurrency(finance.fundedSpend, campaignData.currency)}
                detail="Spend that has actually been funded into escrow."
              />
              <MetricCard
                label="Payout ready"
                value={formatCurrency(finance.payoutReadySpend, campaignData.currency)}
                detail={`${finance.readyTargetCount} target(s) are cleared for release from the funded pool.`}
              />
            </div>
          </div>
        </section>

        <section className="grid gap-6 xl:grid-cols-[1.08fr_0.92fr]">
          <form
            onSubmit={handleCampaignSave}
            className="dashboard-enter rounded-[2rem] border border-white/10 bg-[#091320]/92 p-7 [animation-delay:180ms]"
          >
            <div className="flex flex-col gap-3 border-b border-white/10 pb-5 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.28em] text-[#ffbf74]">
                  Command surface
                </p>
                <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-white">
                  Campaign controls
                </h2>
              </div>
              <p className="max-w-md text-sm leading-7 text-slate-400">
                Keep the commercial frame clean while reviewers work the proofs and release path below.
              </p>
            </div>

            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <label className="grid gap-2 md:col-span-2">
                <span className="text-xs uppercase tracking-[0.22em] text-slate-500">
                  Campaign title
                </span>
                <input
                  value={campaignForm.title}
                  onChange={(event) =>
                    setCampaignForm((current) => ({
                      ...current,
                      title: event.target.value,
                    }))
                  }
                  className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40 focus:bg-white/[0.05]"
                  required
                />
              </label>

              <label className="grid gap-2 md:col-span-2">
                <span className="text-xs uppercase tracking-[0.22em] text-slate-500">
                  Objective
                </span>
                <textarea
                  value={campaignForm.objective}
                  onChange={(event) =>
                    setCampaignForm((current) => ({
                      ...current,
                      objective: event.target.value,
                    }))
                  }
                  className="min-h-28 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40 focus:bg-white/[0.05]"
                  required
                />
              </label>

              <label className="grid gap-2">
                <span className="text-xs uppercase tracking-[0.22em] text-slate-500">
                  Budget
                </span>
                <input
                  value={campaignForm.budget}
                  onChange={(event) =>
                    setCampaignForm((current) => ({
                      ...current,
                      budget: event.target.value,
                    }))
                  }
                  inputMode="decimal"
                  className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40 focus:bg-white/[0.05]"
                />
              </label>

              <label className="grid gap-2">
                <span className="text-xs uppercase tracking-[0.22em] text-slate-500">
                  Currency
                </span>
                <input
                  value={campaignForm.currency}
                  onChange={(event) =>
                    setCampaignForm((current) => ({
                      ...current,
                      currency: event.target.value,
                    }))
                  }
                  maxLength={3}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 uppercase text-white outline-none transition focus:border-[#8ef2de]/40 focus:bg-white/[0.05]"
                />
              </label>

              <label className="grid gap-2">
                <span className="text-xs uppercase tracking-[0.22em] text-slate-500">
                  Starts at
                </span>
                <input
                  type="date"
                  value={campaignForm.startsAt}
                  onChange={(event) =>
                    setCampaignForm((current) => ({
                      ...current,
                      startsAt: event.target.value,
                    }))
                  }
                  className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40 focus:bg-white/[0.05]"
                />
              </label>

              <label className="grid gap-2">
                <span className="text-xs uppercase tracking-[0.22em] text-slate-500">
                  Ends at
                </span>
                <input
                  type="date"
                  value={campaignForm.endsAt}
                  onChange={(event) =>
                    setCampaignForm((current) => ({
                      ...current,
                      endsAt: event.target.value,
                    }))
                  }
                  className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40 focus:bg-white/[0.05]"
                />
              </label>

              <label className="grid gap-2">
                <span className="text-xs uppercase tracking-[0.22em] text-slate-500">
                  Campaign status
                </span>
                <select
                  value={campaignForm.status}
                  onChange={(event) =>
                    setCampaignForm((current) => ({
                      ...current,
                      status: event.target.value,
                    }))
                  }
                  className="rounded-2xl border border-white/10 bg-[#0f1c28] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40"
                >
                  {campaignStatusOptions.map((status) => (
                    <option key={status} value={status}>
                      {formatCampaignStatus(status)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="grid gap-2">
                <span className="text-xs uppercase tracking-[0.22em] text-slate-500">
                  Success metric
                </span>
                <input
                  value={campaignForm.successMetric}
                  onChange={(event) =>
                    setCampaignForm((current) => ({
                      ...current,
                      successMetric: event.target.value,
                    }))
                  }
                  className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40 focus:bg-white/[0.05]"
                />
              </label>

              <label className="grid gap-2 md:col-span-2">
                <span className="text-xs uppercase tracking-[0.22em] text-slate-500">
                  Brief
                </span>
                <textarea
                  value={campaignForm.brief}
                  onChange={(event) =>
                    setCampaignForm((current) => ({
                      ...current,
                      brief: event.target.value,
                    }))
                  }
                  className="min-h-28 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40 focus:bg-white/[0.05]"
                />
              </label>

              <label className="grid gap-2 md:col-span-2">
                <span className="text-xs uppercase tracking-[0.22em] text-slate-500">
                  Operator notes
                </span>
                <textarea
                  value={campaignForm.notes}
                  onChange={(event) =>
                    setCampaignForm((current) => ({
                      ...current,
                      notes: event.target.value,
                    }))
                  }
                  className="min-h-32 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40 focus:bg-white/[0.05]"
                />
              </label>
            </div>

            <div className="mt-6 flex flex-col gap-3 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-2">
                {campaignMessage ? (
                  <p className="text-sm text-[#8ef2de]">{campaignMessage}</p>
                ) : null}
                {campaignError ? (
                  <p className="text-sm text-rose-200">{campaignError}</p>
                ) : null}
              </div>
              <button
                type="submit"
                disabled={isSavingCampaign}
                className="rounded-full bg-[#8ef2de] px-5 py-3 text-sm font-semibold text-[#041018] transition hover:bg-[#a5f5e5] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSavingCampaign ? "Saving campaign..." : "Save campaign"}
              </button>
            </div>
          </form>

          <aside className="dashboard-enter grid gap-6 [animation-delay:260ms]">
            <section className="rounded-[2rem] border border-white/10 bg-[#111827]/92 p-7">
              <p className="text-xs uppercase tracking-[0.28em] text-[#8ef2de]">
                Execution rail
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-white">
                Release posture
              </h2>

              <div className="mt-6 grid gap-3 border-y border-white/10 py-5 text-sm text-slate-300">
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Organization</span>
                  <span>{campaignData.organization.name}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Owner</span>
                  <span>
                    {campaignData.owner.displayName || campaignData.owner.email}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Locked spend</span>
                  <span>
                    {formatCurrency(finance.lockedSpend, campaignData.currency)}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Escrow funded</span>
                  <span>
                    {formatCurrency(finance.fundedSpend, campaignData.currency)}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Payout ready</span>
                  <span>
                    {formatCurrency(finance.payoutReadySpend, campaignData.currency)}
                  </span>
                </div>
              </div>

              <div className="mt-6 rounded-[1.5rem] border border-white/10 bg-white/[0.03] px-5 py-5">
                <p className="text-xs uppercase tracking-[0.22em] text-slate-500">
                  Current runbook
                </p>
                <p className="mt-3 text-sm leading-7 text-slate-300">
                  {campaignData.notes ||
                    "No extra operator notes yet. Use the campaign form to define the active runbook."}
                </p>
              </div>
            </section>

            <section className="rounded-[2rem] border border-white/10 bg-[#0b1521]/92 p-7">
              <p className="text-xs uppercase tracking-[0.28em] text-[#ffbf74]">
                Payout readiness
              </p>
              <h2 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-white">
                Financial pulse
              </h2>

              <div className="mt-5 space-y-3">
                <FinanceCard
                  label="Locked spend"
                  value={formatCurrency(finance.lockedSpend, campaignData.currency)}
                  detail="Quoted exposure across every target in this campaign."
                />
                <FinanceCard
                  label="Escrow funded"
                  value={formatCurrency(finance.fundedSpend, campaignData.currency)}
                  detail="Commercial value that is already funded into escrow."
                />
                <FinanceCard
                  label="Ready for release"
                  value={formatCurrency(
                    finance.payoutReadySpend,
                    campaignData.currency,
                  )}
                  detail={`${finance.readyTargetCount} target(s) have a funded payout lane and a verified release package.`}
                />
                <FinanceCard
                  label="Released"
                  value={formatCurrency(
                    finance.releasedSpend,
                    campaignData.currency,
                  )}
                  detail="Spend that has already been released out of escrow."
                />
              </div>
            </section>
          </aside>
        </section>

        <section className="dashboard-enter rounded-[2rem] border border-white/10 bg-[#08131f]/92 p-7 [animation-delay:320ms]">
          <div className="flex flex-col gap-4 border-b border-white/10 pb-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.28em] text-[#8ef2de]">
                Target operations
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-white">
                Review by target
              </h2>
            </div>
            <p className="max-w-2xl text-sm leading-7 text-slate-400">
              Each lane combines target controls, submission review, proof verification, and a live payout-readiness signal.
            </p>
          </div>

          <div className="mt-5 divide-y divide-white/8">
            {campaignData.targets.map((target) => {
              const targetState = targetForms[target.id];
              const releaseState = getTargetReleaseState(target);

              return (
                <article
                  key={target.id}
                  className="grid gap-6 py-6 xl:grid-cols-[0.9fr_1.1fr]"
                >
                  <div className="grid gap-5">
                    <section className="rounded-[1.75rem] border border-white/10 bg-[#0d1825] p-5">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="max-w-2xl">
                          <div className="flex flex-wrap items-center gap-3">
                            <p className="text-xl font-medium text-white">
                              {target.listingTitleSnapshot}
                            </p>
                            <StatusBadge
                              label={formatListingType(target.listing.type)}
                              tone="slate"
                            />
                            <StatusBadge
                              label={releaseState.label}
                              tone={releaseState.tone}
                            />
                          </div>
                          <p className="mt-3 text-sm leading-7 text-slate-400">
                            {target.listing.organization.name} /{" "}
                            {target.listing.creator?.displayName ||
                              target.listing.creator?.handle ||
                              "Organization-led supply"}
                          </p>
                        </div>

                        <div className="text-right">
                          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
                            Commercial line
                          </p>
                          <p className="mt-2 text-lg font-medium text-white">
                            {target.quotedPrice
                              ? formatCurrency(
                                  target.quotedPrice,
                                  target.currency || campaignData.currency,
                                )
                              : "Open"}
                          </p>
                        </div>
                      </div>

                      <div className="mt-5 grid gap-3 rounded-[1.45rem] border border-white/10 bg-white/[0.03] px-4 py-4 text-sm text-slate-300">
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-500">Package</span>
                          <span>
                            {target.packageNameSnapshot || "Listing-level target"}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-500">Target status</span>
                          <span>{formatCampaignStatus(target.status)}</span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-500">Turnaround</span>
                          <span>
                            {target.package?.turnaroundDays
                              ? `${target.package.turnaroundDays} days`
                              : "Not set"}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-500">Release note</span>
                          <span className="text-right text-slate-400">
                            {releaseState.detail}
                          </span>
                        </div>
                      </div>
                    </section>

                    <form
                      onSubmit={(event) => handleTargetSave(event, target.id)}
                      className="rounded-[1.75rem] border border-white/10 bg-[#0a141f] p-5"
                    >
                      <div className="flex flex-col gap-3 border-b border-white/10 pb-4 sm:flex-row sm:items-end sm:justify-between">
                        <div>
                          <p className="text-xs uppercase tracking-[0.24em] text-[#8ef2de]">
                            Target controls
                          </p>
                          <h3 className="mt-2 text-2xl font-semibold text-white">
                            Status and operator note
                          </h3>
                        </div>
                        <StatusBadge
                          label={formatCampaignStatus(target.status)}
                          tone="slate"
                        />
                      </div>

                      <div className="mt-5 grid gap-4">
                        <label className="grid gap-2">
                          <span className="text-xs uppercase tracking-[0.22em] text-slate-500">
                            Target status
                          </span>
                          <select
                            value={targetState.status}
                            onChange={(event) =>
                              updateTargetState(target.id, {
                                status: event.target.value,
                                saveMessage: null,
                                saveError: null,
                              })
                            }
                            className="rounded-2xl border border-white/10 bg-[#0f1c28] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40"
                          >
                            {targetStatusOptions.map((status) => (
                              <option key={status} value={status}>
                                {formatCampaignStatus(status)}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="grid gap-2">
                          <span className="text-xs uppercase tracking-[0.22em] text-slate-500">
                            Operator note
                          </span>
                          <textarea
                            value={targetState.notes}
                            onChange={(event) =>
                              updateTargetState(target.id, {
                                notes: event.target.value,
                                saveMessage: null,
                                saveError: null,
                              })
                            }
                            placeholder="What should happen next for this creator or package?"
                            className="min-h-28 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40 focus:bg-white/[0.05]"
                          />
                        </label>
                      </div>

                      <div className="mt-5 flex flex-col gap-3 border-t border-white/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="space-y-2">
                          {targetState.saveMessage ? (
                            <p className="text-sm text-[#8ef2de]">
                              {targetState.saveMessage}
                            </p>
                          ) : null}
                          {targetState.saveError ? (
                            <p className="text-sm text-rose-200">
                              {targetState.saveError}
                            </p>
                          ) : null}
                        </div>
                        <button
                          type="submit"
                          disabled={targetState.isSaving}
                          className="rounded-full border border-[#8ef2de]/30 bg-[#8ef2de]/12 px-5 py-3 text-sm font-medium text-[#8ef2de] transition hover:bg-[#8ef2de]/18 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {targetState.isSaving ? "Saving target..." : "Save target"}
                        </button>
                      </div>
                    </form>

                    <section className="rounded-[1.75rem] border border-white/10 bg-[#0a141f] p-5">
                      <div className="flex flex-col gap-3 border-b border-white/10 pb-4 sm:flex-row sm:items-end sm:justify-between">
                        <div>
                          <p className="text-xs uppercase tracking-[0.24em] text-[#ffbf74]">
                            Finance rail
                          </p>
                          <h3 className="mt-2 text-2xl font-semibold text-white">
                            Escrow and payout
                          </h3>
                        </div>
                        <StatusBadge
                          label={formatPayoutStatus(target.payout.status)}
                          tone={getPayoutTone(target.payout.status)}
                        />
                      </div>

                      <div className="mt-5 grid gap-3 rounded-[1.45rem] border border-white/10 bg-white/[0.03] px-4 py-4 text-sm text-slate-300">
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-500">Escrow</span>
                          <span>{formatEscrowStatus(target.escrow.status)}</span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-500">Payout</span>
                          <span>{formatPayoutStatus(target.payout.status)}</span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-500">Escrow amount</span>
                          <span>
                            {formatCurrency(target.escrow.amount, target.escrow.currency)}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-500">Release source</span>
                          <span className="text-right text-slate-400">
                            {target.payout.releaseSubmissionId
                              ? "Submission linked for release"
                              : "Awaiting approved proof set"}
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        <FinanceStamp
                          label="Funded"
                          value={target.escrow.fundedAt}
                        />
                        <FinanceStamp
                          label="Ready"
                          value={target.payout.readyAt}
                        />
                        <FinanceStamp
                          label="Held"
                          value={target.payout.heldAt || target.escrow.heldAt}
                        />
                        <FinanceStamp
                          label="Released"
                          value={
                            target.payout.releasedAt || target.escrow.releasedAt
                          }
                        />
                      </div>

                      <label className="mt-5 grid gap-2">
                        <span className="text-xs uppercase tracking-[0.22em] text-slate-500">
                          Finance note
                        </span>
                        <textarea
                          value={targetState.financeNote}
                          onChange={(event) =>
                            updateTargetState(target.id, {
                              financeNote: event.target.value,
                              financeMessage: null,
                              financeError: null,
                            })
                          }
                          placeholder="Reason for funding, hold, release, dispute, or refund."
                          className="min-h-24 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40 focus:bg-white/[0.05]"
                        />
                      </label>

                      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                        {getFinanceActions(target).map((action) => (
                          <button
                            key={action.value}
                            type="button"
                            disabled={action.disabled || targetState.isRunningFinance}
                            onClick={() =>
                              handleTargetFinanceAction(target.id, action.value)
                            }
                            className={`rounded-full border px-4 py-3 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${action.className}`}
                          >
                            {targetState.isRunningFinance
                              ? "Processing..."
                              : action.label}
                          </button>
                        ))}
                      </div>

                      <div className="mt-5 space-y-2 border-t border-white/10 pt-4">
                        {(target.payout.note || target.escrow.note) && (
                          <p className="text-sm leading-7 text-slate-400">
                            Latest finance note:{" "}
                            {target.payout.note || target.escrow.note}
                          </p>
                        )}
                        {targetState.financeMessage ? (
                          <p className="text-sm text-[#8ef2de]">
                            {targetState.financeMessage}
                          </p>
                        ) : null}
                        {targetState.financeError ? (
                          <p className="text-sm text-rose-200">
                            {targetState.financeError}
                          </p>
                        ) : null}
                      </div>
                    </section>
                  </div>

                  <div className="grid gap-5">
                    <section className="rounded-[1.75rem] border border-white/10 bg-[#0b1521] p-5">
                      <div className="flex flex-col gap-3 border-b border-white/10 pb-4 sm:flex-row sm:items-end sm:justify-between">
                        <div>
                          <p className="text-xs uppercase tracking-[0.24em] text-[#ffbf74]">
                            Submission ledger
                          </p>
                          <h3 className="mt-2 text-2xl font-semibold text-white">
                            Review station
                          </h3>
                        </div>
                        <p className="text-sm text-slate-400">
                          {target.submissions.length} submission(s) attached
                        </p>
                      </div>

                      <div className="mt-4 space-y-4">
                        {target.submissions.length > 0 ? (
                          target.submissions.map((submission) => {
                            const reviewState =
                              reviewForms[submission.id] ||
                              createSubmissionReviewState(submission);

                            return (
                              <SubmissionReviewCard
                                key={submission.id}
                                submission={submission}
                                reviewState={reviewState}
                                onSubmissionReview={(event) =>
                                  handleSubmissionReview(
                                    event,
                                    target.id,
                                    submission.id,
                                  )
                                }
                                onSubmissionReviewChange={(patch) =>
                                  updateSubmissionReviewState(submission.id, patch)
                                }
                                onProofReview={(
                                  event,
                                  proofId,
                                ) =>
                                  handleProofReview(
                                    event,
                                    target.id,
                                    submission.id,
                                    proofId,
                                  )
                                }
                                onProofReviewChange={(proofId, patch) =>
                                  updateProofReviewState(
                                    submission.id,
                                    proofId,
                                    patch,
                                  )
                                }
                              />
                            );
                          })
                        ) : (
                          <div className="rounded-[1.5rem] border border-dashed border-white/10 bg-white/[0.02] px-4 py-5 text-sm leading-7 text-slate-400">
                            No submissions logged yet. Use the composer below to attach the first deliverable, draft, or proof link to this target.
                          </div>
                        )}
                      </div>
                    </section>

                    <form
                      onSubmit={(event) => handleSubmissionCreate(event, target.id)}
                      className="rounded-[1.75rem] border border-white/10 bg-[#111827] p-5"
                    >
                      <div className="flex flex-col gap-3 border-b border-white/10 pb-4 sm:flex-row sm:items-end sm:justify-between">
                        <div>
                          <p className="text-xs uppercase tracking-[0.24em] text-[#8ef2de]">
                            Submission composer
                          </p>
                          <h3 className="mt-2 text-2xl font-semibold text-white">
                            Add a proof package
                          </h3>
                        </div>
                        <span className="text-sm text-slate-400">
                          First delivery moves this lane into active review
                        </span>
                      </div>

                      <div className="mt-5 grid gap-4">
                        <label className="grid gap-2">
                          <span className="text-xs uppercase tracking-[0.22em] text-slate-500">
                            Headline
                          </span>
                          <input
                            value={targetState.submission.headline}
                            onChange={(event) =>
                              updateSubmissionDraft(target.id, {
                                headline: event.target.value,
                              })
                            }
                            placeholder="Launch thread ready for approval"
                            className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40 focus:bg-white/[0.05]"
                            required
                          />
                        </label>

                        <div className="grid gap-4 md:grid-cols-[0.76fr_0.24fr]">
                          <label className="grid gap-2">
                            <span className="text-xs uppercase tracking-[0.22em] text-slate-500">
                              Summary
                            </span>
                            <textarea
                              value={targetState.submission.summary}
                              onChange={(event) =>
                                updateSubmissionDraft(target.id, {
                                  summary: event.target.value,
                                })
                              }
                              placeholder="What was delivered, what changed, and what still needs review."
                              className="min-h-24 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40 focus:bg-white/[0.05]"
                            />
                          </label>

                          <label className="grid gap-2">
                            <span className="text-xs uppercase tracking-[0.22em] text-slate-500">
                              Status
                            </span>
                            <select
                              value={targetState.submission.status}
                              onChange={(event) =>
                                updateSubmissionDraft(target.id, {
                                  status: event.target.value,
                                })
                              }
                              className="rounded-2xl border border-white/10 bg-[#0f1c28] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40"
                            >
                              {submissionStatusOptions.map((status) => (
                                <option key={status} value={status}>
                                  {formatSubmissionStatus(status)}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>

                        <label className="grid gap-2">
                          <span className="text-xs uppercase tracking-[0.22em] text-slate-500">
                            Internal note
                          </span>
                          <textarea
                            value={targetState.submission.internalNote}
                            onChange={(event) =>
                              updateSubmissionDraft(target.id, {
                                internalNote: event.target.value,
                              })
                            }
                            placeholder="Optional operator-only note for review or follow-up."
                            className="min-h-20 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40 focus:bg-white/[0.05]"
                          />
                        </label>

                        <div className="rounded-[1.45rem] border border-white/10 bg-white/[0.03] p-4">
                          <div className="flex items-center justify-between gap-4">
                            <div>
                              <p className="text-xs uppercase tracking-[0.22em] text-[#ffbf74]">
                                Proof links
                              </p>
                              <p className="mt-2 text-sm leading-7 text-slate-400">
                                Attach URLs for drafts, live posts, screenshots, docs, or anything else reviewers need.
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => addProofDraft(target.id)}
                              className="rounded-full border border-white/10 px-4 py-2 text-sm text-slate-300 transition hover:border-[#8ef2de]/30 hover:text-[#8ef2de]"
                            >
                              Add proof
                            </button>
                          </div>

                          <div className="mt-4 space-y-3">
                            {targetState.submission.proofs.map((proof, index) => (
                              <div
                                key={proof.id}
                                className="grid gap-3 rounded-[1.25rem] border border-white/10 bg-[#0a141f] p-4"
                              >
                                <div className="flex items-center justify-between gap-4">
                                  <p className="text-sm font-medium text-white">
                                    Proof {index + 1}
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => removeProofDraft(target.id, proof.id)}
                                    className="text-xs uppercase tracking-[0.18em] text-slate-500 transition hover:text-rose-200"
                                  >
                                    Remove
                                  </button>
                                </div>

                                <div className="grid gap-3 md:grid-cols-2">
                                  <input
                                    value={proof.label}
                                    onChange={(event) =>
                                      updateProofDraft(target.id, proof.id, {
                                        label: event.target.value,
                                      })
                                    }
                                    placeholder="Draft deck"
                                    className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40 focus:bg-white/[0.05]"
                                    required
                                  />
                                  <input
                                    value={proof.url}
                                    onChange={(event) =>
                                      updateProofDraft(target.id, proof.id, {
                                        url: event.target.value,
                                      })
                                    }
                                    placeholder="https://..."
                                    className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40 focus:bg-white/[0.05]"
                                    required
                                  />
                                </div>

                                <textarea
                                  value={proof.note}
                                  onChange={(event) =>
                                    updateProofDraft(target.id, proof.id, {
                                      note: event.target.value,
                                    })
                                  }
                                  placeholder="What should the reviewer look for here?"
                                  className="min-h-20 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40 focus:bg-white/[0.05]"
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="mt-5 flex flex-col gap-3 border-t border-white/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="space-y-2">
                          {targetState.submissionMessage ? (
                            <p className="text-sm text-[#8ef2de]">
                              {targetState.submissionMessage}
                            </p>
                          ) : null}
                          {targetState.submissionError ? (
                            <p className="text-sm text-rose-200">
                              {targetState.submissionError}
                            </p>
                          ) : null}
                        </div>
                        <button
                          type="submit"
                          disabled={targetState.isSubmitting}
                          className="rounded-full bg-[#ffbf74] px-5 py-3 text-sm font-semibold text-[#1a1204] transition hover:bg-[#ffc989] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {targetState.isSubmitting
                            ? "Logging submission..."
                            : "Create submission"}
                        </button>
                      </div>
                    </form>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}

function SubmissionReviewCard({
  submission,
  reviewState,
  onSubmissionReview,
  onSubmissionReviewChange,
  onProofReview,
  onProofReviewChange,
}: {
  submission: CampaignSubmission;
  reviewState: SubmissionReviewState;
  onSubmissionReview: (event: React.FormEvent<HTMLFormElement>) => void;
  onSubmissionReviewChange: (patch: Partial<SubmissionReviewState>) => void;
  onProofReview: (
    event: React.FormEvent<HTMLFormElement>,
    proofId: string,
  ) => void;
  onProofReviewChange: (
    proofId: string,
    patch: Partial<ProofReviewState>,
  ) => void;
}) {
  const payoutReady = isSubmissionPayoutReady(submission);
  const rejectedProofs = submission.proofs.filter(
    (proof) => proof.status === "REJECTED",
  ).length;
  const pendingProofs = submission.proofs.filter(
    (proof) => proof.status === "PENDING",
  ).length;

  return (
    <div className="rounded-[1.5rem] border border-white/10 bg-white/[0.03] px-4 py-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-base font-medium text-white">{submission.headline}</p>
            <StatusBadge
              label={formatSubmissionStatus(submission.status)}
              tone={getSubmissionTone(submission.status)}
            />
            <StatusBadge
              label={
                payoutReady
                  ? "Payout ready"
                  : pendingProofs > 0
                    ? "Awaiting proof"
                    : rejectedProofs > 0
                      ? "Revision active"
                      : "Reviewing"
              }
              tone={
                payoutReady
                  ? "mint"
                  : rejectedProofs > 0
                    ? "rose"
                    : "amber"
              }
            />
          </div>
          <p className="mt-2 text-sm leading-7 text-slate-400">
            {submission.summary || "No summary provided."}
          </p>
        </div>

        <div className="text-right text-sm text-slate-400">
          <p>{formatDateTime(submission.submittedAt)}</p>
          <p className="mt-1">
            {submission.submittedBy.displayName || submission.submittedBy.email}
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_0.72fr]">
        <div className="space-y-3">
          {submission.proofs.map((proof) => {
            const proofState =
              reviewState.proofs[proof.id] || createProofReviewState(proof);

            return (
              <ProofReviewCard
                key={proof.id}
                proof={proof}
                proofState={proofState}
                onChange={(patch) => onProofReviewChange(proof.id, patch)}
                onSubmit={(event) => onProofReview(event, proof.id)}
              />
            );
          })}
        </div>

        <form
          onSubmit={onSubmissionReview}
          className="rounded-[1.25rem] border border-white/10 bg-[#09121b] px-4 py-4"
        >
          <div className="flex items-center justify-between gap-4">
            <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
              Review line
            </p>
            <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
              {submission.reviewedAt
                ? `Reviewed ${formatDateTime(submission.reviewedAt)}`
                : "Awaiting review"}
            </span>
          </div>

          <div className="mt-4 grid gap-4">
            <label className="grid gap-2">
              <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
                Submission status
              </span>
              <select
                value={reviewState.status}
                onChange={(event) =>
                  onSubmissionReviewChange({
                    status: event.target.value,
                    message: null,
                    error: null,
                  })
                }
                className="rounded-2xl border border-white/10 bg-[#0f1c28] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40"
              >
                {submissionStatusOptions.map((status) => (
                  <option key={status} value={status}>
                    {formatSubmissionStatus(status)}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-2">
              <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
                Review note
              </span>
              <textarea
                value={reviewState.reviewNote}
                onChange={(event) =>
                  onSubmissionReviewChange({
                    reviewNote: event.target.value,
                    message: null,
                    error: null,
                  })
                }
                placeholder="Approval rationale, revision request, or rejection context."
                className="min-h-28 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40 focus:bg-white/[0.05]"
              />
            </label>

            <div className="rounded-[1.2rem] border border-white/10 bg-white/[0.03] px-4 py-4 text-sm text-slate-300">
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Proof count</span>
                <span>{submission.proofs.length}</span>
              </div>
              <div className="mt-3 flex justify-between gap-4">
                <span className="text-slate-500">Pending proofs</span>
                <span>{pendingProofs}</span>
              </div>
              <div className="mt-3 flex justify-between gap-4">
                <span className="text-slate-500">Release posture</span>
                <span>{payoutReady ? "Ready to release" : "Not releasable yet"}</span>
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-3 border-t border-white/10 pt-4">
            <div className="space-y-2">
              {reviewState.message ? (
                <p className="text-sm text-[#8ef2de]">{reviewState.message}</p>
              ) : null}
              {reviewState.error ? (
                <p className="text-sm text-rose-200">{reviewState.error}</p>
              ) : null}
            </div>
            <button
              type="submit"
              disabled={reviewState.isSaving}
              className="rounded-full border border-[#8ef2de]/30 bg-[#8ef2de]/12 px-5 py-3 text-sm font-medium text-[#8ef2de] transition hover:bg-[#8ef2de]/18 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {reviewState.isSaving ? "Saving review..." : "Save review"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ProofReviewCard({
  proof,
  proofState,
  onChange,
  onSubmit,
}: {
  proof: CampaignProof;
  proofState: ProofReviewState;
  onChange: (patch: Partial<ProofReviewState>) => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <form
      onSubmit={onSubmit}
      className="rounded-[1.25rem] border border-white/10 bg-[#09121b] px-4 py-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl">
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={proof.url}
              target="_blank"
              rel="noreferrer"
              className="text-sm font-medium text-white transition hover:text-[#8ef2de]"
            >
              {proof.label}
            </a>
            <StatusBadge
              label={formatProofStatus(proof.status)}
              tone={getProofTone(proof.status)}
            />
          </div>
          <p className="mt-2 text-sm leading-7 text-slate-400">
            {proof.note || "No proof note attached."}
          </p>
        </div>

        <div className="text-right text-xs uppercase tracking-[0.18em] text-slate-500">
          {proof.reviewedAt
            ? `Reviewed ${formatDateTime(proof.reviewedAt)}`
            : "Awaiting proof review"}
        </div>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-[0.34fr_0.66fr]">
        <label className="grid gap-2">
          <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
            Proof status
          </span>
          <select
            value={proofState.status}
            onChange={(event) =>
              onChange({
                status: event.target.value,
                message: null,
                error: null,
              })
            }
            className="rounded-2xl border border-white/10 bg-[#0f1c28] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40"
          >
            {proofStatusOptions.map((status) => (
              <option key={status} value={status}>
                {formatProofStatus(status)}
              </option>
            ))}
          </select>
        </label>

        <label className="grid gap-2">
          <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
            Review note
          </span>
          <textarea
            value={proofState.reviewNote}
            onChange={(event) =>
              onChange({
                reviewNote: event.target.value,
                message: null,
                error: null,
              })
            }
            placeholder="What passed review, what failed, or what still needs revision."
            className="min-h-20 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none transition focus:border-[#8ef2de]/40 focus:bg-white/[0.05]"
          />
        </label>
      </div>

      <div className="mt-4 flex flex-col gap-3 border-t border-white/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          {proof.reviewNote ? (
            <p className="text-sm leading-7 text-slate-400">
              Reviewer context: {proof.reviewNote}
            </p>
          ) : null}
          {proofState.message ? (
            <p className="text-sm text-[#8ef2de]">{proofState.message}</p>
          ) : null}
          {proofState.error ? (
            <p className="text-sm text-rose-200">{proofState.error}</p>
          ) : null}
        </div>
        <button
          type="submit"
          disabled={proofState.isSaving}
          className="rounded-full border border-[#ffbf74]/30 bg-[#ffbf74]/10 px-5 py-3 text-sm font-medium text-[#ffbf74] transition hover:bg-[#ffbf74]/18 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {proofState.isSaving ? "Saving proof..." : "Save proof review"}
        </button>
      </div>
    </form>
  );
}

function MetricCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="rounded-[1.45rem] border border-white/10 bg-[#091320]/80 px-4 py-4">
      <p className="text-xs uppercase tracking-[0.22em] text-slate-500">{label}</p>
      <p className="mt-3 text-xl font-semibold text-white">{value}</p>
      <p className="mt-3 text-sm leading-6 text-slate-400">{detail}</p>
    </div>
  );
}

function FinanceCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="rounded-[1.35rem] border border-white/10 bg-white/[0.03] px-4 py-4">
      <p className="text-xs uppercase tracking-[0.22em] text-slate-500">{label}</p>
      <p className="mt-3 text-lg font-medium text-white">{value}</p>
      <p className="mt-3 text-sm leading-6 text-slate-400">{detail}</p>
    </div>
  );
}

function FinanceStamp({
  label,
  value,
}: {
  label: string;
  value: string | null;
}) {
  return (
    <div className="rounded-[1.25rem] border border-white/10 bg-white/[0.03] px-4 py-4">
      <p className="text-xs uppercase tracking-[0.2em] text-slate-500">{label}</p>
      <p className="mt-2 text-sm font-medium text-white">
        {value ? formatDateTime(value) : "Not set"}
      </p>
    </div>
  );
}

function StatusBadge({
  label,
  tone,
  className = "",
}: {
  label: string;
  tone: "mint" | "amber" | "rose" | "slate";
  className?: string;
}) {
  return (
    <span
      className={`${getBadgeClasses(tone)} rounded-full border px-3 py-1 text-[11px] uppercase ${className}`}
    >
      {label}
    </span>
  );
}

function createCampaignFormState(campaign: CampaignDetail): CampaignFormState {
  return {
    title: campaign.title,
    objective: campaign.objective,
    brief: campaign.brief || "",
    successMetric: campaign.successMetric || "",
    notes: campaign.notes || "",
    budget: String(campaign.budget),
    currency: campaign.currency,
    startsAt: toDateInputValue(campaign.startsAt),
    endsAt: toDateInputValue(campaign.endsAt),
    status: campaign.status,
  };
}

function createTargetFormMap(campaign: CampaignDetail) {
  return Object.fromEntries(
    campaign.targets.map((target) => [
      target.id,
      {
        status: target.status,
        notes: target.notes || "",
        isSaving: false,
        saveMessage: null,
        saveError: null,
        financeNote: target.payout.note || target.escrow.note || "",
        isRunningFinance: false,
        financeMessage: null,
        financeError: null,
        submission: createSubmissionDraft(),
        isSubmitting: false,
        submissionMessage: null,
        submissionError: null,
      } satisfies TargetFormState,
    ]),
  ) as Record<string, TargetFormState>;
}

function createReviewFormMap(campaign: CampaignDetail) {
  return Object.fromEntries(
    campaign.targets.flatMap((target) =>
      target.submissions.map((submission) => [
        submission.id,
        createSubmissionReviewState(submission),
      ]),
    ),
  ) as Record<string, SubmissionReviewState>;
}

function createSubmissionReviewState(
  submission: CampaignSubmission,
): SubmissionReviewState {
  return {
    status: submission.status,
    reviewNote: submission.reviewNote || "",
    isSaving: false,
    message: null,
    error: null,
    proofs: Object.fromEntries(
      submission.proofs.map((proof) => [proof.id, createProofReviewState(proof)]),
    ),
  };
}

function createProofReviewState(proof: CampaignProof): ProofReviewState {
  return {
    status: proof.status,
    reviewNote: proof.reviewNote || "",
    isSaving: false,
    message: null,
    error: null,
  };
}

function createSubmissionDraft(): SubmissionDraft {
  return {
    headline: "",
    summary: "",
    internalNote: "",
    status: "SUBMITTED",
    proofs: [createProofDraft()],
  };
}

function createProofDraft(): ProofDraft {
  return {
    id: `proof-${Math.random().toString(36).slice(2, 9)}`,
    label: "",
    url: "",
    note: "",
  };
}

function getCampaignFinance(campaign: CampaignDetail): FinanceSnapshot {
  let lockedSpend = 0;
  let fundedSpend = 0;
  let releasedSpend = 0;
  let payoutReadySpend = 0;
  let pendingSubmissionCount = 0;
  let pendingProofCount = 0;
  let readyTargetCount = 0;

  for (const target of campaign.targets) {
    const quotedPrice = target.quotedPrice ?? 0;
    lockedSpend += quotedPrice;

    if (
      ["FUNDED", "HELD", "RELEASED", "DISPUTED"].includes(target.escrow.status)
    ) {
      fundedSpend += target.escrow.amount || quotedPrice;
    }

    if (target.payout.status === "READY") {
      payoutReadySpend += target.payout.amount || quotedPrice;
      readyTargetCount += 1;
    }

    if (target.payout.status === "RELEASED") {
      releasedSpend += target.payout.amount || quotedPrice;
    }

    pendingSubmissionCount += target.submissions.filter((submission) =>
      submission.status === "SUBMITTED" ||
      submission.status === "REVISION_REQUESTED" ||
      submission.status === "DRAFT",
    ).length;

    pendingProofCount += target.submissions.reduce(
      (sum, submission) =>
        sum +
        submission.proofs.filter((proof) => proof.status === "PENDING").length,
      0,
    );
  }

  return {
    lockedSpend,
    fundedSpend,
    releasedSpend,
    payoutReadySpend,
    pendingSubmissionCount,
    pendingProofCount,
    readyTargetCount,
  };
}

function getTargetReleaseState(target: CampaignDetail["targets"][number]) {
  if (target.payout.status === "RELEASED") {
    return {
      label: "Released",
      tone: "mint" as const,
      detail: "Payout was already released out of escrow.",
    };
  }

  if (target.payout.status === "DISPUTED" || target.escrow.status === "DISPUTED") {
    return {
      label: "Disputed",
      tone: "rose" as const,
      detail: "This target is locked behind a dispute workflow.",
    };
  }

  if (target.payout.status === "REFUNDED" || target.escrow.status === "REFUNDED") {
    return {
      label: "Refunded",
      tone: "slate" as const,
      detail: "Escrow was refunded instead of released.",
    };
  }

  if (target.payout.status === "HELD" || target.escrow.status === "HELD") {
    return {
      label: "On hold",
      tone: "amber" as const,
      detail: "Operator hold is active on this payout lane.",
    };
  }

  if (target.payout.status === "READY") {
    return {
      label: "Payout ready",
      tone: "mint" as const,
      detail: "Escrow is funded and the approved proof set is clear for release.",
    };
  }

  if (target.escrow.status === "FUNDED") {
    return {
      label: "Funded",
      tone: "amber" as const,
      detail: "Escrow is funded, but the release package is not fully cleared yet.",
    };
  }

  if (target.submissions.some((submission) => submission.status === "APPROVED")) {
    return {
      label: "Awaiting proof",
      tone: "amber" as const,
      detail: "Submission approved, but proof verification is still incomplete.",
    };
  }

  if (
    target.submissions.some(
      (submission) =>
        submission.status === "REVISION_REQUESTED" ||
        submission.proofs.some((proof) => proof.status === "REJECTED"),
    )
  ) {
    return {
      label: "Revision active",
      tone: "rose" as const,
      detail: "A reviewer flagged something and expects a revised package.",
    };
  }

  if (target.submissions.length > 0) {
    return {
      label: "Under review",
      tone: "slate" as const,
      detail: "Submission exists, but approval and proof verification are not complete yet.",
    };
  }

  return {
    label: "No submission",
    tone: "slate" as const,
    detail: "Nothing has been sent into review for this target yet.",
  };
}

function isSubmissionPayoutReady(submission: CampaignSubmission) {
  return (
    submission.status === "APPROVED" &&
    submission.proofs.length > 0 &&
    submission.proofs.every((proof) => proof.status === "VERIFIED")
  );
}

function getSubmissionTone(status: string) {
  switch (status) {
    case "APPROVED":
      return "mint" as const;
    case "REVISION_REQUESTED":
    case "REJECTED":
      return "rose" as const;
    case "SUBMITTED":
      return "amber" as const;
    default:
      return "slate" as const;
  }
}

function getProofTone(status: string) {
  switch (status) {
    case "VERIFIED":
      return "mint" as const;
    case "REJECTED":
      return "rose" as const;
    default:
      return "amber" as const;
  }
}

function getPayoutTone(status: string) {
  switch (status) {
    case "READY":
    case "RELEASED":
      return "mint" as const;
    case "HELD":
      return "amber" as const;
    case "DISPUTED":
    case "REFUNDED":
      return "rose" as const;
    default:
      return "slate" as const;
  }
}

function getFinanceActions(target: CampaignDetail["targets"][number]) {
  return [
    {
      value: "FUND" as const,
      label: "Fund escrow",
      disabled: !["PENDING", "REFUNDED"].includes(target.escrow.status),
      className:
        "border-[#8ef2de]/30 bg-[#8ef2de]/12 text-[#8ef2de] hover:bg-[#8ef2de]/18",
    },
    {
      value: "HOLD" as const,
      label: "Place hold",
      disabled:
        target.escrow.status === "PENDING" ||
        target.payout.status === "RELEASED" ||
        target.payout.status === "REFUNDED",
      className:
        "border-[#ffbf74]/30 bg-[#ffbf74]/10 text-[#ffbf74] hover:bg-[#ffbf74]/18",
    },
    {
      value: "RELEASE" as const,
      label: "Release payout",
      disabled: !["READY", "HELD"].includes(target.payout.status),
      className:
        "border-[#8ef2de]/30 bg-[#8ef2de]/18 text-[#8ef2de] hover:bg-[#8ef2de]/24",
    },
    {
      value: "DISPUTE" as const,
      label: "Open dispute",
      disabled:
        target.payout.status === "DISPUTED" ||
        target.payout.status === "REFUNDED",
      className:
        "border-rose-300/30 bg-rose-300/10 text-rose-100 hover:bg-rose-300/18",
    },
    {
      value: "REFUND" as const,
      label: "Refund escrow",
      disabled:
        target.escrow.status === "PENDING" ||
        target.payout.status === "REFUNDED",
      className:
        "border-white/10 bg-white/[0.04] text-slate-200 hover:border-white/20 hover:bg-white/[0.07]",
    },
  ];
}

function formatFinanceAction(action: FinanceAction) {
  switch (action) {
    case "FUND":
      return "Escrow funding";
    case "HOLD":
      return "Hold";
    case "RELEASE":
      return "Release";
    case "DISPUTE":
      return "Dispute";
    case "REFUND":
      return "Refund";
  }
}

function getBadgeClasses(tone: "mint" | "amber" | "rose" | "slate") {
  switch (tone) {
    case "mint":
      return "border-[#8ef2de]/25 bg-[#8ef2de]/10 text-[#8ef2de]";
    case "amber":
      return "border-[#ffbf74]/25 bg-[#ffbf74]/10 text-[#ffbf74]";
    case "rose":
      return "border-rose-300/25 bg-rose-300/10 text-rose-100";
    default:
      return "border-white/10 bg-white/[0.04] text-slate-300";
  }
}

async function requestCampaignDetail(path: string, init: RequestInit) {
  const response = await fetch(path, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(init.headers ?? {}),
    },
  });

  const payload = (await response.json().catch(() => null)) as
    | (CampaignDetail & { message?: string })
    | { message?: string }
    | null;

  if (!response.ok) {
    throw new Error(
      extractClientMessage(payload, "The campaign console request failed."),
    );
  }

  if (!payload || !("id" in payload)) {
    throw new Error("The campaign console received an unexpected response.");
  }

  return payload;
}

function extractClientMessage(
  payload: { message?: string } | null,
  fallback: string,
) {
  if (!payload) {
    return fallback;
  }

  return typeof payload.message === "string" ? payload.message : fallback;
}

function readErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function optionalText(value: string) {
  const normalized = value.trim();
  return normalized ? normalized : undefined;
}

function optionalDate(value: string) {
  if (!value) {
    return undefined;
  }

  return new Date(`${value}T00:00:00.000Z`).toISOString();
}

function toDateInputValue(value: string | null) {
  return value ? value.slice(0, 10) : "";
}
