const marketData = {
  SPY: { name: "S&P 500 ETF", price: 642.61, change: 0.38, seed: 11 },
  QQQ: { name: "Nasdaq 100 ETF", price: 572.18, change: 0.61, seed: 29 },
  NVDA: { name: "NVIDIA Corp.", price: 182.49, change: 1.24, seed: 47 },
  BTC: { name: "Bitcoin / USD", price: 118842, change: -0.73, seed: 61 },
  GLD: { name: "Gold Trust", price: 308.14, change: -0.16, seed: 79 },
  IWM: { name: "Russell 2000 ETF", price: 226.84, change: 0.22, seed: 97 },
};

const state = {
  symbol: "PORTFOLIO",
  range: "1M",
  orderSide: "Buy",
  pendingOrder: null,
  portfolioValue: 248391.42,
  activityCount: 3,
};

const rangePoints = { "1D": 38, "1W": 48, "1M": 62, "3M": 78, "1Y": 96 };
const rangeReturns = { "1D": 1.82, "1W": 3.47, "1M": 12.64, "3M": 18.92, "1Y": 31.28 };

function formatCurrency(value, options = {}) {
  const maximumFractionDigits = options.whole ? 0 : 2;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits,
    minimumFractionDigits: maximumFractionDigits,
  }).format(value);
}

function seededRandom(seed) {
  let value = seed % 2147483647;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

function buildSeries(points, seed, trend, volatility = 1) {
  const random = seededRandom(seed + points);
  let value = 100;
  const values = [];
  for (let index = 0; index < points; index += 1) {
    const cycle = Math.sin(index / 4.6) * 0.32;
    const noise = (random() - 0.46) * volatility;
    value += trend / points + cycle + noise;
    values.push(value);
  }
  return values;
}

function canvasContext(canvas) {
  const rectangle = canvas.getBoundingClientRect();
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.floor(rectangle.width * ratio));
  canvas.height = Math.max(1, Math.floor(rectangle.height * ratio));
  const context = canvas.getContext("2d");
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { context, width: rectangle.width, height: rectangle.height };
}

function drawLine(context, values, bounds, color, width, dash = []) {
  const { left, top, chartWidth, chartHeight, minimum, maximum } = bounds;
  context.beginPath();
  context.setLineDash(dash);
  values.forEach((value, index) => {
    const x = left + (index / (values.length - 1)) * chartWidth;
    const y = top + chartHeight - ((value - minimum) / (maximum - minimum)) * chartHeight;
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  });
  context.strokeStyle = color;
  context.lineWidth = width;
  context.stroke();
  context.setLineDash([]);
}

function currentSeries() {
  const points = rangePoints[state.range];
  const selected = state.symbol === "PORTFOLIO" ? { seed: 5, change: rangeReturns[state.range] } : marketData[state.symbol];
  const trend = state.symbol === "PORTFOLIO" ? rangeReturns[state.range] : selected.change * 4.5;
  const volatility = state.symbol === "BTC" ? 1.8 : state.symbol === "PORTFOLIO" ? 0.65 : 1.05;
  return {
    portfolio: buildSeries(points, selected.seed, trend, volatility),
    benchmark: buildSeries(points, 19, rangeReturns[state.range] * 0.55, 0.5),
  };
}

