import { checkUniquenessTool } from "./tools/checkUniqueness.mjs";
import { computeFingerprintTool } from "./tools/computeFingerprint.mjs";
import { computeTermsCommitmentTool } from "./tools/computeTermsCommitment.mjs";
import { decodeMuxAddressTool } from "./tools/decodeMuxAddress.mjs";
import { encodeMuxAddressTool } from "./tools/encodeMuxAddress.mjs";
import { getRegistryStatsTool } from "./tools/getRegistryStats.mjs";
import { inspectInvoiceTool } from "./tools/inspectInvoice.mjs";
import { queryEventsTool } from "./tools/queryEvents.mjs";
import { quoteFxGuardTool } from "./tools/quoteFxGuard.mjs";
import { verifyTermsAuditTool } from "./tools/verifyTermsAudit.mjs";

export const MCP_TOOLS = [
  checkUniquenessTool,
  computeFingerprintTool,
  computeTermsCommitmentTool,
  verifyTermsAuditTool,
  encodeMuxAddressTool,
  decodeMuxAddressTool,
  inspectInvoiceTool,
  getRegistryStatsTool,
  queryEventsTool,
  quoteFxGuardTool,
];

export function listToolSchemas() {
  return MCP_TOOLS.map(({ name, description, inputSchema }) => ({
    name,
    description,
    inputSchema,
  }));
}

export async function dispatchToolCall(name, args = {}) {
  const tool = MCP_TOOLS.find((t) => t.name === name);
  if (!tool) {
    throw new Error(`Unknown ClearMux MCP tool: ${name}`);
  }
  return tool.handler(args);
}
