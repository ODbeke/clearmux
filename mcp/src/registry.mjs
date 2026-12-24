import { computeSplitCommitmentTool } from "./tools/computeSplitCommitment.mjs";
import { decodeMuxAddressTool } from "./tools/decodeMuxAddress.mjs";
import { encodeMuxAddressTool } from "./tools/encodeMuxAddress.mjs";
import { getRegistryStatsTool } from "./tools/getRegistryStats.mjs";
import { inspectRouteTool } from "./tools/inspectRoute.mjs";
import { queryEventsTool } from "./tools/queryEvents.mjs";
import { quoteFxGuardTool } from "./tools/quoteFxGuard.mjs";
import { verifySplitReceiptTool } from "./tools/verifySplitReceipt.mjs";

export const MCP_TOOLS = [
  computeSplitCommitmentTool,
  verifySplitReceiptTool,
  inspectRouteTool,
  encodeMuxAddressTool,
  decodeMuxAddressTool,
  quoteFxGuardTool,
  queryEventsTool,
  getRegistryStatsTool,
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