function drawPerformanceChart() {
  const canvas = document.querySelector("#performance-chart");
  if (!canvas) return;
  const { context, width, height } = canvasContext(canvas);
  const { portfolio, benchmark } = currentSeries();
  const allValues = [...portfolio, ...benchmark];
  const minimum = Math.min(...allValues) - 1.5;
  const maximum = Math.max(...allValues) + 1.5;
  const bounds = { left: 32, top: 18, chartWidth: width - 50, chartHeight: height - 48, minimum, maximum };

  context.clearRect(0, 0, width, height);
  context.font = '8px "IBM Plex Mono", monospace';
  context.fillStyle = "#667068";
  context.strokeStyle = "#252d29";
  context.lineWidth = 1;
  for (let index = 0; index < 4; index += 1) {
    const y = bounds.top + (index / 3) * bounds.chartHeight;
    context.beginPath();
    context.moveTo(bounds.left, y);
    context.lineTo(bounds.left + bounds.chartWidth, y);
    context.stroke();
    const label = maximum - ((maximum - minimum) * index) / 3;
    context.fillText(`${label.toFixed(0)}%`, 0, y + 3);
  }

  const gradient = context.createLinearGradient(0, bounds.top, 0, height);
  gradient.addColorStop(0, "rgba(217, 237, 137, 0.16)");
  gradient.addColorStop(1, "rgba(217, 237, 137, 0)");
  context.beginPath();
  portfolio.forEach((value, index) => {
    const x = bounds.left + (index / (portfolio.length - 1)) * bounds.chartWidth;
    const y = bounds.top + bounds.chartHeight - ((value - minimum) / (maximum - minimum)) * bounds.chartHeight;
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  });
  context.lineTo(bounds.left + bounds.chartWidth, bounds.top + bounds.chartHeight);
  context.lineTo(bounds.left, bounds.top + bounds.chartHeight);
  context.closePath();
  context.fillStyle = gradient;
  context.fill();

  drawLine(context, benchmark, bounds, "#667068", 1, [4, 5]);
  drawLine(context, portfolio, bounds, "#d9ed89", 2);

  canvas.chartData = { portfolio, benchmark, bounds };
}

function drawSparkline() {
  const canvas = document.querySelector("#portfolio-sparkline");
  if (!canvas) return;
  const { context, width, height } = canvasContext(canvas);
  const values = buildSeries(28, 7, 7.5, 0.7);
  const minimum = Math.min(...values);
  const maximum = Math.max(...values);
  context.clearRect(0, 0, width, height);
  drawLine(context, values, { left: 1, top: 2, chartWidth: width - 2, chartHeight: height - 4, minimum, maximum }, "#79d6a5", 1.5);
}

function updateChartCopy() {
  const isPortfolio = state.symbol === "PORTFOLIO";
  const selected = marketData[state.symbol];
  const returnValue = isPortfolio ? rangeReturns[state.range] : selected.change * ({ "1D": 1, "1W": 1.8, "1M": 3.2, "3M": 5.7, "1Y": 9.4 }[state.range]);
  document.querySelector("#chart-symbol").textContent = isPortfolio ? "Portfolio equity" : `${state.symbol} · ${selected.name}`;
  const changeNode = document.querySelector("#chart-change");
  changeNode.textContent = `${returnValue >= 0 ? "+" : "−"}${Math.abs(returnValue).toFixed(2)}%`;
  changeNode.className = returnValue >= 0 ? "positive" : "negative";
  document.querySelector("#net-return").textContent = isPortfolio
    ? `${returnValue >= 0 ? "+" : "−"}${formatCurrency(Math.abs(27812.54 * (returnValue / 12.64)))}`
    : formatCurrency(selected.price);
  document.querySelector("#benchmark-return").textContent = `+${(rangeReturns[state.range] * 0.49).toFixed(2)}%`;
  document.querySelector("#sharpe-ratio").textContent = Math.max(0.42, 1.84 + (returnValue - 12.64) / 30).toFixed(2);
}

function showToast(message) {
  const region = document.querySelector("#toast-region");
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  region.append(toast);
  window.setTimeout(() => toast.remove(), 3800);
}

function addActivity(title, detail, type = "fill") {
  const list = document.querySelector("#activity-list");
  list.querySelector(".activity-empty")?.remove();
  const item = document.createElement("div");
  item.className = "activity-item";
  const icons = {
    fill: '<svg viewBox="0 0 24 24"><path d="m7 12 3 3 7-7" /></svg>',
    strategy: '<svg viewBox="0 0 24 24"><path d="M5 16 10 11l3 3 6-7" /></svg>',
    risk: '<svg viewBox="0 0 24 24"><path d="M12 3 5 6v5c0 4 3 7.5 7 9 4-1.5 7-5 7-9V6l-7-3Z" /></svg>',
  };
  item.innerHTML = `<span class="activity-icon ${type}">${icons[type]}</span><div><b></b><p></p></div><time></time>`;
  item.querySelector("b").textContent = title;
  item.querySelector("p").textContent = detail;
  item.querySelector("time").textContent = new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
  list.prepend(item);
  state.activityCount += 1;
}

function openSidebar() {
  document.querySelector("#sidebar").classList.add("open");
  document.querySelector("#sidebar-scrim").classList.add("visible");
  document.querySelector("#menu-button").setAttribute("aria-expanded", "true");
}

