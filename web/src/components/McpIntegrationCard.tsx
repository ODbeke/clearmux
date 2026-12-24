"use client";

import { useState } from "react";
import { Bot, Check, Copy, FileText } from "lucide-react";

const MCP_SNIPPET = `{
  "mcpServers": {
    "clearmux-stellar": {
      "command": "node",
      "args": ["mcp/src/index.mjs"]
    }
  }
}`;

export function McpIntegrationCard() {
  const [copied, setCopied] = useState(false);

  function copySnippet() {
    navigator.clipboard?.writeText(MCP_SNIPPET);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <section className="rounded-2xl bg-[#0c111d] border border-slate-800 p-6 grid md:grid-cols-12 gap-6 items-center">
      <div className="md:col-span-7 space-y-2.5">
        <div className="inline-flex items-center gap-1.5 text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded-full">
          <Bot className="w-3.5 h-3.5" />
          <span>AI Credit Agent Ready · 8 MCP Tools + llms.txt</span>
        </div>
        <h2 className="text-base font-semibold text-white">
          Plug Autonomous Factoring &amp; Treasury Agents directly into ClearMux
        </h2>
        <p className="text-xs text-slate-400 leading-relaxed">
          Ships with a zero-build stdio Model Context Protocol server (
          <span className="mono text-slate-200">mcp/src/index.mjs</span>) so AI
          underwriters can run{" "}
          <span className="mono text-emerald-300">
            clearmux_check_uniqueness
          </span>
          , compute Protocol 25 Poseidon2 digests, verify selective auditor
          disclosures, and decode Protocol 30 <span className="mono">W...</span>{" "}
          repayment targets before disbursing capital.
        </p>
        <a
          href="/llms.txt"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-xs text-cyan-300 hover:underline pt-1"
        >
          <FileText className="w-3.5 h-3.5" />
          View /llms.txt Protocol Spec
        </a>
      </div>

      <div className="md:col-span-5 rounded-xl bg-slate-950 border border-slate-800 p-3.5 relative">
        <button
          type="button"
          onClick={copySnippet}
          className="absolute top-2.5 right-2.5 p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white cursor-pointer"
          title="Copy MCP config"
        >
          {copied ? (
            <Check className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <Copy className="w-3.5 h-3.5" />
          )}
        </button>
        <pre className="text-[11px] mono text-slate-300 overflow-x-auto leading-relaxed">
          {MCP_SNIPPET}
        </pre>
      </div>
    </section>
  );
}
