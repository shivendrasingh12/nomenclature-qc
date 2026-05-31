import { useState } from "react";

// ─── Constants ────────────────────────────────────────────────────────────────

const VALID_PT = ["No-Results", "Stuck-At-Level", "Cant-Start"];

const ALL_ISSUES = {
  WRONG_COUNT: { l: "Wrong Field Count",     s: "Field Count",  b: "#7f1d1d" },
  WRONG_PT:    { l: "Wrong Pain Territory",  s: "Wrong PT",     b: "#b91c1c" },
  WRONG_MONTH: { l: "Wrong Month Format",    s: "Bad Month",    b: "#7c3aed" },
  DUP_ID:      { l: "Duplicate Creative ID", s: "Dup ID",       b: "#6b0c0c" },
  ID_MISM:     { l: "Category ≠ Creative ID",s: "ID Mismatch",  b: "#92400e" },
  MISS_DUR:    { l: "Missing Duration",      s: "No Duration",  b: "#c2410c" },
  EXTRA_PIPE:  { l: "Empty Duration (||||)", s: "Empty ||||",   b: "#9a3412" },
  SPACES:      { l: "Spaces → Underscores",  s: "Spaces",       b: "#1d4ed8" },
  COPY_SFX:    { l: "Copy/Extra Suffix",     s: "Suffix",       b: "#374151" },
  MISS_UR:     { l: "Missing User Remark",   s: "No Remark",    b: "#075985" },
};

const SEV_MAP = {
  critical: { l: "Critical", c: "#dc2626", bg: "#fee2e2" },
  high:     { l: "High",     c: "#c2410c", bg: "#ffedd5" },
  medium:   { l: "Medium",   c: "#92400e", bg: "#fef3c7" },
  low:      { l: "Low",      c: "#0369a1", bg: "#e0f2fe" },
  ok:       { l: "✓ Clean",  c: "#166534", bg: "#dcfce7" },
};

const CAT_STYLE = {
  AI:  { bg: "#dbeafe", c: "#1e3a8a" },
  CRE: { bg: "#d1fae5", c: "#064e3b" },
  OFG: { bg: "#fef3c7", c: "#78350f" },
};

// ─── Severity helpers ─────────────────────────────────────────────────────────

function campaignSev(iss) {
  if (!iss.length) return "ok";
  if (iss.includes("WRONG_COUNT")) return "critical";
  if (iss.some(i => ["SPACES", "WRONG_MONTH", "COPY_SFX"].includes(i))) return "medium";
  return "low";
}

function adsetSev(iss) {
  if (!iss.length) return "ok";
  if (iss.includes("WRONG_COUNT")) return "critical";
  if (iss.some(i => ["SPACES", "COPY_SFX"].includes(i))) return "medium";
  return "low";
}

function adSev(iss) {
  if (!iss.length) return "ok";
  if (iss.some(i => ["WRONG_PT", "DUP_ID"].includes(i))) return "critical";
  if (iss.some(i => ["MISS_DUR", "EXTRA_PIPE"].includes(i))) return "high";
  if (iss.some(i => ["ID_MISM", "SPACES", "COPY_SFX"].includes(i))) return "medium";
  return "low";
}

// ─── Validators ───────────────────────────────────────────────────────────────