function closeSidebar() {
  document.querySelector("#sidebar").classList.remove("open");
  document.querySelector("#sidebar-scrim").classList.remove("visible");
  document.querySelector("#menu-button").setAttribute("aria-expanded", "false");
}

function initializeNavigation() {
  document.querySelector("#menu-button").addEventListener("click", openSidebar);
  document.querySelector("#sidebar-close").addEventListener("click", closeSidebar);
  document.querySelector("#sidebar-scrim").addEventListener("click", closeSidebar);
  document.querySelectorAll(".primary-nav .nav-item").forEach((link) => {
    link.addEventListener("click", () => {
      document.querySelectorAll(".primary-nav .nav-item").forEach((item) => {
        item.classList.remove("active");
        item.removeAttribute("aria-current");
      });
      link.classList.add("active");
      link.setAttribute("aria-current", "page");
      closeSidebar();
    });
  });
}

function initializeChart() {
  document.querySelectorAll(".range-controls button").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".range-controls button").forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      state.range = button.dataset.range;
      updateChartCopy();
      drawPerformanceChart();
    });
  });

  const canvas = document.querySelector("#performance-chart");
  const tooltip = document.querySelector("#chart-tooltip");
  canvas.addEventListener("mousemove", (event) => {
    const data = canvas.chartData;
    if (!data) return;
    const rectangle = canvas.getBoundingClientRect();
    const x = event.clientX - rectangle.left;
    const chartX = Math.max(data.bounds.left, Math.min(x, data.bounds.left + data.bounds.chartWidth));
    const index = Math.round(((chartX - data.bounds.left) / data.bounds.chartWidth) * (data.portfolio.length - 1));
    const value = data.portfolio[index];
    const y = data.bounds.top + data.bounds.chartHeight - ((value - data.bounds.minimum) / (data.bounds.maximum - data.bounds.minimum)) * data.bounds.chartHeight;
    tooltip.innerHTML = `<strong>${state.range} point ${index + 1}</strong><br>Relative value ${value.toFixed(2)}`;
    tooltip.style.left = `${chartX}px`;
    tooltip.style.top = `${y}px`;
    tooltip.classList.add("visible");
    tooltip.setAttribute("aria-hidden", "false");
  });
  canvas.addEventListener("mouseleave", () => {
    tooltip.classList.remove("visible");
    tooltip.setAttribute("aria-hidden", "true");
  });

  const resizeObserver = new ResizeObserver(() => {
    drawPerformanceChart();
    drawSparkline();
  });
  resizeObserver.observe(canvas);
}

function initializeWatchlist() {
  document.querySelector("#watchlist").addEventListener("click", (event) => {
    const row = event.target.closest(".watch-row");
    if (!row) return;
    document.querySelectorAll(".watch-row").forEach((item) => item.classList.remove("active"));
    row.classList.add("active");
    state.symbol = row.dataset.symbol;
    document.querySelector("#order-symbol").value = state.symbol;
    updateOrderEstimate();
    updateChartCopy();
    drawPerformanceChart();
  });

  document.querySelector("#add-symbol-button").addEventListener("click", () => {
    if (document.querySelector('[data-symbol="IWM"]')) {
      showToast("IWM is already in the watchlist.");
      return;
    }
    const selected = marketData.IWM;
    const row = document.createElement("button");
    row.className = "watch-row";
    row.dataset.symbol = "IWM";
    row.dataset.name = selected.name;
    row.innerHTML = `<span class="asset"><b>IWM</b><small>${selected.name}</small></span><span class="price">${formatCurrency(selected.price)}</span><span class="positive">+${selected.change.toFixed(2)}%</span>`;
    document.querySelector("#watchlist").append(row);
    showToast("IWM added to the watchlist.");
  });
}

