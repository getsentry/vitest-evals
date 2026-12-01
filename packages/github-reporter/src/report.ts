import { appendFile } from "node:fs/promises";
import {
  readVitestJsonReportFile,
  resolveResultFiles,
} from "@vitest-evals/core/node";
import { renderWorkflowCommands } from "./annotations";
import { collectEvalReport } from "./collect";
import {
  type EvalGatePolicy,
  type EvalGateResult,
  evaluateEvalGate,
  renderGateWorkflowCommand,
} from "./gate";
import { type PublishCheckRunResult, publishCheckRun } from "./github";
import { mergeEvalReports } from "./merge";
import { type SummaryOptions, renderJobSummary } from "./summary";
import type { EvalReport } from "./types";

/** Options for reading eval JSON files and publishing GitHub report surfaces. */
export type PublishEvalReportOptions = SummaryOptions &
  EvalGatePolicy & {
    resultPatterns: string[];
    cwd?: string;
    workspace?: string;
    summaryEnabled?: boolean;
    summaryPath?: string;
    annotations?: boolean;
    checkRun?: boolean;
    failOnCheckError?: boolean;
    /**
     * When true, keep the workflow step green on a failed gate so the Check
     * Run owns PR status instead of a canned job failure line. Defaults to
     * true only when a Check Run is actually published; if publishing is
     * skipped/fails, the step still exits non-zero on a failed gate.
     */
    softFail?: boolean;
    maxAnnotations?: number;
    checkRunId?: number;
    checkName?: string;
    token?: string;
    repository?: string;
    sha?: string;
    detailsUrl?: string;
    externalId?: string;
    warn?: (message: string) => void;
  };

/** Result from publishing eval reports, including merged report data. */
export type PublishEvalReportResult = {
  report: EvalReport;
  resultFiles: string[];
  gate: EvalGateResult;
  /**
   * True when an enforced gate rejects the report and soft-fail did not keep
   * the step green. Advisory (ungated) runs never fail the step, matching
   * `fail-on-failures: false` defaults.
   */
  shouldFail: boolean;
  checkRun?: PublishCheckRunResult;
};

/** Reads, merges, and publishes eval reports to GitHub Actions surfaces. */
export async function publishEvalReport(
  options: PublishEvalReportOptions,
): Promise<PublishEvalReportResult> {
  const resultFiles = await resolveResultFiles(options.resultPatterns, {
    cwd: options.cwd,
  });
  if (resultFiles.length === 0) {
    throw new Error(
      `No eval result files matched: ${options.resultPatterns.join(", ")}`,
    );
  }

  const reports = await Promise.all(
    resultFiles.map(async (resultFile) => {
      const json = await readVitestJsonReportFile(resultFile);
      return collectEvalReport(json, {
        workspace: options.workspace,
      });
    }),
  );
  const report = mergeEvalReports(reports);
  const gate = evaluateEvalGate(report, {
    failOnFailures: options.failOnFailures,
    minPassRate: options.minPassRate,
    minScoreAverage: options.minScoreAverage,
    belowMinimum: options.belowMinimum,
  });
  const summary = renderJobSummary(report, {
    maxFailures: options.maxFailures,
    maxOutputChars: options.maxOutputChars,
    maxReasonChars: options.maxReasonChars,
    maxToolCalls: options.maxToolCalls,
    gate,
  });

  if (options.summaryEnabled !== false) {
    if (options.summaryPath) {
      await appendFile(options.summaryPath, `${summary}\n`);
    } else {
      console.log(summary);
    }
  }

  if (options.annotations) {
    const gateCommand = renderGateWorkflowCommand(gate);
    if (gateCommand) {
      console.log(gateCommand);
    }
    for (const command of renderWorkflowCommands(report, {
      maxAnnotations: options.maxAnnotations,
      gate,
    })) {
      console.log(command);
    }
  }

  let checkRun: PublishCheckRunResult | undefined;
  if (options.checkRun) {
    try {
      checkRun = await publishCheckRun(report, {
        checkRunId: options.checkRunId,
        maxAnnotations: options.maxAnnotations,
        maxFailures: options.maxFailures,
        maxOutputChars: options.maxOutputChars,
        maxReasonChars: options.maxReasonChars,
        maxToolCalls: options.maxToolCalls,
        name: options.checkName,
        repository: options.repository,
        sha: options.sha,
        detailsUrl: options.detailsUrl,
        externalId: options.externalId,
        token: options.token,
        gate,
      });

      if (checkRun.status === "skipped") {
        options.warn?.(`GitHub Check Run skipped: ${checkRun.reason}`);
      } else if (checkRun.htmlUrl) {
        console.log(`published check run: ${checkRun.htmlUrl}`);
      } else if (checkRun.id !== undefined) {
        console.log(`published check run id: ${checkRun.id}`);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (options.failOnCheckError) {
        throw error;
      }
      options.warn?.(message);
    }
  }

  const gateFailed = gate.enforced && !gate.ok;
  // Soft-fail only when a Check Run actually published. Explicit soft-fail:true
  // still requires a published check so a failed gate cannot go silent.
  const wantsSoftFail = options.softFail ?? options.checkRun === true;
  const softFail = wantsSoftFail && checkRunPublished(checkRun);
  const shouldFail = gateFailed && !softFail;

  return {
    report,
    resultFiles,
    gate,
    shouldFail,
    checkRun,
  };
}

function checkRunPublished(checkRun: PublishCheckRunResult | undefined) {
  return checkRun?.status === "created" || checkRun?.status === "updated";
}