function validateCampaign(rawName) {
  const issues = [], notes = [];
  let name = rawName.trim();

  if (/\s*[–\-]\s*Copy\s*$/i.test(name)) {
    issues.push("COPY_SFX");
    notes.push("'– Copy' suffix outside field structure — remove it");
    name = name.replace(/\s*[–\-]\s*Copy\s*$/i, "").trim();
  }

  const parts = name.split("||").map(s => s.trim());

  if (parts.length > 9) {
    const extra = parts.slice(9).filter(Boolean).join(" ").trim();
    if (extra && !issues.includes("COPY_SFX")) {
      issues.push("COPY_SFX");
      notes.push(`Extra text '${extra}' after last field — move inside User Remark (F8)`);
    }
  }
  if (parts.length < 9) {
    issues.push("WRONG_COUNT");
    notes.push(`Only ${parts.length} of 9 required fields found`);
  }

  const [platform, os, team, spendType, funnel, category, objective, ur, month] = parts;

  const spaceFields = [
    { v: platform, n: "Platform (F1)" },
    { v: os, n: "OS (F2)" },
    { v: team, n: "Team (F3)" },
    { v: spendType, n: "Spend Type (F4)" },
    { v: funnel, n: "Funnel (F5)" },
    { v: category, n: "Category (F6)" },
    { v: objective, n: "Objective (F7)" },
  ];
  for (const { v, n } of spaceFields) {
    if (v && v.includes(" ") && !issues.includes("SPACES")) {
      issues.push("SPACES");
      notes.push(`Spaces in ${n}: '${v}' — replace with underscores`);
      break;
    }
  }

  if ((!ur || ur === "") && !issues.includes("COPY_SFX")) {
    issues.push("MISS_UR");
    notes.push("User Remark (F8) is empty — add NA or a short note");
  }

  if (month && !/^\d{4}$/.test(month)) {
    issues.push("WRONG_MONTH");
    notes.push(`Month '${month}' should be MMYY format (e.g. 0526 = May 2026)`);
  }

  const fix = (v, fb) => (!v ? fb : v.replace(/\s+/g, "_"));
  const fUR = (!ur || ur === "") ? "NA" : ur.replace(/\s+/g, "_");

  const suggested =
    `${fix(platform, "[PLATFORM]")}||${fix(os, "[OS]")}||${fix(team, "[TEAM]")}||` +
    `${fix(spendType, "[SPEND_TYPE]")}||${fix(funnel, "[FUNNEL]")}||${fix(category, "[CATEGORY]")}||` +
    `${fix(objective, "[OBJECTIVE]")}||${fUR}||${month || "[MMYY]"}`;

  return {
    issues: [...new Set(issues)],
    note: notes.join(". "),
    suggested,
    displayName: [platform, funnel, category].filter(Boolean).join(" · ") || rawName.slice(0, 60),
    subText: `Objective: ${objective || "—"} · Month: ${month || "—"}`,
    cat: category,
  };
}

function validateAdSet(rawName) {
  const issues = [], notes = [];
  let name = rawName.trim();

  if (/\s*[–\-]\s*Copy\s*$/i.test(name)) {
    issues.push("COPY_SFX");
    notes.push("'– Copy' suffix outside field structure — remove it");
    name = name.replace(/\s*[–\-]\s*Copy\s*$/i, "").trim();
  }

  const parts = name.split("||").map(s => s.trim());

  if (parts.length > 6) {
    const extra = parts.slice(6).filter(Boolean).join(" ").trim();
    if (extra && !issues.includes("COPY_SFX")) {
      issues.push("COPY_SFX");
      notes.push(`Extra text '${extra}' after User Remark — move inside User Remark (F6)`);
    }
  }
  if (parts.length < 6) {
    issues.push("WRONG_COUNT");
    notes.push(`Only ${parts.length} of 6 required fields found`);
  }

  const [category, objective, audienceType, adFormat, placement, ur] = parts;

  const spaceFields = [
    { v: category, n: "Category (F1)" },
    { v: objective, n: "Objective (F2)" },
    { v: audienceType, n: "Audience Type (F3)" },
    { v: adFormat, n: "Ad Format (F4)" },
    { v: placement, n: "Placement (F5)" },
  ];
  for (const { v, n } of spaceFields) {
    if (v && v.includes(" ") && !issues.includes("SPACES")) {
      issues.push("SPACES");
      notes.push(`Spaces in ${n}: '${v}' — replace with underscores`);
      break;
    }
  }

  if ((!ur || ur === "") && !issues.includes("COPY_SFX")) {
    issues.push("MISS_UR");
    notes.push("User Remark (F6) is empty — add NA or a short note");
  }

  const fix = (v, fb) => (!v ? fb : v.replace(/\s+/g, "_"));
  const fUR = (!ur || ur === "") ? "NA" : ur.replace(/\s+/g, "_");

  const suggested =
    `${fix(category, "[CATEGORY]")}||${fix(objective, "[OBJECTIVE]")}||` +
    `${fix(audienceType, "[AUDIENCE_TYPE]")}||${fix(adFormat, "[AD_FORMAT]")}||` +
    `${fix(placement, "[PLACEMENT]")}||${fUR}`;

  return {
    issues: [...new Set(issues)],
    note: notes.join(". "),
    suggested,
    displayName: [category, audienceType, placement].filter(Boolean).join(" · ") || rawName.slice(0, 60),
    subText: `Objective: ${objective || "—"} · Format: ${adFormat || "—"}`,
    cat: category,
  };
}