function initializeStrategies() {
  document.querySelector("#strategy-table-body").addEventListener("click", (event) => {
    const toggle = event.target.closest(".strategy-toggle");
    if (!toggle) return;
    const row = toggle.closest("tr");
    const badge = row.querySelector(".status-badge");
    const name = row.querySelector(".strategy-name b").textContent;
    const running = toggle.dataset.state === "running";
    toggle.dataset.state = running ? "paused" : "running";
    toggle.setAttribute("aria-label", `${running ? "Start" : "Pause"} ${name}`);
    badge.className = `status-badge ${running ? "paused" : "running"}`;
    badge.innerHTML = `<i></i>${running ? "Paused" : "Running"}`;
    showToast(`${name} ${running ? "paused" : "started"}.`);
    addActivity(`Strategy ${running ? "paused" : "started"}`, `${name} status changed by operator`, "strategy");
  });

  const modal = document.querySelector("#strategy-modal");
  document.querySelector("#new-strategy-button").addEventListener("click", () => modal.showModal());
  document.querySelector("#strategy-modal-close").addEventListener("click", () => modal.close());
  document.querySelector("#cancel-strategy-button").addEventListener("click", () => modal.close());
  document.querySelector("#strategy-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const nameInput = document.querySelector("#strategy-name");
    const capitalInput = document.querySelector("#strategy-capital");
    const error = document.querySelector("#strategy-error");
    if (!nameInput.value.trim() || !capitalInput.checkValidity()) {
      error.textContent = "Enter a strategy name and an allocation from $1,000 to $100,000.";
      nameInput.focus();
      return;
    }
    error.textContent = "";
    const market = document.querySelector("#strategy-market").value;
    const timeframe = document.querySelector("#strategy-timeframe").value;
    const row = document.createElement("tr");
    row.innerHTML = `<td><span class="strategy-name"><i class="strategy-mark blue"></i><span><b></b><small></small></span></span></td><td><span class="status-badge paused"><i></i>Paused</span></td><td>${formatCurrency(Number(capitalInput.value), { whole: true })}</td><td>—</td><td>—</td><td><button class="strategy-toggle" data-state="paused" aria-label="Start strategy"><span></span></button></td>`;
    row.querySelector("b").textContent = nameInput.value.trim();
    row.querySelector("small").textContent = `${market} · ${timeframe}`;
    row.querySelector(".strategy-toggle").setAttribute("aria-label", `Start ${nameInput.value.trim()}`);
    document.querySelector("#strategy-table-body").append(row);
    document.querySelector(".nav-count").textContent = String(document.querySelectorAll("#strategy-table-body tr").length).padStart(2, "0");
    addActivity("Strategy created", `${nameInput.value.trim()} is ready for review`, "strategy");
    showToast(`${nameInput.value.trim()} created in paused mode.`);
    event.target.reset();
    modal.close();
  });
}

function priceForSymbol(symbol) {
  return marketData[symbol]?.price ?? 0;
}

function updateOrderEstimate() {
  const symbol = document.querySelector("#order-symbol").value.trim().toUpperCase();
  const quantity = Number(document.querySelector("#order-quantity").value) || 0;
  const price = priceForSymbol(symbol);
  document.querySelector("#order-estimate").textContent = price ? formatCurrency(price * quantity) : "Unavailable";
}

function initializeOrderTicket() {
  document.querySelectorAll(".side-switch button").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".side-switch button").forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      state.orderSide = button.dataset.side;
    });
  });
  document.querySelector("#order-symbol").addEventListener("input", (event) => {
    event.target.value = event.target.value.toUpperCase().replace(/[^A-Z]/g, "");
    updateOrderEstimate();
  });
  document.querySelector("#order-quantity").addEventListener("input", updateOrderEstimate);
  document.querySelector("#order-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const symbol = document.querySelector("#order-symbol").value.trim();
    const quantity = Number(document.querySelector("#order-quantity").value);
    const type = document.querySelector("#order-type").value;
    const error = document.querySelector("#order-error");
    if (!marketData[symbol]) {
      error.textContent = "Choose a supported watchlist symbol.";
      return;
    }
    if (!Number.isInteger(quantity) || quantity < 1) {
      error.textContent = "Quantity must be a whole number greater than zero.";
      return;
    }
    error.textContent = "";
    const price = priceForSymbol(symbol);
    state.pendingOrder = { symbol, quantity, type, side: state.orderSide, price, value: price * quantity };
    const ticket = document.querySelector("#review-ticket");
    ticket.innerHTML = [
      ["Side", state.pendingOrder.side], ["Symbol", symbol], ["Quantity", String(quantity)],
      ["Order type", type], ["Reference price", formatCurrency(price)], ["Estimated value", formatCurrency(price * quantity)],
    ].map(([label, value]) => `<div><span>${label}</span><strong>${value}</strong></div>`).join("");
    document.querySelector("#order-modal").showModal();
  });
  document.querySelector("#order-modal-close").addEventListener("click", () => document.querySelector("#order-modal").close());
  document.querySelector("#cancel-order-button").addEventListener("click", () => document.querySelector("#order-modal").close());
  document.querySelector("#confirm-order-button").addEventListener("click", () => {
    if (!state.pendingOrder) return;
    const order = state.pendingOrder;
    addActivity(`Paper order filled · ${order.symbol}`, `${order.side === "Buy" ? "Bought" : "Sold"} ${order.quantity} shares at ${formatCurrency(order.price)}`, "fill");
    showToast(`${order.side} order for ${order.quantity} ${order.symbol} filled in paper trading.`);
    state.pendingOrder = null;
    document.querySelector("#order-modal").close();
  });
}

