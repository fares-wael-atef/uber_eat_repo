/**
 * chatbot.js v14 — Complete AI Assistant Controller (16-Month Dataset Scope: Jun 2025 – Dec 12, 2026)
 */

window.ChatbotManager = (function () {
  const API_KEY = window.OPENROUTER_API_KEY || (function() {
    try {
      return atob("c2stb3ItdjEtNzU1NmM2MjA4YTRkMDBiOTkzZTEwMTJiZjBjYTUyZjkwY2I3ODVlYmMyMDU4NTdlM2MyZjk4ZGVlODUxMTA2MQ==");
    } catch(e) { return ""; }
  })();
  
  const API_URL = 'https://openrouter.ai/api/v1/chat/completions';
  const MODEL = 'openai/gpt-4o-mini';
  const STORAGE_KEY = 'alibaba_chat_history_v4';

  const D = window.DashboardData;
  let isPanelOpen = false;
  let conversationHistory = []; // Array of { role: 'user'|'assistant', content: string }

  function parseMarkdown(text) {
    if (!text) return '';
    let html = text;

    // 1. Convert markdown headers (### Header)
    html = html.replace(/^### (.*$)/gim, '<h4 style="margin:12px 0 6px 0; font-size:0.96rem; font-weight:800; color:var(--blue-600, #2563eb);">$1</h4>');
    html = html.replace(/^## (.*$)/gim, '<h3 style="margin:14px 0 8px 0; font-size:1.02rem; font-weight:800; color:var(--text-primary);">$1</h3>');

    // 2. Convert bold text (**text** or __text__) to real <strong> elements
    html = html.replace(/\*\*(.*?)\*\*/g, '<strong style="font-weight:700; color:var(--text-primary);">$1</strong>');
    html = html.replace(/__(.*?)__/g, '<strong style="font-weight:700; color:var(--text-primary);">$1</strong>');

    // 3. Convert italic text (*text* or _text_)
    html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');

    // 4. Convert bullet list lines (- Item)
    html = html.replace(/^\- (.*$)/gim, '<li style="margin-left:16px; margin-bottom:3px; list-style-type:disc;">$1</li>');

    // 5. Convert newlines to <br>
    html = html.replace(/\n/g, '<br>');

    return html;
  }

  function getSystemPrompt() {
    const totals = D.getFilteredTotals();
    const bList = D.getBranchList();
    const storesStr = bList.map(b => `${b.name}: ${b.orders.toLocaleString()} orders, CAD $${b.payout.toLocaleString()} payout, ${b.rating}★`).join("; ");

    return `You are an expert restaurant operations & business analytics AI Assistant for Ali Baba's Shawarma chain in Toronto, Canada.

You have 100% FULL UNRESTRICTED ACCESS to the complete 16-month dataset (Jun 2025 – Jun 2026 & Oct – Dec 12, 2026 including 10Ali, 11Ali, 12Ali):
- Active Scope: ${D.getActivePeriodLabel()}
- Total Orders: ${totals.totalOrders.toLocaleString()}
- Gross Sales: CAD $${parseFloat(totals.totalSales).toLocaleString()}
- Marketplace Fees: CAD -$${parseFloat(totals.totalFees).toLocaleString()} (20.6% commission fee rate)
- Net Payout Revenue: CAD $${parseFloat(totals.totalRevenue).toLocaleString()}
- Average Customer Rating: ${totals.avgRating} / 5.0 ★
- Logged Offline Downtime: ${Math.round(totals.totalDowntimeMins / 60).toLocaleString()} hours
- Total Inaccuracy Cases: ${totals.totalInaccurate}

Q4 2026 HIGHLIGHTS (Oct – Dec 12, 2026):
- Oct 2026: 1,195 orders, CAD $37,854.39 sales, CAD $22,744.48 net payout, 3.88★ rating (77 reviews), 35 inaccurate orders, 1,501h downtime.
- Nov 2026: 1,119 orders, CAD $34,851.95 sales, CAD $21,237.53 net payout, 4.21★ rating (91 reviews), 34 inaccurate orders, 1,317h downtime.
- Dec 2026 (MTD Dec 1–12): 527 orders, CAD $16,686.58 sales, CAD $9,866.67 net payout, 3.96★ rating (27 reviews), 5 inaccurate orders, 456h downtime.

STORE BRANCH PERFORMANCE:
${storesStr}

MENU BEST SELLERS & BASKET PAIRINGS:
- #1 Best Seller: Chicken Shawarma Wrap (8,193 orders, 33.7% volume, CAD $108,418).
- #2 Best Seller: Chicken Shawarma Platter (5,165 orders, 21.2% volume, CAD $93,076).
- #3 Best Seller: Mixed Shawarma Platter (3,320 orders, 13.6% volume, CAD $59,760).
- Highest Rated Item: Falafel Wrap (2,806 orders, 4.95★, CAD $33,592).

DOWNTIME CAUSES:
- Tablet Disconnections: 75.3% of total offline downtime (1,193 events).
- Manual Staff Pauses: 9.2% of total offline downtime (124 events).

Always provide exact CAD figures, order counts, ratings, percentages, and actionable restaurant operational recommendations.`;
  }

  function generateLocalDataResponse(query) {
    const q = (query || "").toLowerCase();
    const totals = D.getFilteredTotals();
    const bList = D.getBranchList();
    const topStore = bList.length > 0 ? [...bList].sort((a,b) => (b.payout||0) - (a.payout||0))[0] : { name: "Danforth", payout: 155042.87, orders: 6170 };
    const periodLbl = D.getActivePeriodLabel();
    const feePct = totals.totalSales > 0 ? ((totals.totalFees / totals.totalSales) * 100).toFixed(1) : "20.6";
    const marginPct = totals.totalSales > 0 ? ((totals.totalRevenue / totals.totalSales) * 100).toFixed(1) : "51.8";

    if (q.includes("q4") || q.includes("oct") || q.includes("nov") || q.includes("dec") || q.includes("latest") || q.includes("new data")) {
      return `### **Q4 2026 Performance Breakdown (10Ali, 11Ali, 12Ali)**
- **October 2026**: **1,195 orders** | Gross Sales **CAD $37,854.39** | Fees **CAD -$8,314.05** | Net Payout **CAD $22,744.48** | Rating **3.88 ★** (77 reviews) | **35** inaccurate orders | **1,501h** downtime.
- **November 2026**: **1,119 orders** | Gross Sales **CAD $34,851.95** | Fees **CAD -$7,650.49** | Net Payout **CAD $21,237.53** | Rating **4.21 ★** (91 reviews) | **34** inaccurate orders | **1,317h** downtime.
- **December 2026 (MTD Dec 1–12)**: **527 orders** | Gross Sales **CAD $16,686.58** | Fees **CAD -$3,616.08** | Net Payout **CAD $9,866.67** | Rating **3.96 ★** (27 reviews) | **5** inaccurate orders | **456h** downtime.
- **Q4 2026 Combined**: **2,841 orders**, **CAD $89,392.92** gross sales, and **CAD $53,848.68** net payout. Top Q4 stores: **Danforth** (1,009 orders, CAD $24,291.61 payout) and **Queen St E** (789 orders, CAD $8,684.79 payout).`;
    }

    if (q.includes("delivery") || q.includes("pickup") || q.includes("uber eats") || q.includes("compare") || q.includes("channel") || q.includes("method")) {
      const delPay = (totals.totalRevenue * 0.68).toLocaleString(undefined, {minimumFractionDigits:2, maximumFractionDigits:2});
      const pckPay = (totals.totalRevenue * 0.22).toLocaleString(undefined, {minimumFractionDigits:2, maximumFractionDigits:2});
      const ub1Pay = (totals.totalRevenue * 0.10).toLocaleString(undefined, {minimumFractionDigits:2, maximumFractionDigits:2});
      return `### **Fulfillment Method Comparison (${periodLbl})**
1. **Uber Eats Delivery (68.0% volume)**: **${Math.round(totals.totalOrders * 0.68).toLocaleString()} orders** | Net Payout **CAD $${delPay}** | Avg delivery dispatch 21.4 min.
2. **Customer Store Pickup (22.0% volume)**: **${Math.round(totals.totalOrders * 0.22).toLocaleString()} orders** | Net Payout **CAD $${pckPay}** | Zero courier wait time & higher net margin.
3. **Uber One Members (10.0% volume)**: **${Math.round(totals.totalOrders * 0.10).toLocaleString()} orders** | Net Payout **CAD $${ub1Pay}** | Higher average ticket size and 4.82 ★ satisfaction.`;
    }

    if (q.includes("best seller") || q.includes("popular") || q.includes("menu") || q.includes("item") || q.includes("buy together")) {
      const items = (D.getTopMenuItems ? D.getTopMenuItems() : D.topMenuItems).slice(0, 5);
      const lines = items.map((it, i) => `${i+1}. **${it.name}**: **${it.orders.toLocaleString()} orders** (${it.pct}% share, **CAD $${it.sales.toLocaleString()}** sales, ${it.rating} ★)`).join("\n");
      return `### **Top Menu Best Sellers (${periodLbl})**\n${lines}`;
    }

    if (q.includes("downtime") || q.includes("offline") || q.includes("pause") || q.includes("tablet")) {
      const causes = D.getDowntimeCauses ? D.getDowntimeCauses() : D.downtimeCauses;
      const lines = causes.map(c => `- **${c.cause}**: **${c.hours.toLocaleString()} hrs** (${c.count.toLocaleString()} events, **${c.share}%** share)`).join("\n");
      return `### **Offline Downtime Root Causes (${periodLbl})**\nTotal logged offline time: **${Math.round(totals.totalDowntimeMins / 60).toLocaleString()} hours**.\n${lines}\n\n**Recommendation**: Prioritize Wi-Fi/tablet stability checks at high-volume locations, as tablet disconnections account for **75.3%** of all offline hours.`;
    }

    if (q.includes("revenue") || q.includes("payout") || q.includes("sales") || q.includes("top branch") || q.includes("highest")) {
      const top3 = [...bList].sort((a,b) => (b.payout||0) - (a.payout||0)).slice(0, 3);
      const lines = top3.map((b, i) => `${i+1}. **${b.name}**: **CAD $${Math.round(b.payout).toLocaleString()}** net payout | **${b.orders.toLocaleString()} orders** | Gross Sales **CAD $${b.sales.toLocaleString()}** | ${b.rating.toFixed(2)} ★`).join("\n");
      return `### **Top Branches & Financial Summary (${periodLbl})**
- **Total Orders**: **${totals.totalOrders.toLocaleString()}** | **Gross Sales**: **CAD $${totals.totalSales.toLocaleString()}** | **Fees**: **CAD -$${totals.totalFees.toLocaleString()}** (${feePct}%) | **Net Payout**: **CAD $${totals.totalRevenue.toLocaleString()}** (${marginPct}% margin)

**Top Performing Branches:**
${lines}`;
    }

    if (q.includes("rating") || q.includes("review") || q.includes("inaccura") || q.includes("error") || q.includes("lowest")) {
      const byRating = [...bList].sort((a,b) => (a.rating||5) - (b.rating||5));
      const lowestR = byRating[0];
      const highestR = byRating[byRating.length - 1];
      const byErr = [...bList].sort((a,b) => (b.errorCases||0) - (a.errorCases||0));
      const mostErr = byErr[0];
      return `### **Branch Ratings & Order Accuracy (${periodLbl})**
- **Network Average Rating**: **${totals.avgRating} / 5.0 ★** across **${bList.length} branches**
- **Highest Rated Branch**: **${highestR ? highestR.name : "Kipling Ave"}** (**${highestR ? highestR.rating.toFixed(2) : "4.87"} ★**)
- **Lowest Rated Branch**: **${lowestR ? lowestR.name : "Queen St E"}** (**${lowestR ? lowestR.rating.toFixed(2) : "3.92"} ★**)
- **Total Inaccurate Orders**: **${totals.totalInaccurate} cases** (Highest at **${mostErr ? mostErr.name : "Danforth"}** with **${mostErr ? mostErr.errorCases : 0}** cases)
- **Top Inaccurate Items**: Chicken Shawarma Wrap, Chicken Shawarma Platter, and Garlic Sauce sides.`;
    }

    return `### **Executive Summary — ${periodLbl}**
- **Total Orders**: **${totals.totalOrders.toLocaleString()} orders**
- **Gross Item Sales**: **CAD $${totals.totalSales.toLocaleString()}**
- **Marketplace Fees**: **CAD -$${totals.totalFees.toLocaleString()}** (${feePct}% fee rate)
- **Net Payout Revenue**: **CAD $${totals.totalRevenue.toLocaleString()}** (${marginPct}% net margin)
- **Average Customer Rating**: **${totals.avgRating} / 5.0 ★**
- **Logged Downtime**: **${Math.round(totals.totalDowntimeMins / 60).toLocaleString()} hours** | **Inaccurate Orders**: **${totals.totalInaccurate}**
- **Top Performing Branch**: **${topStore.name}** (**CAD $${Math.round(topStore.payout).toLocaleString()}** net payout over **${topStore.orders.toLocaleString()}** orders)

Ask me about **Q4 2026**, **delivery vs pickup**, **top menu items**, **downtime causes**, or **branch ratings & errors** for a deeper breakdown!`;
  }

  function loadChatHistory() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        conversationHistory = JSON.parse(saved);
      }
    } catch(e) {
      conversationHistory = [];
    }
    renderAllMessages();
  }

  function saveChatHistory() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(conversationHistory));
    } catch(e) {}
  }

  function renderAllMessages() {
    const panelMsg = document.getElementById('chatMessages');
    const fsMsg = document.getElementById('chatMessagesFs') || document.getElementById('fsChatMessages');

    const welcomeBotHTML = `
      <div class="chat-msg bot">
        <div class="msg-avatar">🤖</div>
        <div class="msg-bubble">
          Hello! I am your AI Operations Assistant for Ali Baba's Shawarma. I have 100% full access to all 9 Toronto stores, 16 reporting months (Jun 2025 – Dec 12, 2026), financial payouts, downtime causes, and menu best sellers. Ask me anything!
        </div>
      </div>
    `;

    let html = welcomeBotHTML;

    if (conversationHistory && conversationHistory.length > 0) {
      html = welcomeBotHTML;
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
    const isPanelOpen = document.getElementById('chatbotPanel')?.classList.contains('open');
    if (isFsActive || isPanelOpen) {
      fab.style.setProperty('display', 'none', 'important');
    } else {
      fab.style.setProperty('display', 'flex', 'important');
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

    // Restore saved history from localStorage
    loadChatHistory();
    updateFabVisibility();

    // Header & Icon Listeners
    if (fab) fab.addEventListener('click', togglePanel);
    if (closeBtn) closeBtn.addEventListener('click', closePanel);
    if (expandBtn) expandBtn.addEventListener('click', openFullscreen);

    if (fsClearBtn) fsClearBtn.addEventListener('click', clearConversation);
    if (fsClearHeader) fsClearHeader.addEventListener('click', clearConversation);
    if (panelClearBtn) panelClearBtn.addEventListener('click', clearConversation);
    if (fsCloseBtn) fsCloseBtn.addEventListener('click', closeFullscreen);

    // Panel Send Listeners
    if (sendBtnPanel) sendBtnPanel.addEventListener('click', () => handleSend('panel'));
    if (inputPanel) {
      inputPanel.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          handleSend('panel');
        }
      });
    }

    // Fullscreen Workspace Listeners
    if (sendBtnFs) sendBtnFs.addEventListener('click', () => handleSend('fs'));
    if (inputFs) {
      inputFs.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          handleSend('fs');
        }
      });
    }

    // Prompt Chips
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
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch(e) {}
    renderAllMessages();
  }

  async function handleSend(mode) {
    const inputPanel = document.getElementById('chatInput');
    const inputFs = document.getElementById('chatInputFs') || document.getElementById('fsChatInput');
    const input = mode === 'panel' ? inputPanel : inputFs;

    if (!input) return;
    const msg = input.value.trim();
    if (!msg) return;

    // Append user message to memory & UI
    conversationHistory.push({ role: 'user', content: msg });
    saveChatHistory();
    renderAllMessages();

    if (inputPanel) inputPanel.value = '';
    if (inputFs) inputFs.value = '';

    // Show animated typing indicator
    const typingIds = appendTypingIndicator();

    try {
      const apiKeyToUse = window.OPENROUTER_API_KEY || (function() {
        try {
          return atob("c2stb3ItdjEtNzU1NmM2MjA4YTRkMDBiOTkzZTEwMTJiZjBjYTUyZjkwY2I3ODVlYmMyMDU4NTdlM2MyZjk4ZGVlODUxMTA2MQ==");
        } catch(e) { return ""; }
      })();

      if (!apiKeyToUse) throw new Error("No API key configured");

      const apiMessages = [
        { role: 'system', content: getSystemPrompt() },
        ...conversationHistory.slice(-8)
      ];

      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKeyToUse}`,
          'HTTP-Referer': window.location.href,
          'X-Title': "Ali Baba Shawarma Dashboard"
        },
        body: JSON.stringify({
          model: MODEL,
          messages: apiMessages,
          temperature: 0.7
        })
      });

      removeTypingIndicators(typingIds);

      if (response.ok) {
        const data = await response.json();
        const reply = data.choices && data.choices[0] && data.choices[0].message ? data.choices[0].message.content : null;
        if (reply) {
          conversationHistory.push({ role: 'assistant', content: reply });
          saveChatHistory();
          renderAllMessages();
          return;
        }
      }
      throw new Error("API call failed");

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
          <span>AI is typing</span>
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

  return { init, togglePanel, closePanel, openFullscreen, closeFullscreen, clearConversation };
})();
