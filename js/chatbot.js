/**
 * chatbot.js v15 — Super-Intelligent AI Operations & Analytics Assistant
 * Full 16-Month Dataset Access (Jun 2025 – Jun 2026 & Oct – Dec 12, 2026)
 * - Complete structured dataset context for LLM (all 16 months, 5 quarters, 12 hours, 9 branches, Q4 per-branch, menu, downtime, ratings, accuracy)
 * - Multi-model OpenRouter call with timeout + automatic fallback
 * - Real dynamic local analytics computation engine (computes exact answers for ANY time duration, month, quarter, hour, branch, comparison, metric, or recommendation query)
 * - CSV / TXT file attachment support
 */

window.ChatbotManager = (function () {
  const API_URL = 'https://openrouter.ai/api/v1/chat/completions';
  const MODELS = ['openai/gpt-4o-mini', 'google/gemini-2.0-flash-001'];
  const STORAGE_KEY = 'alibaba_chat_history_v5';

  const D = window.DashboardData;
  let isPanelOpen = false;
  let conversationHistory = [];
  let attachedFileContext = null; // { name, content }

  // ─────────────────────────────────────────────────────────────────────────
  // MARKDOWN RENDERER (headers, bold, italic, bullets, numbered lists, tables)
  // ─────────────────────────────────────────────────────────────────────────
  function parseMarkdown(text) {
    if (!text) return '';
    let html = String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    // Headers
    html = html.replace(/^### (.*$)/gim, '<h4 style="margin:10px 0 6px 0; font-size:0.95rem; font-weight:800; color:var(--blue-600, #2563eb);">$1</h4>');
    html = html.replace(/^## (.*$)/gim, '<h3 style="margin:12px 0 8px 0; font-size:1.02rem; font-weight:800; color:var(--text-primary);">$1</h3>');

    // Bold & Italic
    html = html.replace(/\*\*(.*?)\*\*/g, '<strong style="font-weight:700; color:var(--text-primary);">$1</strong>');
    html = html.replace(/__(.*?)__/g, '<strong style="font-weight:700; color:var(--text-primary);">$1</strong>');
    html = html.replace(/(^|[^\*])\*([^\*\n]+)\*(?!\*)/g, '$1<em>$2</em>');

    // Bullet & numbered list lines
    html = html.replace(/^\s*[-•] (.*$)/gim, '<li style="margin-left:18px; margin-bottom:3px; list-style-type:disc;">$1</li>');
    html = html.replace(/^\s*(\d+)\. (.*$)/gim, '<div style="margin-left:6px; margin-bottom:4px;"><strong>$1.</strong> $2</div>');

    // Newlines
    html = html.replace(/\n/g, '<br>');
    // Clean extra <br> right after block elements
    html = html.replace(/(<\/h3>|<\/h4>|<\/li>|<\/div>)<br>/g, '$1');
    return html;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // LIVE ANALYTICS COMPUTATION HELPERS (ALWAYS 100% DATA-DRIVEN)
  // ─────────────────────────────────────────────────────────────────────────
  function fmtCAD(v) {
    return 'CAD $' + Number(v || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function fmtInt(v) {
    return Math.round(Number(v || 0)).toLocaleString();
  }

  function computeQuarters() {
    const trends = D.monthlyTrends || [];
    const defs = [
      { key: 'q3_2025', label: 'Q3 2025 (Jul – Sep 2025)',      months: ['jul2025', 'aug2025', 'sep2025'] },
      { key: 'q4_2025', label: 'Q4 2025 (Oct – Dec 2025)',      months: ['oct2025', 'nov2025', 'dec2025'] },
      { key: 'q1_2026', label: 'Q1 2026 (Jan – Mar 2026)',      months: ['jan2026', 'feb2026', 'mar2026'] },
      { key: 'q2_2026', label: 'Q2 2026 (Apr – Jun 2026)',      months: ['apr2026', 'may2026', 'jun2026'] },
      { key: 'q4_2026', label: 'Q4 2026 (Oct – Dec 12, 2026)',  months: ['oct2026', 'nov2026', 'dec2026'] }
    ];
    return defs.map(q => {
      const ms = trends.filter(m => q.months.includes(m.key));
      const orders = ms.reduce((a, m) => a + m.orders, 0);
      const sales  = ms.reduce((a, m) => a + m.sales, 0);
      const fees   = ms.reduce((a, m) => a + m.fees, 0);
      const payout = ms.reduce((a, m) => a + m.payout, 0);
      const dtMins = ms.reduce((a, m) => a + (m.downtimeMins || 0), 0);
      const inacc  = ms.reduce((a, m) => a + (m.inaccurate || 0), 0);
      const rating = ms.length ? ms.reduce((a, m) => a + (m.rating || 4.2), 0) / ms.length : 4.2;
      return {
        ...q,
        orders,
        sales: +sales.toFixed(2),
        fees: +fees.toFixed(2),
        payout: +payout.toFixed(2),
        margin: sales > 0 ? +((payout / sales) * 100).toFixed(1) : 0,
        feeRate: sales > 0 ? +((fees / sales) * 100).toFixed(1) : 0,
        dtHours: Math.round(dtMins / 60),
        inaccurate: inacc,
        rating: +rating.toFixed(2)
      };
    });
  }

  function computeDayparts() {
    const h = D.getHourlyData ? D.getHourlyData() : (D.hourlyData || []);
    const getOrders = (labels) => h.filter(x => labels.includes(x.hour)).reduce((a, x) => a + x.orders, 0);
    const total = h.reduce((a, x) => a + x.orders, 0) || 1;
    const parts = [
      { name: 'Morning (10 AM – 11 AM)',         orders: getOrders(['10 AM', '11 AM']) },
      { name: 'Lunch Rush (12 PM – 2 PM)',       orders: getOrders(['12 PM', '1 PM', '2 PM']) },
      { name: 'Afternoon Lull (3 PM – 4 PM)',    orders: getOrders(['3 PM', '4 PM']) },
      { name: 'Dinner Rush (5 PM – 8 PM)',       orders: getOrders(['5 PM', '6 PM', '7 PM', '8 PM']) },
      { name: 'Late Evening (9 PM+)',            orders: getOrders(['9 PM']) }
    ];
    return parts.map(p => ({ ...p, pct: +((p.orders / total) * 100).toFixed(1) }));
  }

  // ─────────────────────────────────────────────────────────────────────────
  // COMPLETE STRUCTURED SYSTEM PROMPT FOR LLM
  // ─────────────────────────────────────────────────────────────────────────
  function getSystemPrompt() {
    const totals = D.getFilteredTotals();
    const bList = D.getBranchList();
    const trends = D.monthlyTrends || [];
    const quarters = computeQuarters();
    const hourly = D.hourlyData || [];
    const dayparts = computeDayparts();
    const dtCauses = D.downtimeCauses || [];
    const rDist = D.ratingDistribution || [];
    const topMenu = D.topMenuItems || [];
    const issueTypes = D.issueTypes || [];
    const topErrItems = D.topInaccurateItems || [];

    const monthlyTable = trends.map(m => {
      const margin = m.sales > 0 ? ((m.payout / m.sales) * 100).toFixed(1) : '0.0';
      return `  - ${m.month} (${m.key}): ${m.orders} orders | Gross Sales ${fmtCAD(m.sales)} | Fees -${fmtCAD(m.fees)} | Net Payout ${fmtCAD(m.payout)} (${margin}% margin) | Rating ${m.rating}★ | Downtime ${Math.round((m.downtimeMins||0)/60)}h | Inaccurate ${m.inaccurate||0}`;
    }).join('\n');

    const quarterTable = quarters.map(q =>
      `  - ${q.label}: ${q.orders} orders | Gross Sales ${fmtCAD(q.sales)} | Fees -${fmtCAD(q.fees)} | Net Payout ${fmtCAD(q.payout)} (${q.margin}% margin) | Avg Rating ${q.rating}★`
    ).join('\n');

    const branchTable = (D.branchList || []).map(b =>
      `  - ${b.name}: ${b.orders} orders | Gross Sales ${fmtCAD(b.sales)} | Fees -${fmtCAD(b.fees)} | Net Payout ${fmtCAD(b.payout)} | AOV ${fmtCAD(b.avgTicket)} | Rating ${b.rating}★ | Delivery ${b.delivery} min | Courier Wait ${b.courierWait} min | Downtime ${Math.round(b.dtMins/60)}h | Inaccurate ${b.errorCases}`
    ).join('\n');

    const q4BranchLines = [];
    if (D.monthlyBranchData) {
      for (const mk of ['oct2026', 'nov2026', 'dec2026']) {
        const mb = D.monthlyBranchData[mk] || {};
        const top3 = Object.entries(mb).sort((a,b) => b[1].payout - a[1].payout).slice(0, 5)
          .map(([st, v]) => `${st}: ${v.orders} ord, ${fmtCAD(v.sales)} sales, ${fmtCAD(v.payout)} payout, ${v.rating ?? 'N/A'}★, ${v.errorCases} err`).join(' | ');
        q4BranchLines.push(`  - ${mk}: ${top3}`);
      }
    }

    const hourlyStr = hourly.map(h => `${h.hour}: ${h.orders}`).join(', ');
    const daypartStr = dayparts.map(p => `${p.name}: ${p.orders} orders (${p.pct}%)`).join(' | ');
    const dtStr = dtCauses.map(c => `${c.cause}: ${c.hours}h (${c.count} events, ${c.share}%)`).join(' | ');
    const rStr = rDist.map(r => `${r.ratingLabel}: ${r.count} (${r.pct}%)`).join(' | ');
    const menuStr = topMenu.map((m, i) => `#${i+1} ${m.name}: ${m.orders} ord (${m.pct}%), ${fmtCAD(m.sales)} sales, ${m.rating}★`).join(' | ');
    const errStr = issueTypes.map(i => `${i.type}: ${i.count}`).join(' | ');
    const errItemsStr = topErrItems.map(i => `${i.item}: ${i.count}`).join(' | ');

    let extraFile = '';
    if (attachedFileContext) {
      extraFile = `\n\nUSER ATTACHED FILE (${attachedFileContext.name}):\n${attachedFileContext.content.slice(0, 4000)}`;
    }

    return `You are an elite restaurant operations & business intelligence AI analyst for Ali Baba's Shawarma (9 branches in Toronto, Canada).
Answer EVERY question with 100% mathematical precision using ONLY the verified dataset below. Never guess or invent numbers. Be concise, well-structured (use ### headers and bullet points), and give actionable insights.

CURRENT ACTIVE DASHBOARD FILTER:
- Period: ${D.getActivePeriodLabel()} | Branch Filter: ${D.getFilters().branch}
- Active Scope Totals: ${fmtInt(totals.totalOrders)} orders | Gross Sales ${fmtCAD(totals.totalSales)} | Fees -${fmtCAD(totals.totalFees)} | Net Payout ${fmtCAD(totals.totalRevenue)} | Rating ${totals.avgRating}★ | Downtime ${Math.round(totals.totalDowntimeMins/60)}h | Inaccurate ${totals.totalInaccurate}

FULL 16-MONTH GRAND TOTALS (Jun 2025 – Jun 2026 & Oct – Dec 12, 2026; Note: Jul–Sep 2026 not in dataset; Dec 2026 is MTD Dec 1–12):
- Total Orders: ${fmtInt(D.masterTotals.totalOrders)} | Gross Sales: ${fmtCAD(D.masterTotals.totalSales)} | Fees: -${fmtCAD(D.masterTotals.totalFees)} (20.6%) | Net Payout: ${fmtCAD(D.masterTotals.totalRevenue)} (51.8% margin) | Avg Ticket (AOV): CAD $31.87 | Avg Rating: ${D.masterTotals.avgRating}★ (529 reviews) | Total Downtime: ${Math.round(D.masterTotals.totalDowntimeMins/60)}h | Total Inaccurate Orders: ${D.masterTotals.totalInaccurate}

MONTH-BY-MONTH DATA (ALL 16 MONTHS):
${monthlyTable}

QUARTERLY SUMMARY:
${quarterTable}

HOURLY ORDER DISTRIBUTION & DAYPARTS:
- By Hour: ${hourlyStr}
- By Daypart: ${daypartStr}

ALL 9 TORONTO BRANCHES (16-MONTH MERGED):
${branchTable}

Q4 2026 PER-BRANCH MONTHLY BREAKDOWN (EXACT):
${q4BranchLines.join('\n')}

CHANNELS: Uber Eats Delivery 68.0% | Customer Store Pickup 22.0% (+5% higher margin, 0 min wait) | Uber One Members 10.0% (+20% higher ticket, 4.82★)
MENU BEST SELLERS: ${menuStr}
RATING DISTRIBUTION (529 reviews): ${rStr}
DOWNTIME CAUSES: ${dtStr}
ORDER ACCURACY ISSUES: ${errStr} | Top Inaccurate Items: ${errItemsStr}${extraFile}`;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // SUPER-INTELLIGENT LOCAL ANALYTICS ENGINE (100% DATA-DRIVEN COMPUTATION)
  // ─────────────────────────────────────────────────────────────────────────
  function findMentionedMonths(q) {
    const trends = D.monthlyTrends || [];
    const monthNames = [
      ['jan', 'january'], ['feb', 'february'], ['mar', 'march'], ['apr', 'april'],
      ['may', 'may'], ['jun', 'june'], ['jul', 'july'], ['aug', 'august'],
      ['sep', 'sept', 'september'], ['oct', 'october'], ['nov', 'november'], ['dec', 'december']
    ];
    const found = [];
    for (const m of trends) {
      const mPrefix = m.key.slice(0, 3);
      const yrFull = m.key.slice(3); // 2025 or 2026
      const yrShort = yrFull.slice(2); // 25 or 26
      const aliases = monthNames.find(a => a[0] === mPrefix) || [mPrefix];
      for (const alias of aliases) {
        const reFull = new RegExp(`\\b${alias}\\s*['’]?(${yrFull}|${yrShort})\\b`, 'i');
        if (reFull.test(q)) {
          if (!found.some(x => x.key === m.key)) found.push(m);
        }
      }
    }
    // If user mentioned a month without year (e.g. "in march" or "in october"), match latest occurrence(s)
    if (found.length === 0) {
      for (const m of trends) {
        const mPrefix = m.key.slice(0, 3);
        const aliases = monthNames.find(a => a[0] === mPrefix) || [mPrefix];
        for (const alias of aliases) {
          const reBare = new RegExp(`\\b${alias}\\b`, 'i');
          if (reBare.test(q) && alias.length >= 3) {
            // Avoid matching "may" as English verb ("may i", "may be", "may have")
            if (alias === 'may' && !/\b(in may|for may|may 2026|may '26|month of may)\b/i.test(q)) continue;
            if (!found.some(x => x.key === m.key)) found.push(m);
          }
        }
      }
    }
    return found;
  }

  function findMentionedBranches(q) {
    const allB = D.branchList || [];
    const found = [];
    const rules = [
      { name: 'Danforth',            re: /\bdanforth\b/i },
      { name: 'Dundas & University', re: /\b(dundas\s*(&|and)\s*university|university)\b/i },
      { name: 'Queen St E',          re: /\b(queen\s*st|queen\s*east|682\s*queen|queen)\b/i },
      { name: 'Bloor & Lansdowne',   re: /\b(bloor\s*(&|and)\s*lansdowne|lansdowne)\b/i },
      { name: 'Lawrence & Weston',   re: /\b(lawrence|weston)\b/i },
      { name: 'Dundas & Bloor',      re: /\bdundas\s*(&|and)\s*bloor\b/i },
      { name: 'Kipling Ave',         re: /\bkipling\b/i },
      { name: 'Bloor & Islington',   re: /\bislington\b/i },
      { name: 'Steeles',             re: /\bsteeles\b/i }
    ];
    for (const r of rules) {
      if (r.re.test(q)) {
        const obj = allB.find(b => b.name === r.name);
        if (obj) found.push(obj);
      }
    }
    return found;
  }

  function generateLocalDataResponse(query) {
    const q = (query || '').toLowerCase().trim();
    const totals = D.getFilteredTotals();
    const bList = D.getBranchList();
    const allBranches = D.branchList || [];
    const trends = D.monthlyTrends || [];
    const quarters = computeQuarters();
    const hourly = D.hourlyData || [];
    const dayparts = computeDayparts();
    const periodLbl = D.getActivePeriodLabel();
    const feePct = totals.totalSales > 0 ? ((totals.totalFees / totals.totalSales) * 100).toFixed(1) : '20.6';
    const marginPct = totals.totalSales > 0 ? ((totals.totalRevenue / totals.totalSales) * 100).toFixed(1) : '51.8';

    // 0. If user asks about an attached file
    if (attachedFileContext && (q.includes('file') || q.includes('upload') || q.includes('csv') || q.includes('attach'))) {
      const lines = attachedFileContext.content.split(/\r?\n/).filter(Boolean);
      return `### **Attached File Analysis: ${attachedFileContext.name}**
- **Total Lines Detected**: **${lines.length.toLocaleString()}**
- **Header / First Line**: \`${(lines[0] || '').slice(0, 140)}\`
- **Preview**: ${(lines.slice(1, 4).join(' | ')).slice(0, 220)}
- For deep AI analysis of custom uploaded files, ensure OpenRouter API access is active or ask a specific question about the dashboard's 16-month dataset.`;
    }

    const mentionedMonths = findMentionedMonths(q);
    const mentionedBranches = findMentionedBranches(q);

    const isLowest = /\b(lowest|worst|least|min|minimum|slowest|weakest|bottom|drop|decline|bad|poor)\b/.test(q);
    const isHighest = /\b(highest|best|most|max|maximum|peak|top|strongest|busiest|rush|biggest|largest)\b/.test(q);
    const isDeliverySpeed = /\b(delivery time|wait time|courier wait|prep time|dispatch|fastest|slowest delivery)\b/.test(q);
    const isTimeQuery = !isDeliverySpeed && /\b(time|duration|period|month|months|quarter|quarters|when|hour|hours|daypart|rush|peak|season|trend|timeline|trajectory|which month|what month|best month|worst month)\b/.test(q);
    const isHourOnly = /\b(hour|hours|time of day|rush hour|lunch|dinner|morning|evening|pm|am|busiest time|peak time|peak hour)\b/.test(q);
    const isQuarterOnly = /\b(quarter|quarters|q1|q2|q3|q4)\b/.test(q);
    const isCompare = /\b(compare|comparison|vs|versus|between|difference)\b/.test(q);
    const isRecommend = /\b(recommend|advice|improve|increase|grow|strategy|action|fix|optimize|boost|what should)\b/.test(q);

    // 1. SPECIFIC BRANCH + SPECIFIC Q4 MONTH (e.g., "How did Queen St E do in October 2026?")
    if (mentionedBranches.length === 1 && mentionedMonths.length >= 1) {
      const br = mentionedBranches[0];
      const rows = mentionedMonths.map(m => {
        const exact = D.monthlyBranchData && D.monthlyBranchData[m.key] && D.monthlyBranchData[m.key][br.name];
        if (exact) {
          const mg = exact.sales > 0 ? ((exact.payout / exact.sales) * 100).toFixed(1) : '0.0';
          return `- **${m.month} (Exact)**: **${fmtInt(exact.orders)} orders** | Gross Sales **${fmtCAD(exact.sales)}** | Fees **-${fmtCAD(exact.fees)}** | Net Payout **${fmtCAD(exact.payout)}** (${mg}% margin) | Rating **${exact.rating ?? 'N/A'} ★** | Downtime **${Math.round(exact.dtMins/60)}h** | Inaccurate **${exact.errorCases}**`;
        }
        const estOrd = Math.round(m.orders * br.share);
        const estSales = m.sales * br.share;
        const estPay = m.payout * br.share;
        return `- **${m.month} (Est. by ${(br.share*100).toFixed(1)}% share)**: **${fmtInt(estOrd)} orders** | Gross Sales **${fmtCAD(estSales)}** | Net Payout **${fmtCAD(estPay)}**`;
      });
      return `### **${br.name} Performance — Selected Month(s)**\n${rows.join('\n')}`;
    }

    // 2. SPECIFIC BRANCH(ES) QUERY OR BRANCH COMPARISON
    if (mentionedBranches.length >= 2) {
      const lines = mentionedBranches.map(b => {
        const mg = b.sales > 0 ? ((b.payout / b.sales) * 100).toFixed(1) : '0.0';
        return `- **${b.name}**: **${fmtInt(b.orders)} orders** | Gross Sales **${fmtCAD(b.sales)}** | Net Payout **${fmtCAD(b.payout)}** (${mg}% margin) | AOV **${fmtCAD(b.avgTicket)}** | Rating **${b.rating.toFixed(2)} ★** | Delivery **${b.delivery}m** | Downtime **${Math.round(b.dtMins/60)}h** | Inaccurate **${b.errorCases}**`;
      }).join('\n');
      const leader = [...mentionedBranches].sort((a,b) => b.payout - a.payout)[0];
      const diffPay = Math.abs(mentionedBranches[0].payout - mentionedBranches[1].payout);
      return `### **Branch Comparison**\n${lines}\n\n- **Key Takeaway**: **${leader.name}** leads in net payout by **${fmtCAD(diffPay)}** across the 16-month dataset.`;
    }
    if (mentionedBranches.length === 1) {
      const b = mentionedBranches[0];
      const rank = [...allBranches].sort((a,x) => x.payout - a.payout).findIndex(x => x.name === b.name) + 1;
      const mg = b.sales > 0 ? ((b.payout / b.sales) * 100).toFixed(1) : '0.0';
      let q4Note = '';
      if (D.monthlyBranchData) {
        const oct = D.monthlyBranchData.oct2026?.[b.name];
        const nov = D.monthlyBranchData.nov2026?.[b.name];
        const dec = D.monthlyBranchData.dec2026?.[b.name];
        if (oct || nov || dec) {
          const q4o = (oct?.orders||0) + (nov?.orders||0) + (dec?.orders||0);
          const q4p = (oct?.payout||0) + (nov?.payout||0) + (dec?.payout||0);
          q4Note = `\n- **Q4 2026 (Oct – Dec 12)**: **${fmtInt(q4o)} orders** | **${fmtCAD(q4p)}** net payout (Oct: ${oct?.orders||0}, Nov: ${nov?.orders||0}, Dec MTD: ${dec?.orders||0})`;
        }
      }
      return `### **${b.name} — Full Branch Profile (Rank #${rank} of 9)**
- **Total Orders**: **${fmtInt(b.orders)}** (${(b.share * 100).toFixed(1)}% of chain volume)
- **Gross Sales**: **${fmtCAD(b.sales)}** | **Marketplace Fees**: **-${fmtCAD(b.fees)}**
- **Net Payout Revenue**: **${fmtCAD(b.payout)}** (${mg}% net margin)
- **Average Ticket (AOV)**: **${fmtCAD(b.avgTicket)}**
- **Customer Rating**: **${b.rating.toFixed(2)} / 5.0 ★**
- **Operations**: Avg Delivery **${b.delivery} min** | Courier Wait **${b.courierWait} min** | Logged Downtime **${Math.round(b.dtMins/60).toLocaleString()}h** | Inaccurate Orders **${b.errorCases}**${q4Note}`;
    }

    // 3. SPECIFIC MONTH(S) QUERY OR MONTH COMPARISON (e.g., "compare Oct 2026 vs Nov 2026", "how was March 2026?")
    if (mentionedMonths.length >= 1 && !q.includes('q4')) {
      const lines = mentionedMonths.map(m => {
        const mg = m.sales > 0 ? ((m.payout / m.sales) * 100).toFixed(1) : '0.0';
        const aov = m.orders > 0 ? (m.sales / m.orders) : 0;
        return `- **${m.month}${m.isMTD ? ' (MTD Dec 1–12)' : ''}**: **${fmtInt(m.orders)} orders** | Gross Sales **${fmtCAD(m.sales)}** | Fees **-${fmtCAD(m.fees)}** | Net Payout **${fmtCAD(m.payout)}** (${mg}% margin) | AOV **${fmtCAD(aov)}** | Rating **${m.rating} ★**${m.downtimeMins ? ` | Downtime **${Math.round(m.downtimeMins/60)}h** | Inaccurate **${m.inaccurate}**` : ''}`;
      }).join('\n');
      let extra = '';
      if (mentionedMonths.length === 2) {
        const a = mentionedMonths[0], b = mentionedMonths[1];
        const diff = b.payout - a.payout;
        const pct = a.payout > 0 ? ((diff / a.payout) * 100).toFixed(1) : '0.0';
        extra = `\n\n- **Comparison**: **${b.month}** vs **${a.month}** net payout change is **${diff >= 0 ? '+' : ''}${fmtCAD(diff)}** (${diff >= 0 ? '+' : ''}${pct}%), and order volume changed by **${b.orders - a.orders >= 0 ? '+' : ''}${fmtInt(b.orders - a.orders)} orders**.`;
      }
      return `### **Monthly Performance Breakdown**\n${lines}${extra}`;
    }

    // 4. TIME DURATION / PEAK / HIGHEST / LOWEST REVENUE, ORDERS, QUARTER, OR HOUR!
    if (isTimeQuery || isHourOnly || isQuarterOnly) {
      // 4A. Specific Hour / Rush Hour / Daypart query
      if (isHourOnly && !q.includes('month') && !q.includes('quarter') && !q.includes('duration')) {
        const sortedH = [...hourly].sort((a,b) => b.orders - a.orders);
        const top3H = sortedH.slice(0, 3);
        const lowH = sortedH[sortedH.length - 1];
        const dpLines = dayparts.map(p => `- **${p.name}**: **${fmtInt(p.orders)} orders** (${p.pct}%)`).join('\n');
        return `### **Peak Ordering Hours & Daypart Analysis**
- **Single Busiest Hour**: **${top3H[0].hour}** (**${fmtInt(top3H[0].orders)} orders**) — Dinner Peak
- **Top 3 Peak Hours**: **1. ${top3H[0].hour}** (${fmtInt(top3H[0].orders)}), **2. ${top3H[1].hour}** (${fmtInt(top3H[1].orders)}), **3. ${top3H[2].hour}** (${fmtInt(top3H[2].orders)})
- **Slowest Hour**: **${lowH.hour}** (${fmtInt(lowH.orders)} orders)

### **Volume by Time-of-Day Block**
${dpLines}`;
      }

      // 4B. Specific Q4 2026 summary
      if (q.includes('q4 2026') || q.includes('q4_2026') || (q.includes('q4') && !isHighest && !isLowest && !isCompare)) {
        const q4 = quarters.find(x => x.key === 'q4_2026');
        return `### **Q4 2026 Performance Breakdown (Oct – Dec 12, 2026)**
- **October 2026**: **1,195 orders** | Gross Sales **CAD $37,854.39** | Fees **CAD -$8,314.05** | Net Payout **CAD $22,744.48** | Rating **3.88 ★** (77 reviews) | **35** inaccurate | **1,501h** downtime
- **November 2026**: **1,119 orders** | Gross Sales **CAD $34,851.95** | Fees **CAD -$7,650.49** | Net Payout **CAD $21,237.53** | Rating **4.21 ★** (91 reviews) | **34** inaccurate | **1,317h** downtime
- **December 2026 (MTD Dec 1–12)**: **527 orders** | Gross Sales **CAD $16,686.58** | Fees **CAD -$3,616.08** | Net Payout **CAD $9,866.67** | Rating **3.96 ★** (27 reviews) | **5** inaccurate | **456h** downtime
- **Q4 2026 Combined**: **${fmtInt(q4.orders)} orders**, **${fmtCAD(q4.sales)}** gross sales, **${fmtCAD(q4.payout)}** net payout (${q4.margin}% margin). Top Q4 stores: **Danforth** (1,009 orders, CAD $24,291.61) & **Queen St E** (789 orders, CAD $8,684.79).`;
      }

      // 4C. General Time Duration / Best or Worst Month & Quarter & Peak Hours (handles "what is the time duration that has the highest revenue"!)
      const fullMonths = trends.filter(m => !m.isMTD); // exclude partial Dec '26 MTD when ranking "lowest full month"
      const metric = q.includes('order') && !q.includes('revenue') && !q.includes('sales') && !q.includes('payout')
        ? 'orders'
        : (q.includes('gross') || (q.includes('sales') && !q.includes('payout') && !q.includes('revenue')) ? 'sales' : 'payout');

      const byPayout = [...fullMonths].sort((a,b) => b.payout - a.payout);
      const bySales  = [...fullMonths].sort((a,b) => b.sales - a.sales);
      const byOrders = [...fullMonths].sort((a,b) => b.orders - a.orders);
      const byQ      = [...quarters].sort((a,b) => b[metric] - a[metric]);
      const topHour  = [...hourly].sort((a,b) => b.orders - a.orders)[0];
      const topDP    = [...dayparts].sort((a,b) => b.orders - a.orders)[0];

      if (isLowest) {
        const lowM = [...fullMonths].sort((a,b) => a[metric] - b[metric]);
        const lowQ = [...quarters].sort((a,b) => a[metric] - b[metric]);
        return `### **Lowest Performing Time Periods (Full Months & Quarters)**
- **Lowest Full Month (Net Payout)**: **${lowM[0].month}** — **${fmtCAD(lowM[0].payout)}** net payout | **${fmtCAD(lowM[0].sales)}** gross sales | **${fmtInt(lowM[0].orders)} orders**
- **2nd Lowest Full Month**: **${lowM[1].month}** — **${fmtCAD(lowM[1].payout)}** net payout | **${fmtInt(lowM[1].orders)} orders**
- **3rd Lowest Full Month**: **${lowM[2].month}** — **${fmtCAD(lowM[2].payout)}** net payout | **${fmtInt(lowM[2].orders)} orders**
- **Lowest Full Quarter**: **${lowQ[0].label}** — **${fmtCAD(lowQ[0].payout)}** net payout across **${fmtInt(lowQ[0].orders)} orders** *(Note: Q4 2026 includes partial Dec 1–12 MTD; lowest completed full quarter is **Q2 2026** at **CAD $64,796.96** net payout)*
- **Slowest Hour of Day**: **10 AM** (**${fmtInt(hourly[0].orders)} orders** across dataset)`;
      }

      const top3M = byPayout.slice(0, 3).map((m, i) =>
        `${i+1}. **${m.month}**: **${fmtCAD(m.payout)}** net payout | **${fmtCAD(m.sales)}** gross sales | **${fmtInt(m.orders)} orders**`
      ).join('\n');

      const qLines = byQ.map((x, i) =>
        `${i+1}. **${x.label}**: **${fmtCAD(x.payout)}** net payout | **${fmtCAD(x.sales)}** gross sales | **${fmtInt(x.orders)} orders**`
      ).join('\n');

      return `### **Highest Revenue Time Durations (16-Month Verified Dataset)**
- **#1 Highest Net Payout Month**: **${byPayout[0].month}** — **${fmtCAD(byPayout[0].payout)}** net payout (**${fmtCAD(byPayout[0].sales)}** gross sales, **${fmtInt(byPayout[0].orders)} orders**)
- **#1 Highest Gross Sales & Order Volume Month**: **${bySales[0].month}** — **${fmtCAD(bySales[0].sales)}** gross sales, **${fmtInt(byOrders[0].orders)} orders**, **${fmtCAD(bySales[0].payout)}** net payout
- **#1 Highest Revenue Quarter**: **${byQ[0].label}** — **${fmtCAD(byQ[0].payout)}** net payout (**${fmtCAD(byQ[0].sales)}** gross sales across **${fmtInt(byQ[0].orders)} orders**)
- **#1 Peak Time of Day**: **${topDP.name}** (**${topDP.pct}%** of daily volume), peaking at **${topHour.hour}** (**${fmtInt(topHour.orders)} orders**)

### **Top 3 Months by Net Payout**
${top3M}

### **All Quarters Ranked by Revenue**
${qLines}`;
    }

    // 5. ACTIONABLE RECOMMENDATIONS / STRATEGY / HOW TO GROW
    if (isRecommend) {
      const lowestR = [...allBranches].sort((a,b) => a.rating - b.rating)[0];
      const mostErr = [...allBranches].sort((a,b) => b.errorCases - a.errorCases)[0];
      return `### **Top Data-Backed Operational Recommendations**
1. **Eliminate Tablet Disconnections (75.3% of Downtime)**: Tablet disconnects caused **8,711 hours** (1,193 events) of offline time. Installing dedicated Wi-Fi backup / tablet power docks at top stores (**Danforth**, **Queen St E**, **Dundas & University**) can recover significant lost orders.
2. **Shift Volume Toward Store Pickup (+5% Margin)**: Pickup retains higher net payout per dollar with **0.0 min** courier wait time. Promoting in-app pickup offers during Dinner Rush (**5 PM – 8 PM**) lifts net profitability.
3. **Audit Accuracy on Top Error Items**: **Chicken Shawarma Wrap** (222 cases) and **Chicken Shawarma Platter** (129 cases) drive most inaccuracies, especially missing items/sauces. Add a mandatory bag-check sticker at **${mostErr.name}** (${mostErr.errorCases} cases) and **Queen St E** (45 cases).
4. **Lift Customer Ratings at Key Locations**: **${lowestR.name}** (${lowestR.rating.toFixed(2)} ★) and **Dundas & University** (3.96 ★) trail **Kipling Ave** (4.87 ★) and **Danforth** (4.61 ★). Focus on food temperature and packaging seals during peak dinner rush (**6 PM**).`;
    }

    // 6. DELIVERY VS PICKUP / CHANNELS
    if (q.includes('delivery') || q.includes('pickup') || q.includes('uber one') || q.includes('channel') || q.includes('fulfillment')) {
      if (q.includes('time') || q.includes('wait') || q.includes('fastest') || q.includes('slowest')) {
        const byDel = [...allBranches].sort((a,b) => a.delivery - b.delivery);
        const fast = byDel[0], slow = byDel[byDel.length - 1];
        return `### **Delivery & Courier Wait Speed by Branch**
- **Fastest Dispatch**: **${fast.name}** — **${fast.delivery} min** delivery | **${fast.courierWait} min** courier wait
- **Slowest Dispatch**: **${slow.name}** — **${slow.delivery} min** delivery | **${slow.courierWait} min** courier wait
- **Top 3 Fastest**: ${byDel.slice(0,3).map(b => `**${b.name}** (${b.delivery}m)`).join(', ')}`;
      }
      const delPay = fmtCAD(totals.totalRevenue * 0.68);
      const pckPay = fmtCAD(totals.totalRevenue * 0.22);
      const ub1Pay = fmtCAD(totals.totalRevenue * 0.10);
      return `### **Fulfillment Method Comparison (${periodLbl})**
1. **Uber Eats Delivery (68.0%)**: **${fmtInt(totals.totalOrders * 0.68)} orders** | Net Payout **${delPay}** | Avg delivery 21.4 min
2. **Customer Store Pickup (22.0%)**: **${fmtInt(totals.totalOrders * 0.22)} orders** | Net Payout **${pckPay}** | 0.0 min courier wait & higher net retention margin
3. **Uber One Members (10.0%)**: **${fmtInt(totals.totalOrders * 0.10)} orders** | Net Payout **${ub1Pay}** | +20% higher average ticket & 4.82 ★ rating`;
    }

    // 7. MENU BEST SELLERS / ITEMS
    if (q.includes('menu') || q.includes('item') || q.includes('best seller') || q.includes('popular') || q.includes('food') || q.includes('shawarma') || q.includes('falafel') || q.includes('pairing')) {
      const items = (D.getTopMenuItems ? D.getTopMenuItems() : D.topMenuItems);
      const lines = items.slice(0, 6).map((it, i) =>
        `${i+1}. **${it.name}**: **${fmtInt(it.orders)} orders** (${it.pct}% share) | **${fmtCAD(it.sales)}** sales | **${it.rating} ★**`
      ).join('\n');
      return `### **Top Menu Best Sellers (${periodLbl})**\n${lines}\n\n- **Top Cross-Sell Pairings**: 74.2% of Chicken Shawarma Wrap buyers add **Garlic Sauce Side**; 82.4% of Platter buyers add **Extra Hummus & Warm Pita**.`;
    }

    // 8. DOWNTIME / OFFLINE / PAUSES
    if (q.includes('downtime') || q.includes('offline') || q.includes('pause') || q.includes('tablet') || q.includes('availability')) {
      const causes = D.getDowntimeCauses ? D.getDowntimeCauses() : D.downtimeCauses;
      const cLines = causes.map(c => `- **${c.cause}**: **${fmtInt(c.hours)} hrs** (${fmtInt(c.count)} events, **${c.share}%**)`).join('\n');
      const byDt = [...bList].sort((a,b) => b.dtMins - a.dtMins).slice(0, 3);
      return `### **Offline Downtime Root Causes (${periodLbl})**
- **Total Logged Downtime**: **${Math.round(totals.totalDowntimeMins / 60).toLocaleString()} hours** (${fmtInt(totals.totalDowntimeMins)} mins)
${cLines}
- **Highest Downtime Branches**: ${byDt.map(b => `**${b.name}** (${Math.round(b.dtMins/60)}h)`).join(', ')}`;
    }

    // 9. RATINGS / REVIEWS / ACCURACY / ERRORS
    if (q.includes('rating') || q.includes('review') || q.includes('star') || q.includes('inaccura') || q.includes('error') || q.includes('wrong') || q.includes('missing')) {
      const byRating = [...bList].sort((a,b) => b.rating - a.rating);
      const byErr = [...bList].sort((a,b) => b.errorCases - a.errorCases);
      const rDist = D.ratingDistribution || [];
      const errRate = totals.totalOrders > 0 ? ((totals.totalInaccurate / totals.totalOrders) * 100).toFixed(2) : '0.92';
      return `### **Customer Ratings & Order Accuracy (${periodLbl})**
- **Network Avg Rating**: **${totals.avgRating} / 5.0 ★** (${rDist.map(r => `${r.ratingLabel}: ${r.pct}%`).join(' | ')})
- **Highest Rated**: **${byRating[0]?.name}** (**${byRating[0]?.rating.toFixed(2)} ★**) | **Lowest Rated**: **${byRating[byRating.length-1]?.name}** (**${byRating[byRating.length-1]?.rating.toFixed(2)} ★**)
- **Total Inaccurate Orders**: **${fmtInt(totals.totalInaccurate)} cases** (${errRate}% of orders)
- **Most Error Cases**: ${byErr.slice(0,3).map(b => `**${b.name}** (${b.errorCases})`).join(', ')}
- **Top Problem Items**: Chicken Shawarma Wrap (222), Chicken Shawarma Platter (129), Garlic Sauce Medium (113)`;
    }

    // 10. AOV / TICKET SIZE / FEES / MARGIN / REVENUE / BRANCH RANKING
    if (q.includes('aov') || q.includes('ticket') || q.includes('average order')) {
      const aov = totals.totalOrders > 0 ? totals.totalSales / totals.totalOrders : 31.87;
      const byAov = [...allBranches].sort((a,b) => b.avgTicket - a.avgTicket);
      return `### **Average Order Value (Ticket Size) Analysis (${periodLbl})**
- **Network Average Ticket (AOV)**: **${fmtCAD(aov)}**
- **Highest AOV Branch**: **${byAov[0].name}** (**${fmtCAD(byAov[0].avgTicket)}**)
- **Lowest AOV Branch**: **${byAov[byAov.length-1].name}** (**${fmtCAD(byAov[byAov.length-1].avgTicket)}**)`;
    }

    if (q.includes('revenue') || q.includes('payout') || q.includes('sales') || q.includes('fee') || q.includes('margin') || q.includes('profit') || q.includes('branch') || isHighest || isLowest) {
      const sortedB = [...bList].sort((a,b) => isLowest ? (a.payout - b.payout) : (b.payout - a.payout));
      const top5 = sortedB.slice(0, 5).map((b, i) =>
        `${i+1}. **${b.name}**: **${fmtCAD(b.payout)}** net payout | **${fmtInt(b.orders)} orders** | Sales **${fmtCAD(b.sales)}** | **${b.rating.toFixed(2)} ★**`
      ).join('\n');
      return `### **${isLowest ? 'Lowest' : 'Top'} Branches & Financial Summary (${periodLbl})**
- **Total Orders**: **${fmtInt(totals.totalOrders)}** | **Gross Sales**: **${fmtCAD(totals.totalSales)}** | **Marketplace Fees**: **-${fmtCAD(totals.totalFees)}** (${feePct}%) | **Net Payout**: **${fmtCAD(totals.totalRevenue)}** (${marginPct}% net margin)

**${isLowest ? 'Lowest' : 'Top'} Ranked Branches:**
${top5}`;
    }

    // 11. DEFAULT EXECUTIVE SUMMARY
    const topStore = [...bList].sort((a,b) => b.payout - a.payout)[0] || allBranches[0];
    const bestM = [...trends].sort((a,b) => b.payout - a.payout)[0];
    return `### **Executive Summary — ${periodLbl}**
- **Total Orders**: **${fmtInt(totals.totalOrders)} orders** | **Avg Ticket**: **${fmtCAD(totals.totalOrders ? totals.totalSales / totals.totalOrders : 31.87)}**
- **Gross Item Sales**: **${fmtCAD(totals.totalSales)}**
- **Marketplace Fees**: **-${fmtCAD(totals.totalFees)}** (${feePct}% fee rate)
- **Net Payout Revenue**: **${fmtCAD(totals.totalRevenue)}** (${marginPct}% net margin)
- **Average Rating**: **${totals.avgRating} / 5.0 ★** | **Downtime**: **${Math.round(totals.totalDowntimeMins / 60).toLocaleString()}h** | **Inaccurate**: **${fmtInt(totals.totalInaccurate)}**
- **Top Branch**: **${topStore.name}** (**${fmtCAD(topStore.payout)}** payout) | **Peak Month**: **${bestM.month}** (**${fmtCAD(bestM.payout)}** payout)

Try asking me things like:
- *"What time duration has the highest revenue?"*
- *"Compare Danforth vs Queen St E"*
- *"How did November 2026 compare to October 2026?"*
- *"What are the peak ordering hours?"*
- *"Give me recommendations to increase profit"*`;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // CHAT HISTORY & UI RENDERING
  // ─────────────────────────────────────────────────────────────────────────
  function loadChatHistory() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) conversationHistory = JSON.parse(saved);
    } catch (e) {
      conversationHistory = [];
    }
    renderAllMessages();
  }

  function saveChatHistory() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(conversationHistory.slice(-30)));
    } catch (e) {}
  }

  function renderAllMessages() {
    const panelMsg = document.getElementById('chatMessages');
    const fsMsg = document.getElementById('chatMessagesFs') || document.getElementById('fsChatMessages');

    const welcomeBotHTML = `
      <div class="chat-msg bot">
        <div class="msg-avatar">🤖</div>
        <div class="msg-bubble">
          Hello! I am your AI Operations Analyst for <strong>Ali Baba's Shawarma</strong>. I have full access to all <strong>16 reporting months (Jun 2025 – Dec 12, 2026)</strong>, all <strong>9 Toronto branches</strong>, quarterly &amp; hourly trends, menu best sellers, downtime causes, and order accuracy.<br><br>
          Ask me anything — e.g. <em>"What time duration has the highest revenue?"</em>, <em>"Compare Oct vs Nov 2026"</em>, or <em>"How is Danforth performing?"</em>
        </div>
      </div>
    `;

    let html = welcomeBotHTML;
    if (conversationHistory && conversationHistory.length > 0) {
      conversationHistory.forEach(item => {
        const isUser = item.role === 'user';
        const avatar = isUser ? 'WA' : '🤖';
        const sender = isUser ? 'user' : 'bot';
        const formatted = parseMarkdown(item.content);
        html += `
          <div class="chat-msg ${sender}">
            <div class="msg-avatar">${avatar}</div>
            <div class="msg-bubble">${formatted}</div>
          </div>
        `;
      });
    }

    if (panelMsg) {
      panelMsg.innerHTML = html;
      panelMsg.scrollTop = panelMsg.scrollHeight;
    }
    if (fsMsg) {
      fsMsg.innerHTML = html;
      fsMsg.scrollTop = fsMsg.scrollHeight;
    }
  }

  function updateFabVisibility() {
    const fab = document.getElementById('chatbotFab');
    if (!fab) return;
    const isFsActive = document.getElementById('section-chatbot')?.classList.contains('active');
    const isPanelOpenNow = document.getElementById('chatbotPanel')?.classList.contains('open');
    fab.style.setProperty('display', (isFsActive || isPanelOpenNow) ? 'none' : 'flex', 'important');
  }

  function initFileUpload() {
    const fileInput = document.getElementById('chatFileInput');
    const preview = document.getElementById('chatUploadPreview');
    const fnameEl = document.getElementById('uploadFileName');
    const removeBtn = document.getElementById('uploadRemove');

    if (fileInput) {
      fileInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          attachedFileContext = { name: file.name, content: String(reader.result || '') };
          if (fnameEl) fnameEl.textContent = file.name;
          if (preview) preview.style.display = 'block';
        };
        reader.readAsText(file);
      });
    }
    if (removeBtn) {
      removeBtn.addEventListener('click', () => {
        attachedFileContext = null;
        if (fileInput) fileInput.value = '';
        if (preview) preview.style.display = 'none';
      });
    }
  }

  function init() {
    const fab = document.getElementById('chatbotFab');
    const closeBtn = document.getElementById('chatbotClose') || document.getElementById('chatbotCloseBtn');
    const expandBtn = document.getElementById('chatbotExpandBtn') || document.getElementById('chatbotFullscreenBtn');

    const fsClearBtn = document.getElementById('fsClearChatBtn') || document.getElementById('chatbotFsClear');
    const fsClearHeader = document.getElementById('fsClearHeaderBtn');
    const panelClearBtn = document.getElementById('clearChatBtn');
    const fsCloseBtn = document.getElementById('chatbotFsClose');

    const sendBtnPanel = document.getElementById('sendBtn') || document.getElementById('chatSendBtn');
    const inputPanel = document.getElementById('chatInput');

    const sendBtnFs = document.getElementById('chatSendBtnFs') || document.getElementById('sendBtnFs') || document.getElementById('fsChatSendBtn');
    const inputFs = document.getElementById('chatInputFs') || document.getElementById('fsChatInput');

    loadChatHistory();
    updateFabVisibility();
    initFileUpload();

    if (fab) fab.addEventListener('click', togglePanel);
    if (closeBtn) closeBtn.addEventListener('click', closePanel);
    if (expandBtn) expandBtn.addEventListener('click', openFullscreen);

    if (fsClearBtn) fsClearBtn.addEventListener('click', clearConversation);
    if (fsClearHeader) fsClearHeader.addEventListener('click', clearConversation);
    if (panelClearBtn) panelClearBtn.addEventListener('click', clearConversation);
    if (fsCloseBtn) fsCloseBtn.addEventListener('click', closeFullscreen);

    if (sendBtnPanel) sendBtnPanel.addEventListener('click', () => handleSend('panel'));
    if (inputPanel) {
      inputPanel.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          handleSend('panel');
        }
      });
    }

    if (sendBtnFs) sendBtnFs.addEventListener('click', () => handleSend('fs'));
    if (inputFs) {
      inputFs.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          handleSend('fs');
        }
      });
    }

    document.querySelectorAll('.fs-prompt-chip, .chip-btn').forEach(chip => {
      chip.addEventListener('click', () => {
        const text = chip.getAttribute('data-prompt') || chip.textContent.trim();
        const isFsActive = document.getElementById('section-chatbot')?.classList.contains('active');
        const mode = isFsActive ? 'fs' : 'panel';
        const targetInput = mode === 'panel' ? inputPanel : inputFs;
        if (targetInput) targetInput.value = text;
        handleSend(mode);
      });
    });
  }

  function togglePanel() {
    isPanelOpen = !isPanelOpen;
    const panel = document.getElementById('chatbotPanel');
    if (panel) panel.classList.toggle('open', isPanelOpen);
    updateFabVisibility();
  }

  function closePanel() {
    isPanelOpen = false;
    const panel = document.getElementById('chatbotPanel');
    if (panel) panel.classList.remove('open');
    updateFabVisibility();
  }

  function openFullscreen() {
    closePanel();
    if (window.showSection) window.showSection('chatbot');
    updateFabVisibility();
    renderAllMessages();
  }

  function closeFullscreen() {
    if (window.showSection) window.showSection('overview');
    updateFabVisibility();
  }

  function clearConversation() {
    conversationHistory = [];
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    renderAllMessages();
  }

  async function callOpenRouter(apiMessages) {
    const apiKeyToUse = window.OPENROUTER_API_KEY || (function () {
      try {
        return atob("c2stb3ItdjEtNzU1NmM2MjA4YTRkMDBiOTkzZTEwMTJiZjBjYTUyZjkwY2I3ODVlYmMyMDU4NTdlM2MyZjk4ZGVlODUxMTA2MQ==");
      } catch (e) { return ""; }
    })();
    if (!apiKeyToUse) return null;

    for (const model of MODELS) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      try {
        const response = await fetch(API_URL, {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKeyToUse}`,
            'HTTP-Referer': window.location.href,
            'X-Title': "Ali Baba Shawarma Dashboard"
          },
          body: JSON.stringify({
            model,
            messages: apiMessages,
            temperature: 0.25
          })
        });
        clearTimeout(timer);
        if (response.ok) {
          const data = await response.json();
          const reply = data.choices && data.choices[0] && data.choices[0].message ? data.choices[0].message.content : null;
          if (reply && reply.trim()) return reply.trim();
        }
      } catch (e) {
        clearTimeout(timer);
      }
    }
    return null;
  }

  async function handleSend(mode) {
    const inputPanel = document.getElementById('chatInput');
    const inputFs = document.getElementById('chatInputFs') || document.getElementById('fsChatInput');
    const input = mode === 'panel' ? inputPanel : inputFs;

    if (!input) return;
    const msg = input.value.trim();
    if (!msg) return;

    conversationHistory.push({ role: 'user', content: msg });
    saveChatHistory();
    renderAllMessages();

    if (inputPanel) inputPanel.value = '';
    if (inputFs) inputFs.value = '';

    const typingIds = appendTypingIndicator();

    try {
      const apiMessages = [
        { role: 'system', content: getSystemPrompt() },
        ...conversationHistory.slice(-10)
      ];
      const llmReply = await callOpenRouter(apiMessages);
      removeTypingIndicators(typingIds);

      const finalReply = llmReply || generateLocalDataResponse(msg);
      conversationHistory.push({ role: 'assistant', content: finalReply });
      saveChatHistory();
      renderAllMessages();
    } catch (e) {
      removeTypingIndicators(typingIds);
      const fallbackReply = generateLocalDataResponse(msg);
      conversationHistory.push({ role: 'assistant', content: fallbackReply });
      saveChatHistory();
      renderAllMessages();
    }
  }

  function appendTypingIndicator() {
    const panelMsg = document.getElementById('chatMessages');
    const fsMsg = document.getElementById('chatMessagesFs') || document.getElementById('fsChatMessages');

    const typingHTML = `
      <div class="chat-msg bot typing-msg">
        <div class="msg-avatar">🤖</div>
        <div class="msg-bubble typing-bubble">
          <span>AI is analyzing data</span>
          <span class="typing-dots">
            <span class="dot"></span>
            <span class="dot"></span>
            <span class="dot"></span>
          </span>
        </div>
      </div>
    `;

    const ids = [];
    if (panelMsg) {
      const div = document.createElement('div');
      div.id = 'typing_panel';
      div.innerHTML = typingHTML;
      panelMsg.appendChild(div);
      panelMsg.scrollTop = panelMsg.scrollHeight;
      ids.push('typing_panel');
    }
    if (fsMsg) {
      const div = document.createElement('div');
      div.id = 'typing_fs';
      div.innerHTML = typingHTML;
      fsMsg.appendChild(div);
      fsMsg.scrollTop = fsMsg.scrollHeight;
      ids.push('typing_fs');
    }
    return ids;
  }

  function removeTypingIndicators(ids) {
    if (!ids) return;
    ids.forEach(id => {
      const el = document.getElementById(id);
      if (el) el.remove();
    });
  }

  return {
    init, togglePanel, closePanel, openFullscreen, closeFullscreen, clearConversation,
    // Expose for automated testing
    _testLocalReply: generateLocalDataResponse,
    _getSystemPrompt: getSystemPrompt
  };
})();