function initializeRiskControls() {
  let savedTimer;
  [["#position-risk", "#position-output"], ["#loss-risk", "#loss-output"]].forEach(([inputSelector, outputSelector]) => {
    const input = document.querySelector(inputSelector);
    const output = document.querySelector(outputSelector);
    input.addEventListener("input", () => {
      output.textContent = `${input.value}%`;
      const saved = document.querySelector("#risk-saved");
      saved.classList.remove("visible");
      window.clearTimeout(savedTimer);
      savedTimer = window.setTimeout(() => saved.classList.add("visible"), 450);
    });
  });
  document.querySelector("#circuit-switch").addEventListener("click", (event) => {
    const button = event.currentTarget;
    const enabled = button.classList.toggle("active");
    button.setAttribute("aria-label", `${enabled ? "Disable" : "Enable"} circuit breaker`);
    document.querySelector("#risk-saved").classList.add("visible");
    showToast(`Daily loss circuit breaker ${enabled ? "enabled" : "disabled"}.`);
  });
}

function initializeUtilityActions() {
  document.querySelector("#clear-activity-button").addEventListener("click", () => {
    document.querySelector("#activity-list").innerHTML = '<div class="activity-empty">No activity in this session.<br>New strategy and order events appear here.</div>';
    state.activityCount = 0;
    showToast("Session activity cleared.");
  });
  document.querySelector("#settings-button").addEventListener("click", () => showToast("Workspace settings are already optimized for paper trading."));
  document.querySelector("#manage-strategies-button").addEventListener("click", () => document.querySelector("#strategies").scrollIntoView({ behavior: "smooth" }));
  document.querySelector("#view-markets-button").addEventListener("click", () => showToast("Market explorer is connected to the simulated watchlist."));
  document.querySelector(".notification-button").addEventListener("click", () => showToast("No critical alerts. One strategy is paused."));
}

function simulateMarket() {
  window.setInterval(() => {
    Object.entries(marketData).forEach(([symbol, data]) => {
      const movement = (Math.random() - 0.48) * data.price * (symbol === "BTC" ? 0.00045 : 0.00018);
      data.price = Math.max(0.01, data.price + movement);
      const row = document.querySelector(`[data-symbol="${symbol}"]`);
      if (row) row.querySelector(".price").textContent = formatCurrency(data.price, { whole: symbol === "BTC" });
    });
    state.portfolioValue += (Math.random() - 0.42) * 48;
    const dayChange = state.portfolioValue - 243950.34;
    document.querySelector("#portfolio-value").textContent = formatCurrency(state.portfolioValue);
    document.querySelector("#portfolio-change").textContent = `${dayChange >= 0 ? "+" : "−"}${formatCurrency(Math.abs(dayChange))}`;
    document.querySelector("#day-pnl").textContent = `${dayChange >= 0 ? "+" : "−"}${formatCurrency(Math.abs(dayChange))}`;
    updateOrderEstimate();
  }, 4200);
}

function initializeApp() {
  initializeNavigation();
  initializeChart();
  initializeWatchlist();
  initializeStrategies();
  initializeOrderTicket();
  initializeRiskControls();
  initializeUtilityActions();
  updateChartCopy();
  updateOrderEstimate();
  drawPerformanceChart();
  drawSparkline();
  simulateMarket();
}

document.addEventListener("DOMContentLoaded", initializeApp);
