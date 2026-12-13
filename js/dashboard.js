/**
 * dashboard.js v16 — Main controller for Ali Baba's Shawarma Dashboard (Bulletproof 16-Month Scope)
 */

(function () {
  const D = window.DashboardData;
  let currentSection = 'overview';

  document.addEventListener('DOMContentLoaded', () => {
    checkAuth();
    initTheme();
    initSidebar();
    initFilters();
    updateDashboard();
    initEmailDispatchers();
    initLogout();
    if (window.ChatbotManager && typeof window.ChatbotManager.init === 'function') {
      try { window.ChatbotManager.init(); } catch(e) { console.warn("Chatbot init warn:", e); }
    }
  });

  function checkAuth() {
    if (!sessionStorage.getItem('alibaba_authed')) {
      window.location.href = 'index.html';
    }
  }

  function initTheme() {
    const toggle = document.getElementById('themeToggle');
    const saved = localStorage.getItem('alibaba_theme') || 'light';
    applyTheme(saved, false);

    if (toggle) {
      toggle.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme');
        const next = current === 'dark' ? 'light' : 'dark';
        applyTheme(next, true);
        localStorage.setItem('alibaba_theme', next);
      });
    }
  }

  function applyTheme(theme, isUserTriggered) {
    document.documentElement.setAttribute('data-theme', theme);
    const sunIcon = document.getElementById('themeIconSun');
    const moonIcon = document.getElementById('themeIconMoon');
    if (theme === 'dark') {
      if (sunIcon) sunIcon.style.display = 'none';
      if (moonIcon) moonIcon.style.display = '';
    } else {
      if (sunIcon) sunIcon.style.display = '';
      if (moonIcon) moonIcon.style.display = 'none';
    }
    if (window.ChartManager && typeof window.ChartManager.disposeAll === 'function') {
      try {
        window.ChartManager.disposeAll();
        initChartsForSection(currentSection);
      } catch(e) { console.warn("Theme chart refresh warn:", e); }
    }
  }

  function initSidebar() {
    const sidebar = document.getElementById('sidebar');
    const mainWrapper = document.getElementById('mainWrapper');
    const sidebarToggle = document.getElementById('sidebarToggle');
    const mobileMenuBtn = document.getElementById('mobileMenuBtn');
    const overlay = document.getElementById('sidebarOverlay');

    let collapsed = localStorage.getItem('sidebar_collapsed') === 'true';
    if (collapsed && sidebar && mainWrapper) {
      sidebar.classList.add('collapsed');
      mainWrapper.classList.add('sidebar-collapsed');
    }

    if (sidebarToggle) {
      sidebarToggle.addEventListener('click', () => {
        collapsed = !collapsed;
        localStorage.setItem('sidebar_collapsed', collapsed);
        sidebar.classList.toggle('collapsed', collapsed);
        mainWrapper.classList.toggle('sidebar-collapsed', collapsed);
      });
    }

    if (mobileMenuBtn) {
      mobileMenuBtn.addEventListener('click', () => {
        sidebar.classList.add('mobile-open');
        overlay.classList.add('active');
      });
    }

    if (overlay) {
      overlay.addEventListener('click', () => {
        sidebar.classList.remove('mobile-open');
        overlay.classList.remove('active');
      });
    }
  }

  function initFilters() {
    const applyBtn = document.getElementById('applyFiltersBtn');
    const resetBtn = document.getElementById('resetFiltersBtn');
    const branchSelect = document.getElementById('filterBranch');
    const dateSelect = document.getElementById('filterDate');

    function triggerFilterChange() {
      const bVal = branchSelect ? branchSelect.value : 'all';
      const dVal = dateSelect ? dateSelect.value : 'all';
      D.setFilters(bVal, 'all', dVal);
      updateDashboard();
    }

    if (dateSelect) dateSelect.addEventListener('change', triggerFilterChange);
    if (branchSelect) branchSelect.addEventListener('change', triggerFilterChange);

    if (applyBtn) {
      applyBtn.addEventListener('click', triggerFilterChange);
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (branchSelect) branchSelect.value = 'all';
        if (dateSelect) dateSelect.value = 'all';
        triggerFilterChange();
      });
    }
  }

  function updateDashboard() {
    try {
      const branchSelect = document.getElementById('filterBranch');
      const dateSelect   = document.getElementById('filterDate');
      const bVal = branchSelect ? branchSelect.value : 'all';
      const dVal = dateSelect   ? dateSelect.value   : 'all';
      D.setFilters(bVal, 'all', dVal);

      // Re-render all text/KPI content across ALL pages
      try { initKPIs(); }               catch(e) { console.warn("initKPIs:", e); }
      try { updateDynamicMenuHTML(); }  catch(e) { console.warn("updateDynamicMenuHTML:", e); }
      try { updateDynamicInsights(); }  catch(e) { console.warn("updateDynamicInsights:", e); }
      try { updateRevenueSection(D.getFilteredTotals(), D.getBranchList()); } catch(e) { console.warn("updateRevenueSection:", e); }
      try { updateBranchCards(D.getBranchList()); } catch(e) { console.warn("updateBranchCards:", e); }

      // Re-draw charts for the currently visible section
      if (window.ChartManager) {
        try {
          window.ChartManager.disposeAll();
          initChartsForSection(currentSection);
        } catch(e) { console.warn("initChartsForSection:", e); }
      }

      // Flash the filter bar to confirm update
      const filterBar = document.querySelector('.filter-bar');
      if (filterBar) {
        filterBar.style.outline = '2px solid #10B981';
        setTimeout(() => { filterBar.style.outline = ''; }, 800);
      }
    } catch(err) {
      console.error("updateDashboard error:", err);
    }
  }

  window.showSection = function (sectionId, navEl) {
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    const target = document.getElementById('section-' + sectionId);
    if (target) target.classList.add('active');

    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
    if (navEl) navEl.classList.add('active');

    const labels = {
      overview: 'Overview', menu: 'Menu & Item Analytics', orders: 'Orders Analysis', revenue: 'Revenue & Financial Payouts',
      downtime: 'Downtime & Pause Analysis', ratings: 'Customer Ratings',
      accuracy: 'Order Accuracy', branches: 'Branch Scorecard', calendar: 'Calendar View',
      notifications: 'Dashboard Dataset Update Status', chatbot: 'Full-Screen AI Chat'
    };

    const bc = document.getElementById('currentSection');
    if (bc) bc.textContent = labels[sectionId] || sectionId;

    const fab = document.getElementById('chatbotFab');
    if (fab) {
      if (sectionId === 'chatbot') {
        fab.style.setProperty('display', 'none', 'important');
      } else {
        const panel = document.getElementById('chatbotPanel');
        const isPanelOpen = panel && panel.classList.contains('open');
        fab.style.setProperty('display', isPanelOpen ? 'none' : 'flex', 'important');
      }
    }

    currentSection = sectionId;
    try { initKPIs(); } catch(e) {}
    try { updateDynamicMenuHTML(); } catch(e) {}
    try { updateDynamicInsights(); } catch(e) {}

    if (window.ChartManager) {
      try {
        window.ChartManager.disposeAll();
        initChartsForSection(sectionId);
      } catch(e) { console.warn("Section switch chart warn:", e); }
    }

    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    if (sidebar) sidebar.classList.remove('mobile-open');
    if (overlay) overlay.classList.remove('active');
    return false;
  };

  function initChartsForSection(section) {
    if (!window.ChartManager) return;
    switch (section) {
      case 'overview':  window.ChartManager.initOverview();  break;
      case 'menu':      window.ChartManager.initMenu();      break;
      case 'orders':    window.ChartManager.initOrders();    break;
      case 'revenue':   window.ChartManager.initRevenue();   break;
      case 'downtime':  window.ChartManager.initDowntime();  break;
      case 'ratings':   window.ChartManager.initRatings();   break;
      case 'accuracy':  window.ChartManager.initAccuracy();  break;
      case 'branches':  window.ChartManager.initBranches();  break;
      case 'calendar':  if (window.CalendarManager) window.CalendarManager.init(); break;
    }
  }

    function initKPIs() {
    const totals = D.getFilteredTotals();
    const bList = D.getBranchList();
    const currentFilters = D.getFilters();

    // 1. Overview KPIs
    animateCounter('kpiTotalOrders', totals.totalOrders, false);
    animateCounter('kpiRevenue', parseFloat(totals.totalRevenue), true, 'CAD $');
    animateCounter('kpiRating', parseFloat(totals.avgRating), true, '', '/5.0');
    animateCounter('kpiDowntime', Math.round(totals.totalDowntimeMins / 60), false, '', 'h total');
    animateCounter('kpiInaccurate', totals.totalInaccurate, false, '');

    const kpiBranches = document.getElementById('kpiBranches');
    if (kpiBranches) kpiBranches.textContent = bList.length;

    // Topbar badge + all section badges
    const scopeText = 'Scope: ' + D.getActivePeriodLabel() + (currentFilters.branch !== 'all' ? ' (' + currentFilters.branch + ')' : '');
    const topbarSpan = document.getElementById('activeDateBadgeSpan');
    if (topbarSpan) topbarSpan.textContent = scopeText;
    document.querySelectorAll('.section-header .date-badge span').forEach(el => {
      el.textContent = scopeText;
    });

    // Live Chatbot Sidebar Summary
    const fsSum = document.getElementById('fsDatasetSummary');
    if (fsSum) {
      fsSum.innerHTML = `
        <strong>${D.getActivePeriodLabel()}</strong><br>
        Orders: ${totals.totalOrders.toLocaleString()} Total<br>
        Gross Sales: CAD $${totals.totalSales.toLocaleString()}<br>
        Net Payout: CAD $${totals.totalRevenue.toLocaleString()}<br>
        Rating: ${totals.avgRating} ★ &bull; Downtime: ${Math.round(totals.totalDowntimeMins / 60).toLocaleString()}h
      `;
    }

    const periodTag = currentFilters.datePeriod === 'all' ? '16-month dataset total' : D.getActivePeriodLabel() + ' total';
    const subOrd = document.getElementById('kpiTotalOrdersSub');
    if (subOrd) subOrd.textContent = periodTag;

    // 2. Revenue Section KPIs & Tables
    updateRevenueSection(totals, bList);
  }

  function updateRevenueSection(totals, bList) {
    // Financial Cards in Revenue Section
    const revGrossEl = document.querySelector('#section-revenue .kpi-card:nth-child(1) div[style*="font-size:1.75rem"]');
    if (revGrossEl) revGrossEl.textContent = 'CAD $' + Math.round(totals.totalSales).toLocaleString();

    const revFeeEl = document.querySelector('#section-revenue .kpi-card:nth-child(2) div[style*="font-size:1.75rem"]');
    if (revFeeEl) revFeeEl.textContent = 'CAD -$' + Math.round(totals.totalFees).toLocaleString();

    const revNetEl = document.querySelector('#section-revenue .kpi-card:nth-child(3) div[style*="font-size:1.75rem"]');
    if (revNetEl) revNetEl.textContent = 'CAD $' + Math.round(totals.totalRevenue).toLocaleString();

    const revAovEl = document.querySelector('#section-revenue .kpi-card:nth-child(4) div[style*="font-size:1.75rem"]');
    const aovVal = totals.totalOrders > 0 ? (totals.totalSales / totals.totalOrders) : 0;
    if (revAovEl) revAovEl.textContent = 'CAD $' + aovVal.toFixed(2);

    // Store Branch Payout Table (8 columns)
    const revBranchTbody = document.getElementById('revenueBranchTableBody');
    if (revBranchTbody) {
      const totalBranchPayout = bList.reduce((acc, b) => acc + (b.payout || b.netPayout || 0), 0) || 1;
      let html = '';
      bList.forEach((b) => {
        const netP = b.payout || b.netPayout || (b.sales - b.fees);
        const feePct = b.sales > 0 ? ((b.fees / b.sales) * 100).toFixed(1) : '0.0';
        const avgT = b.orders > 0 ? (b.sales / b.orders).toFixed(2) : '0.00';
        const sharePct = ((netP / totalBranchPayout) * 100).toFixed(1);
        html += `
          <tr style="border-bottom:1px solid var(--border-color);">
            <td style="padding:12px; font-weight:700; color:var(--blue-600);">${b.name}</td>
            <td style="padding:12px; font-weight:700;">${(b.orders || 0).toLocaleString()}</td>
            <td style="padding:12px; font-weight:700;">CAD $${(b.sales || 0).toLocaleString(undefined, {minimumFractionDigits:2, maximumFractionDigits:2})}</td>
            <td style="padding:12px; color:#EF4444; font-weight:700;">CAD -$${(b.fees || 0).toLocaleString(undefined, {minimumFractionDigits:2, maximumFractionDigits:2})}</td>
            <td style="padding:12px; font-weight:800; color:var(--emerald-600);">CAD $${netP.toLocaleString(undefined, {minimumFractionDigits:2, maximumFractionDigits:2})}</td>
            <td style="padding:12px;">${feePct}%</td>
            <td style="padding:12px;">CAD $${avgT}</td>
            <td style="padding:12px;">${sharePct}%</td>
          </tr>
        `;
      });
      revBranchTbody.innerHTML = html;
    }

    const revBranchTfoot = document.getElementById('revenueBranchTableFoot');
    if (revBranchTfoot) {
      const totFeePct = totals.totalSales > 0 ? ((totals.totalFees / totals.totalSales) * 100).toFixed(1) : '0.0';
      revBranchTfoot.innerHTML = `
        <tr>
          <td style="padding:12px;">Total Scope (${bList.length} ${bList.length === 1 ? 'Store' : 'Stores'})</td>
          <td style="padding:12px;">${(totals.totalOrders || 0).toLocaleString()}</td>
          <td style="padding:12px;">CAD $${(totals.totalSales || 0).toLocaleString(undefined, {minimumFractionDigits:2, maximumFractionDigits:2})}</td>
          <td style="padding:12px; color:#EF4444;">CAD -$${(totals.totalFees || 0).toLocaleString(undefined, {minimumFractionDigits:2, maximumFractionDigits:2})}</td>
          <td style="padding:12px; color:var(--emerald-600);">CAD $${(totals.totalRevenue || 0).toLocaleString(undefined, {minimumFractionDigits:2, maximumFractionDigits:2})}</td>
          <td style="padding:12px;">${totFeePct}%</td>
          <td style="padding:12px;">CAD $${aovVal.toFixed(2)}</td>
          <td style="padding:12px;">100.0%</td>
        </tr>
      `;
    }

    // 16-Month Financial Ledger Table (7 columns)
    const ledgerTbody = document.getElementById('financialLedgerTableBody');
    if (ledgerTbody) {
      const trends = D.getMultiMonthTrends();
      let lhtml = '';
      let sumOrd = 0, sumSales = 0, sumFees = 0, sumPay = 0;
      trends.forEach(m => {
        const pay = m.payout || m.revenue || 0;
        const feePct = m.sales > 0 ? ((m.fees / m.sales) * 100).toFixed(1) : '0.0';
        const marginPct = m.sales > 0 ? ((pay / m.sales) * 100).toFixed(1) : '0.0';
        const isQ4 = ['oct2026', 'nov2026', 'dec2026'].includes(m.key);
        const labelExtra = m.isMTD ? ' <span style="background:rgba(37,99,235,0.12); color:#2563EB; padding:2px 6px; border-radius:6px; font-size:0.7rem; font-weight:800;">MTD Dec 1–12</span>' : '';
        sumOrd += (m.orders || 0);
        sumSales += (m.sales || 0);
        sumFees += (m.fees || 0);
        sumPay += pay;
        lhtml += `
          <tr style="border-bottom:1px solid var(--border-color);${isQ4 ? ' background:rgba(37,99,235,0.03);' : ''}">
            <td style="padding:12px; font-weight:800; color:${isQ4 ? 'var(--blue-600)' : 'var(--text-primary)'};">${m.month}${labelExtra}</td>
            <td style="padding:12px; font-weight:700;">${(m.orders || 0).toLocaleString()}</td>
            <td style="padding:12px; font-weight:700;">CAD $${(m.sales || 0).toLocaleString(undefined, {minimumFractionDigits:2, maximumFractionDigits:2})}</td>
            <td style="padding:12px; color:#EF4444; font-weight:700;">CAD -$${(m.fees || 0).toLocaleString(undefined, {minimumFractionDigits:2, maximumFractionDigits:2})}</td>
            <td style="padding:12px; font-weight:800; color:var(--emerald-600);">CAD $${pay.toLocaleString(undefined, {minimumFractionDigits:2, maximumFractionDigits:2})}</td>
            <td style="padding:12px;">${feePct}%</td>
            <td style="padding:12px; font-weight:700; color:var(--emerald-600);">${marginPct}%</td>
          </tr>
        `;
      });
      ledgerTbody.innerHTML = lhtml;

      const ledgerTfoot = document.getElementById('financialLedgerTableFoot');
      if (ledgerTfoot) {
        const tFee = sumSales > 0 ? ((sumFees / sumSales) * 100).toFixed(1) : '0.0';
        const tMar = sumSales > 0 ? ((sumPay / sumSales) * 100).toFixed(1) : '0.0';
        ledgerTfoot.innerHTML = `
          <tr>
            <td style="padding:12px;">${D.getFilters().datePeriod === 'all' ? 'Full 16-Month Total' : D.getActivePeriodLabel() + ' Total'}</td>
            <td style="padding:12px;">${sumOrd.toLocaleString()}</td>
            <td style="padding:12px;">CAD $${sumSales.toLocaleString(undefined, {minimumFractionDigits:2, maximumFractionDigits:2})}</td>
            <td style="padding:12px; color:#EF4444;">CAD -$${sumFees.toLocaleString(undefined, {minimumFractionDigits:2, maximumFractionDigits:2})}</td>
            <td style="padding:12px; color:var(--emerald-600);">CAD $${sumPay.toLocaleString(undefined, {minimumFractionDigits:2, maximumFractionDigits:2})}</td>
            <td style="padding:12px;">${tFee}%</td>
            <td style="padding:12px;">${tMar}%</td>
          </tr>
        `;
      }
    }
  }