function validateAd(rawName, batchIdMap = {}) {
  const issues = [], notes = [];
  let name = rawName.trim();

  if (/\s*[–\-]\s*Copy\s*$/i.test(name)) {
    issues.push("COPY_SFX");
    notes.push("'– Copy' appended outside field structure — remove it");
    name = name.replace(/\s*[–\-]\s*Copy\s*$/i, "").trim();
  }

  const parts = name.split("||").map(s => s.trim());

  if (parts.length > 10) {
    const extra = parts.slice(10).filter(Boolean).join(" ").trim();
    if (extra && !issues.includes("COPY_SFX")) {
      issues.push("COPY_SFX");
      notes.push(`Extra text '${extra}' after User Remark — move inside User Remark field`);
    }
  }

  const emptyDur = name.includes("||||") || (parts.length >= 10 && parts[6] === "");
  if (emptyDur) {
    issues.push("EXTRA_PIPE");
    notes.push("Extra || creates empty Duration slot — fill in actual duration");
  }

  let cat, ast, cf, pt, pst, cname, dur, cid, date, ur;
  if (parts.length >= 10) {
    [cat, ast, cf, pt, pst, cname, dur, cid, date, ur] = parts;
  } else if (parts.length === 9) {
    [cat, ast, cf, pt, pst, cname, cid, date, ur] = parts;
    dur = "";
    if (!emptyDur) {
      issues.push("MISS_DUR");
      notes.push("Duration absent — only 9 of 10 fields; insert duration between Creative Name and Creative ID");
    }
  } else {
    cat = parts[0]; ast = parts[1]; cf = parts[2]; pt = parts[3];
    pst = parts[4]; cname = parts[5]; dur = "";
    cid = parts[6] || ""; date = parts[7] || ""; ur = parts[8] || "";
    if (!emptyDur) {
      issues.push("MISS_DUR");
      notes.push(`Only ${parts.length} fields found — Duration and possibly others missing`);
    }
  }

  if (pt && !VALID_PT.includes(pt)) {
    issues.push("WRONG_PT");
    notes.push(`'${pt}' is not a valid Pain Territory — use: No-Results / Stuck-At-Level / Cant-Start`);
  }

  const spaceChecks = [
    { v: cname, n: "Creative Name (F6)" },
    { v: pst,   n: "Pain Sub-Type (F5)" },
    ...(!issues.includes("WRONG_PT") && pt ? [{ v: pt, n: "Pain Territory (F4)" }] : []),
  ];
  for (const { v, n } of spaceChecks) {
    if (v && v.includes(" ") && !issues.includes("SPACES")) {
      issues.push("SPACES");
      notes.push(`Spaces in ${n}: '${v}' — replace with underscores`);
      break;
    }
  }

  if ((!ur || ur === "") && !issues.includes("COPY_SFX")) {
    issues.push("MISS_UR");
    notes.push("User Remark (F10) empty — add NA or a note");
  }

  if (cat && cid) {
    const seg = cid.split("-");
    if (seg.length >= 5 && seg[3] !== cat) {
      issues.push("ID_MISM");
      notes.push(`Category='${cat}' but Creative ID has '${seg[3]}' — verify if intentional`);
    }
  }

  if (cid && batchIdMap[cid] && batchIdMap[cid] > 1) {
    issues.push("DUP_ID");
    notes.push(`Creative ID '${cid}' appears ${batchIdMap[cid]}x in this batch — check for conflicts`);
  }

  const fPT  = issues.includes("WRONG_PT") ? "[CORRECT_PT]" : (pt || "[PT]");
  const fCN  = (cname || "").includes(" ") ? cname.replace(/\s+/g, "_") : (cname || "[CREATIVE_NAME]");
  const fDur = !dur ? "[DUR]" : dur;
  const fUR  = (!ur || ur === "") ? "NA" : ur.includes(" ") ? ur.replace(/\s+/g, "_") : ur;

  const suggested =
    `${cat || "[CAT]"}||${ast || "VD"}||${cf || "AI"}||${fPT}||${pst || "[PST]"}||` +
    `${fCN}||${fDur}||${cid || "[CREATIVE_ID]"}||${date || "[DATE]"}||${fUR}`;

  return {
    issues: [...new Set(issues)],
    note: notes.join(". "),
    suggested,
    displayName: cname || rawName.slice(0, 60),
    subText: `PT: ${pt || "—"} · Sub: ${pst || "—"}`,
    pt, cat, cid,
  };
}

// ─── Tab config ───────────────────────────────────────────────────────────────

const TABS = [
  {
    key: "campaign",
    label: "Campaign",
    color: "#6366f1",
    lightBg: "#eef2ff",
    fields: ["PLATFORM","OS","TEAM","SPEND TYPE","FUNNEL","CATEGORY","OBJECTIVE","USER REMARK","MONTH"],
    example: "Meta || Android || Growth || Scaling || Acquisition || AI || Purchase || NA || 0526",
    placeholder: "Meta||Android||Growth||Scaling||Acquisition||AI||Purchase||NA||0526\nMeta||iOS||Growth||Testing||Acquisition||CRE||Purchase||NA||0526",
    validate: validateCampaign,
    getSev: campaignSev,
    extraNote: "Month format: MMYY (e.g. 0526 = May 2026)",
  },
  {
    key: "adset",
    label: "Ad Set",
    color: "#0891b2",
    lightBg: "#ecfeff",
    fields: ["CATEGORY","OBJECTIVE","AUDIENCE TYPE","AD FORMAT","PLACEMENT","USER REMARK"],
    example: "AI || Free-Trial || Interest || Video || Meta-All || NA",
    placeholder: "AI||Free-Trial||Interest||Video||Meta-All||NA\nCRE||Purchase||Lookalike||Video||Instagram||NA",
    validate: validateAdSet,
    getSev: adsetSev,
  },
  {
    key: "ad",
    label: "Ad",
    color: "#dc2626",
    lightBg: "#fef2f2",
    fields: ["CATEGORY","ASSET TYPE","CREATIVE FORMAT","PAIN TERRITORY","PAIN SUB-TYPE","CREATIVE NAME","DURATION","CREATIVE ID","DATE","USER REMARK"],
    example: "AI || VD || AI || No-Results || Consistency || Creative_Name || 28 || SU-2605-VD-AI-001-OG || 300526 || NA",
    placeholder: "OFG||VD||AI||No-Results||Ceiling||Lack_Of_Freedom||28||SU-2605-VD-OFG-001-OG||260526||NA\nCRE||VD||AI||Stuck-At-Level||Confusion||Employee_For_Sale||43||SU-2605-VD-OFG-002-OG||260526||NA",
    validate: validateAd,
    getSev: adSev,
    extraNote: "Valid Pain Territories: No-Results · Stuck-At-Level · Cant-Start",
  },
];

// ─── ResultRow ────────────────────────────────────────────────────────────────