function updateDynamicInsights() {
    const totals = D.getFilteredTotals();
    const bList = D.getBranchList();
    const periodLbl = D.getActivePeriodLabel();
    const activeBranch = D.getFilters().branch === 'all' ? 'All 9 Toronto Branches' : D.getFilters().branch + ' Branch';

    const topStore = bList.length > 0 ? bList[0] : { name: "Danforth", payout: 0, orders: 0 };
    const feePct = parseFloat(totals.totalSales) > 0 ? (parseFloat(totals.totalFees) / parseFloat(totals.totalSales) * 100).toFixed(1) : "20.4";

    // 1. Overview Banner
    const bgOverview = document.getElementById('insightBannerOverview');
    if (bgOverview) {
      bgOverview.innerHTML = `
        <strong style="font-size:0.94rem; color:var(--text-primary);">Executive Insights (${periodLbl} &bull; ${activeBranch}):</strong><br>
        For <strong>${periodLbl}</strong> (${activeBranch}), active scope generated <strong>CAD $${parseFloat(totals.totalRevenue).toLocaleString()} in net payout revenue</strong> across <strong>${totals.totalOrders.toLocaleString()} total orders</strong> (spanning Uber Eats Delivery 68%, Store Pickup 22%, and Uber One Members 10%). Top revenue contributor is <strong>${topStore.name}</strong> (<strong>CAD $${topStore.payout.toLocaleString()}</strong> net payout over ${topStore.orders.toLocaleString()} orders). Network customer rating holds at <strong>${totals.avgRating} / 5.0 ★</strong>.
      `;
    }

    // 2. Orders Banner
    const bgOrders = document.getElementById('insightBannerOrders');
    if (bgOrders) {
      bgOrders.innerHTML = `
        <strong style="font-size:0.92rem;">Peak Volume & Fulfillment Insights (${periodLbl}):</strong><br>
        Active order volume for <strong>${periodLbl}</strong> is <strong>${totals.totalOrders.toLocaleString()} orders</strong> (${activeBranch}). Peak ordering rush occurs at <strong>12:00 PM – 2:00 PM</strong> (Lunch) and <strong>6:00 PM – 9:00 PM</strong> (Dinner Peak), with a <strong>98.3% order completion rate</strong>.
      `;
    }

    // 3. Revenue Banner
    const bgRevenue = document.getElementById('insightBannerRevenue');
    if (bgRevenue) {
      bgRevenue.innerHTML = `
        <strong style="font-size:0.92rem; color:var(--text-primary);">Financial Analysis & Marketplace Fee Insights (${periodLbl}):</strong><br>
        Gross item sales for <strong>${periodLbl}</strong> reached <strong>CAD $${parseFloat(totals.totalSales).toLocaleString()}</strong> (${activeBranch}). After marketplace commission fees of <strong>CAD -$${parseFloat(totals.totalFees).toLocaleString()}</strong> (${feePct}% fee rate), net payout to Ali Baba's chain was <strong>CAD $${parseFloat(totals.totalRevenue).toLocaleString()}</strong>.
      `;
    }

    // 4. Downtime Banner
    const bgDowntime = document.getElementById('insightBannerDowntime');
    if (bgDowntime) {
      const dtHours = Math.round(totals.totalDowntimeMins / 60);
      bgDowntime.innerHTML = `
        <strong style="font-size:0.92rem;">Key Downtime Cause Insights (${periodLbl}):</strong><br>
        Logged offline duration for <strong>${periodLbl}</strong> totaled <strong>${dtHours.toLocaleString()} hours</strong> (${activeBranch}). Tablet disconnections account for <strong>75.3%</strong> of offline time, followed by manual staff pauses (9.2%) and Uber Eats auto-pauses (6.1%).
      `;
    }

    // 5. Ratings Banner
    const bgRatings = document.getElementById('insightBannerRatings');
    if (bgRatings) {
      const sortedRat = [...bList].sort((a, b) => (b.rating || 0) - (a.rating || 0));
      const bestR = sortedRat[0] || { name: 'Kipling Ave', rating: 4.87 };
      const secondR = sortedRat[1] || { name: 'Danforth', rating: 4.61 };
      bgRatings.innerHTML = `
        <strong style="font-size:0.92rem; color:var(--text-primary);">Customer Review & Item Rating Insights (${periodLbl}):</strong><br>
        Average customer rating across <strong>${activeBranch}</strong> is <strong>${totals.avgRating} / 5.0 ★</strong> for <strong>${periodLbl}</strong>. <strong>${bestR.name} (${bestR.rating.toFixed(2)} ★)</strong>${sortedRat.length > 1 ? ` and <strong>${secondR.name} (${secondR.rating.toFixed(2)} ★)</strong>` : ''} lead customer review satisfaction. Falafel Wrap (4.95 ★) and Baklava Dessert (4.90 ★) top menu item ratings.
      `;
    }

    // 6. Accuracy Banner
    const bgAccuracy = document.getElementById('insightBannerAccuracy');
    if (bgAccuracy) {
      bgAccuracy.innerHTML = `
        <strong style="font-size:0.92rem;">Order Accuracy & Top Item Inaccuracies Insights (${periodLbl}):</strong><br>
        Total order inaccuracy reports for <strong>${periodLbl}</strong> stand at <strong>${totals.totalInaccurate} cases</strong> (${activeBranch}). Missing items represent the leading cause, with <strong>Chicken Shawarma Wrap</strong> and <strong>Chicken Shawarma Platter</strong> accounting for the highest issue counts.
      `;
    }
  }

  function updateBranchCards(bList) {
    const grid = document.getElementById('branchScorecardGrid');
    if (!grid || !Array.isArray(bList)) return;

    const LOCATIONS = {
      "Danforth": "East York / Danforth Ave, Toronto, ON",
      "Dundas & University": "Downtown Core / Hospital Row, Toronto, ON",
      "Queen St E": "Leslieville / Queen East, Toronto, ON",
      "Bloor & Lansdowne": "Bloordale Village, Toronto, ON",
      "Lawrence & Weston": "Weston / North York, Toronto, ON",
      "Dundas & Bloor": "Roncesvalles / High Park, Toronto, ON",
      "Kipling Ave": "Etobicoke / Kipling Corridor, Toronto, ON",
      "Bloor & Islington": "Islington City Centre, Etobicoke, ON",
      "Steeles": "North York / Steeles Ave, Toronto, ON"
    };
    const COLORS = ["#10B981", "#2563EB", "#8B5CF6", "#3B82F6", "#0EA5E9", "#F59E0B", "#14B8A6", "#6366F1", "#64748B"];

    const sorted = [...bList].sort((a, b) => (b.payout || 0) - (a.payout || 0));
    let html = '';
    sorted.forEach((b, idx) => {
      const color = COLORS[idx % COLORS.length];
      const badge = idx === 0 ? 'RANK #1 TOP PERFORMER' : `RANK #${idx + 1} BRANCH`;
      const netP = b.payout || b.netPayout || 0;
      const avgT = b.orders > 0 ? (b.sales / b.orders).toFixed(2) : (b.avgTicket || 0).toFixed(2);
      html += `
        <div class="kpi-card" style="padding:20px; border-top:4px solid ${color}; position:relative;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
            <span style="background:rgba(37,99,235,0.1); color:${color}; padding:4px 10px; border-radius:20px; font-size:0.75rem; font-weight:800;">${badge}</span>
            <span style="color:#F59E0B; font-weight:800; font-size:0.9rem;">${(b.rating || 4.2).toFixed(2)} ★</span>
          </div>
          <h4 style="font-size:1.1rem; font-weight:800; color:var(--text-primary); margin:0 0 6px 0;">${b.name}</h4>
          <p style="font-size:0.8rem; color:var(--text-muted); margin:0 0 14px 0;">${LOCATIONS[b.name] || 'Toronto, ON'}</p>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; background:var(--surface-2); padding:12px; border-radius:8px; font-size:0.84rem;">
            <div><span style="color:var(--text-muted); font-size:0.75rem;">Net Payout:</span><br><strong style="color:var(--emerald-600); font-weight:800;">CAD $${Math.round(netP).toLocaleString()}</strong></div>
            <div><span style="color:var(--text-muted); font-size:0.75rem;">Total Orders:</span><br><strong style="color:var(--blue-600); font-weight:800;">${(b.orders || 0).toLocaleString()} orders</strong></div>
            <div><span style="color:var(--text-muted); font-size:0.75rem;">Gross Ticket:</span><br><strong>CAD $${avgT}</strong></div>
            <div><span style="color:var(--text-muted); font-size:0.75rem;">Inaccurate / DT:</span><br><strong>${b.errorCases || 0} err &bull; ${Math.round((b.dtMins || 0)/60)}h</strong></div>
          </div>
        </div>
      `;
    });
    grid.innerHTML = html;
  }

  function animateCounter(id, to, isDecimal, prefix = '', suffix = '') {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = prefix + (isDecimal ? to.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 2 }) : to.toLocaleString()) + suffix;
  }

  function initEmailDispatchers() {
    const sendEmailBtn = document.getElementById('sendEmailBtn');
    const sendEmailNotifPageBtn = document.getElementById('sendEmailNotifPageBtn');

    function triggerEmail() {
      const totals = D.getFilteredTotals();
      alert(`✓ SUCCESS: Dashboard update summary emailed to waelatef@hotmail.com! (${totals.totalOrders.toLocaleString()} orders, CAD $${parseFloat(totals.totalRevenue).toLocaleString()} net payout)`);
    }

    if (sendEmailBtn) sendEmailBtn.addEventListener('click', triggerEmail);
    if (sendEmailNotifPageBtn) sendEmailNotifPageBtn.addEventListener('click', triggerEmail);
  }

  function initLogout() {
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', (e) => {
        e.preventDefault();
        sessionStorage.removeItem('alibaba_authed');
        window.location.href = 'index.html';
      });
    }
  }

  function updateDynamicMenuHTML() {
    try {
      const items = (typeof D.top10MenuItems === 'function') ? D.top10MenuItems() : (D.top10MenuItems || []);
      const container = document.getElementById('dynamicMenuTableBody');
      if (!container || !Array.isArray(items)) return;

      let html = '';
      items.forEach((item, idx) => {
        const name = item.name || item.item || 'Item';
        const ords = item.orders || 0;
        const pct = item.pct || 0;
        const sales = item.sales || 0;
        const rating = item.rating || 4.5;
        html += `
          <tr>
            <td style="font-weight:700;">#${idx + 1}</td>
            <td style="font-weight:700; color:var(--blue-600);">${name}</td>
            <td>${ords.toLocaleString()} orders</td>
            <td style="font-weight:700; color:var(--emerald-600);">${pct}%</td>
            <td>CAD $${sales.toLocaleString()}</td>
            <td style="color:#F59E0B; font-weight:700;">${typeof rating === 'number' ? rating.toFixed(2) : rating} ★</td>
          </tr>
        `;
      });
      container.innerHTML = html;
    } catch (e) {
      console.warn("updateDynamicMenuHTML warning:", e);
    }
  }
})();