function ResultRow({ r, tabKey, isOpen, onToggle, copied, onCopy }) {
  const s  = SEV_MAP[r.sev];
  const cc = CAT_STYLE[r.cat] || null;

  return (
    <div style={{ borderBottom: "1px solid #f1f5f9" }}>
      <div
        onClick={onToggle}
        style={{
          display: "flex", alignItems: "center", gap: 10, padding: "10px 16px",
          cursor: "pointer", borderLeft: `3px solid ${s.c}`,
          background: isOpen ? "#f8fafc" : "#fff",
          transition: "background .1s",
        }}
      >
        <span style={{ width: 22, color: "#cbd5e1", fontWeight: 700, fontSize: 11, flexShrink: 0, textAlign: "right" }}>
          {r.id}
        </span>

        {cc && (
          <span style={{ padding: "2px 7px", borderRadius: 4, fontSize: 10, fontWeight: 700, background: cc.bg, color: cc.c, flexShrink: 0 }}>
            {r.cat}
          </span>
        )}

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 13, color: "#0f172a", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {r.displayName}
          </div>
          <div style={{
            fontSize: 10, color: (tabKey === "ad" && r.issues.includes("WRONG_PT")) ? "#dc2626" : "#94a3b8",
            marginTop: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
            fontStyle: (tabKey === "ad" && r.issues.includes("WRONG_PT")) ? "italic" : "normal",
          }}>
            {r.subText}
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 3, justifyContent: "flex-end", maxWidth: 260, flexShrink: 0 }}>
          {r.issues.length === 0
            ? <span style={{ fontSize: 10, color: "#16a34a", fontWeight: 600 }}>✓ All clear</span>
            : r.issues.map(iss => (
                <span
                  key={iss}
                  style={{ background: ALL_ISSUES[iss]?.b || "#374151", color: "#fff", padding: "2px 6px", borderRadius: 3, fontSize: 9, fontWeight: 700, whiteSpace: "nowrap" }}
                >
                  {ALL_ISSUES[iss]?.s || iss}
                </span>
              ))
          }
        </div>

        <span style={{ padding: "2px 9px", borderRadius: 4, fontSize: 10, fontWeight: 700, background: s.bg, color: s.c, flexShrink: 0, whiteSpace: "nowrap" }}>
          {s.l}
        </span>

        <span style={{ color: "#94a3b8", fontSize: 10, flexShrink: 0 }}>{isOpen ? "▲" : "▼"}</span>
      </div>

      {isOpen && (
        <div style={{ padding: "12px 16px 16px 51px", background: "#f8fafc", borderTop: "1px solid #f1f5f9" }}>
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontSize: 10, fontWeight: 600, color: "#94a3b8", marginBottom: 4, letterSpacing: "0.06em" }}>ORIGINAL</div>
            <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, background: "#fff", padding: "8px 12px", borderRadius: 6, border: "1px solid #e2e8f0", color: "#475569", wordBreak: "break-all", lineHeight: 1.7 }}>
              {r.name}
            </div>
          </div>

          {r.note && (
            <div style={{ background: "#fff7ed", border: "1px solid #fed7aa", borderRadius: 6, padding: "8px 12px", marginBottom: 10 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: "#92400e", marginBottom: 3 }}>⚠ ISSUES FOUND</div>
              <div style={{ fontSize: 12, color: "#7c2d12", lineHeight: 1.6 }}>{r.note}</div>
            </div>
          )}

          <div>
            <div style={{ fontSize: 10, fontWeight: 600, color: "#94a3b8", marginBottom: 4, letterSpacing: "0.06em", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>CORRECTED NAME</span>
              <button
                onClick={e => { e.stopPropagation(); onCopy(r.suggested, `${tabKey}-${r.id}`); }}
                style={{
                  fontSize: 10, padding: "2px 10px", borderRadius: 4, cursor: "pointer", fontWeight: 600, border: "none",
                  background: copied === `${tabKey}-${r.id}` ? "#16a34a" : "#dcfce7",
                  color: copied === `${tabKey}-${r.id}` ? "#fff" : "#166534",
                  transition: "all .2s",
                }}
              >
                {copied === `${tabKey}-${r.id}` ? "✓ Copied!" : "Copy"}
              </button>
            </div>
            <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, background: "#f0fdf4", padding: "8px 12px", borderRadius: 6, border: "1px solid #86efac", color: "#14532d", wordBreak: "break-all", lineHeight: 1.7 }}>
              {r.suggested}
            </div>
            {r.suggested.includes("[") && (
              <div style={{ fontSize: 10, color: "#6b7280", marginTop: 4, fontStyle: "italic" }}>
                Items in [brackets] need manual input before publishing.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────

export default function App() {
  const [activeTab, setActiveTab] = useState("campaign");
  const [tabState, setTabState]   = useState({
    campaign: { input: "", results: [] },
    adset:    { input: "", results: [] },
    ad:       { input: "", results: [] },
  });
  const [expanded, setExpanded]     = useState({});
  const [copied, setCopied]         = useState(null);
  const [copiedAll, setCopiedAll]   = useState(null);

  const tab   = TABS.find(t => t.key === activeTab);
  const state = tabState[activeTab];

  const updateInput = val =>
    setTabState(prev => ({ ...prev, [activeTab]: { ...prev[activeTab], input: val } }));

  const runQC = () => {
    const lines = state.input.split("\n").map(l => l.trim()).filter(Boolean);
    if (!lines.length) return;

    let results;
    if (activeTab === "ad") {
      const idMap = {};
      lines.forEach(line => {
        const p = line.split("||").map(s => s.trim());
        const id = p.length >= 10 ? p[7] : p.length === 9 ? p[6] : null;
        if (id) idMap[id] = (idMap[id] || 0) + 1;
      });
      results = lines.map((line, i) => {
        const v = validateAd(line, idMap);
        return { id: i + 1, name: line, ...v, sev: adSev(v.issues) };
      });
    } else {
      results = lines.map((line, i) => {
        const v = tab.validate(line);
        return { id: i + 1, name: line, ...v, sev: tab.getSev(v.issues) };
      });
    }

    setTabState(prev => ({ ...prev, [activeTab]: { ...prev[activeTab], results } }));
    setExpanded({});
    setCopiedAll(null);
  };

  const clearTab = () => {
    setTabState(prev => ({ ...prev, [activeTab]: { input: "", results: [] } }));
    setExpanded({});
    setCopiedAll(null);
  };

  const copyText = (text, id) => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(id);
      setTimeout(() => setCopied(null), 1800);
    });
  };

  const copyAllNames = mode => {
    const text = mode === "fixed"
      ? state.results.filter(r => r.sev !== "ok").map(r => r.suggested).join("\n")
      : state.results.map(r => r.suggested).join("\n");
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedAll(mode);
      setTimeout(() => setCopiedAll(null), 2000);
    });
  };

  const results       = state.results;
  const lineCount     = state.input.split("\n").filter(l => l.trim()).length;
  const sevCounts     = { ok: 0, low: 0, medium: 0, high: 0, critical: 0 };
  results.forEach(r => sevCounts[r.sev]++);
  const needsFixCount = results.filter(r => r.sev !== "ok").length;
  const allSuggested  = results.map(r => r.suggested).join("\n");

  return (
    <div style={{ fontFamily: "'Inter', system-ui, sans-serif", maxWidth: 920, margin: "0 auto", padding: "28px 20px 56px", background: "#f8fafc", minHeight: "100vh" }}>

      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
          <div style={{ width: 32, height: 32, borderRadius: 8, background: "#0f172a", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <span style={{ fontSize: 16 }}>✦</span>
          </div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: "#0f172a", letterSpacing: "-0.4px" }}>
            Nomenclature QC Tool
          </h1>
        </div>
        <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>
          Paste Campaign · Ad Set · Ad names — validate against your naming convention, get corrected output instantly
        </p>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: 4, marginBottom: 20, background: "#e2e8f0", padding: 4, borderRadius: 12 }}>
        {TABS.map(t => {
          const isActive   = activeTab === t.key;
          const tResults   = tabState[t.key].results;
          const tIssues    = tResults.filter(r => r.sev !== "ok").length;
          const hasResults = tResults.length > 0;
          return (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
              style={{
                flex: 1, padding: "9px 12px", fontSize: 13, fontWeight: isActive ? 700 : 500,
                borderRadius: 9, border: "none", cursor: "pointer", transition: "all .15s",
                background: isActive ? "#fff" : "transparent",
                color: isActive ? t.color : "#64748b",
                boxShadow: isActive ? "0 1px 4px rgba(0,0,0,0.1)" : "none",
              }}
            >
              {t.label}
              {hasResults && (
                <span style={{
                  marginLeft: 7, padding: "1px 7px", borderRadius: 10, fontSize: 10, fontWeight: 700,
                  background: tIssues > 0 ? "#fee2e2" : "#dcfce7",
                  color: tIssues > 0 ? "#dc2626" : "#16a34a",
                }}>
                  {tIssues > 0 ? `${tIssues} issue${tIssues !== 1 ? "s" : ""}` : "✓ clean"}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Format reference */}
      <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 10, padding: "12px 16px", marginBottom: 14 }}>
        <div style={{ fontSize: 10, fontWeight: 700, color: "#94a3b8", marginBottom: 8, letterSpacing: "0.09em" }}>
          {tab.label.toUpperCase()} FORMAT — {tab.fields.length} FIELDS
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "3px 0", alignItems: "center" }}>
          {tab.fields.map((f, i) => (
            <span key={f} style={{ display: "flex", alignItems: "center" }}>
              <span style={{
                background: "#f8fafc", border: "1px solid #e2e8f0",
                padding: "2px 8px", borderRadius: 4, fontSize: 10, color: "#475569",
              }}>
                {i + 1}·{f}
              </span>
              {i < tab.fields.length - 1 && (
                <span style={{ color: "#cbd5e1", margin: "0 3px", fontSize: 10 }}>||</span>
              )}
            </span>
          ))}
        </div>
        <div style={{ marginTop: 8, fontSize: 10, color: "#94a3b8" }}>
          e.g.{" "}
          <span style={{ fontFamily: "'JetBrains Mono', monospace", color: "#64748b", fontSize: 10 }}>
            {tab.example}
          </span>
        </div>
        {tab.extraNote && (
          <div style={{ marginTop: 5, fontSize: 10, color: "#94a3b8" }}>
            <span style={{ fontFamily: "'JetBrains Mono', monospace", color: "#475569" }}>{tab.extraNote}</span>
          </div>
        )}
      </div>

      {/* Input */}
      <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 10, padding: 16, marginBottom: 16 }}>
        <textarea
          value={state.input}
          onChange={e => updateInput(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) runQC(); }}
          placeholder={`Paste ${tab.label} names here, one per line:\n\n${tab.placeholder}`}
          style={{
            width: "100%", boxSizing: "border-box", minHeight: 120, resize: "vertical",
            fontSize: 12, fontFamily: "'JetBrains Mono', monospace",
            padding: "10px 12px", lineHeight: 1.7,
            border: "1px solid #e2e8f0", borderRadius: 6,
            color: "#334155", background: "#f8fafc", outline: "none",
          }}
        />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 10 }}>
          <span style={{ fontSize: 12, color: "#94a3b8" }}>
            {lineCount} name{lineCount !== 1 ? "s" : ""} ready
            <span style={{ marginLeft: 8, fontSize: 11, color: "#cbd5e1" }}>Cmd/Ctrl+Enter to run</span>
          </span>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              onClick={clearTab}
              style={{ padding: "7px 14px", fontSize: 13, borderRadius: 6, border: "1px solid #e2e8f0", background: "#fff", color: "#64748b", cursor: "pointer" }}
            >
              Clear
            </button>
            <button
              onClick={runQC}
              style={{ padding: "7px 22px", fontSize: 13, fontWeight: 600, borderRadius: 6, border: "none", background: tab.color, color: "#fff", cursor: "pointer" }}
            >
              Run QC ↗
            </button>
          </div>
        </div>
      </div>

      {/* Results */}
      {results.length > 0 && (
        <>
          {/* Severity cards */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(100px, 1fr))", gap: 10, marginBottom: 16 }}>
            {["ok","low","medium","high","critical"].filter(k => sevCounts[k] > 0).map(k => {
              const s = SEV_MAP[k];
              return (
                <div key={k} style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 10, padding: "12px 16px" }}>
                  <div style={{ fontSize: 30, fontWeight: 800, color: s.c, lineHeight: 1 }}>{sevCounts[k]}</div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: s.c, marginTop: 3 }}>{s.l}</div>
                </div>
              );
            })}
          </div>

          {/* Corrected output panel */}
          <div style={{ background: "#f0fdf4", border: "1px solid #86efac", borderRadius: 10, marginBottom: 16, overflow: "hidden" }}>
            <div style={{ padding: "12px 16px", borderBottom: "1px solid #86efac", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
              <div>
                <span style={{ fontSize: 14, fontWeight: 700, color: "#14532d" }}>
                  ✓ Corrected {tab.label} Names
                </span>
                <span style={{ fontSize: 12, color: "#166534", marginLeft: 10 }}>
                  {results.length} total · {needsFixCount} fixed · {sevCounts.ok} already clean
                </span>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  onClick={() => copyAllNames("all")}
                  style={{ padding: "6px 14px", fontSize: 12, fontWeight: 600, borderRadius: 6, cursor: "pointer", border: "none", background: copiedAll === "all" ? "#166534" : "#16a34a", color: "#fff", transition: "background .2s" }}
                >
                  {copiedAll === "all" ? "✓ Copied!" : `Copy all (${results.length})`}
                </button>
                {needsFixCount > 0 && (
                  <button
                    onClick={() => copyAllNames("fixed")}
                    style={{ padding: "6px 14px", fontSize: 12, fontWeight: 600, borderRadius: 6, cursor: "pointer", background: copiedAll === "fixed" ? "#166534" : "#fff", border: "1px solid #86efac", color: copiedAll === "fixed" ? "#fff" : "#166534", transition: "all .2s" }}
                  >
                    {copiedAll === "fixed" ? "✓ Copied!" : `Copy fixed only (${needsFixCount})`}
                  </button>
                )}
              </div>
            </div>
            <div style={{ padding: 14 }}>
              <div style={{ fontSize: 10, fontWeight: 600, color: "#166534", marginBottom: 6 }}>
                ALL CORRECTED NAMES — one per line · items in [brackets] still need manual input
              </div>
              <textarea
                readOnly
                value={allSuggested}
                rows={Math.min(results.length + 1, 14)}
                style={{ width: "100%", boxSizing: "border-box", resize: "vertical", fontFamily: "'JetBrains Mono', monospace", fontSize: 11, lineHeight: 1.7, padding: "10px 12px", border: "1px solid #86efac", borderRadius: 6, background: "#fff", color: "#14532d", outline: "none" }}
              />
            </div>
          </div>

          {/* Per-name breakdown */}
          <div style={{ fontSize: 11, fontWeight: 600, color: "#64748b", marginBottom: 8, letterSpacing: "0.05em" }}>
            PER-NAME BREAKDOWN — click any row to expand
          </div>
          <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 10, overflow: "hidden" }}>
            <div style={{ padding: "8px 16px", borderBottom: "1px solid #f1f5f9", fontSize: 12, color: "#64748b" }}>
              {results.length} name{results.length !== 1 ? "s" : ""} checked
            </div>
            {results.map(r => (
              <ResultRow
                key={r.id}
                r={r}
                tabKey={activeTab}
                isOpen={!!expanded[`${activeTab}-${r.id}`]}
                onToggle={() =>
                  setExpanded(prev => ({ ...prev, [`${activeTab}-${r.id}`]: !prev[`${activeTab}-${r.id}`] }))
                }
                copied={copied}
                onCopy={copyText}
              />
            ))}
          </div>
        </>
      )}

      {/* Empty state */}
      {results.length === 0 && state.input === "" && (
        <div style={{ textAlign: "center", padding: "48px 20px", color: "#94a3b8" }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>✦</div>
          <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 6, color: "#64748b" }}>
            Paste your {tab.label.toLowerCase()} names above
          </div>
          <div style={{ fontSize: 12 }}>
            One name per line · {tab.fields.length} fields separated by ||
          </div>
        </div>
      )}
    </div>
  );
}
